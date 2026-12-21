/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { ChatFileRef } from '@/common/types/chatFile';
import type { OfficecliInstallPlan, OfficecliInstallResult } from '@/common/types/office/preview';
import { getBaseUrl, isBackendHttpError } from '@/common/adapter/httpBridge';
import WebviewHost from '@/renderer/components/media/WebviewHost';
import { openExternalUrl } from '@/renderer/utils/platform';
import { isElectronDesktop } from '@/renderer/utils/platform';
import { Spin } from '@arco-design/web-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import OfficeCliInstallDialog, { type OfficeCliInstallFailure } from './OfficeCliInstallDialog';
import { OfficeCliErrorPage, OfficeCliNeedsInstallPanel } from './OfficeCliStatusPanel';
import {
  errorCodeToI18nKey,
  isConsentCode,
  normalizeOfficeInstallPlan,
  normalizeOfficeWatchErrorCode,
  resolveOfficeErrorActions,
  type OfficeWatchErrorCode,
} from './officecliInstall';

export { OFFICECLI_SERVER_INSTALL_COMMAND, resolveOfficeErrorActions } from './officecliInstall';
export type { OfficeWatchErrorCode } from './officecliInstall';

type DocType = 'ppt' | 'word' | 'excel';

const BRIDGE = {
  ppt: ipcBridge.pptPreview,
  word: ipcBridge.wordPreview,
  excel: ipcBridge.excelPreview,
} as const;

// Web-server proxy base paths (Electron uses the direct localhost URL instead)
const PROXY_PATH: Record<DocType, string> = {
  ppt: '/api/ppt-proxy',
  word: '/api/office-watch-proxy',
  excel: '/api/office-watch-proxy',
};

const IFRAME_TITLE: Record<DocType, string> = {
  ppt: 'PPT Preview',
  word: 'Word Preview',
  excel: 'Excel Preview',
};

const I18N_KEYS = {
  ppt: {
    loading: 'preview.ppt.loading',
    installing: 'preview.ppt.installing',
    startFailed: 'preview.ppt.startFailed',
    installHint: 'preview.ppt.installHint',
  },
  word: {
    loading: 'preview.word.watch.loading',
    installing: 'preview.word.watch.installing',
    startFailed: 'preview.word.watch.startFailed',
    installHint: 'preview.word.watch.installHint',
  },
  excel: {
    loading: 'preview.excel.watch.loading',
    installing: 'preview.excel.watch.installing',
    startFailed: 'preview.excel.watch.startFailed',
    installHint: 'preview.excel.watch.installHint',
  },
} as const;

export const OFFICECLI_INSTALL_URL = 'https://github.com/iOfficeAI/OfficeCLI/releases';

interface OfficeWatchViewerProps {
  docType: DocType;
  // Preferred identity: the backend resolves pe→path and keys the watch by it, so
  // start/stop match even when the tab has no device path (explorer office files).
  fileRef?: ChatFileRef;
  file_path?: string;
  content?: string;
  workspace?: string;
}

interface OfficeWatchErrorState {
  code?: OfficeWatchErrorCode;
  message: string;
  details?: string;
}

export function resolveOfficeWatchUrl(url: string, docType: DocType): string {
  const proxyMatch = url.match(/^\/api\/(?:office-watch-proxy|ppt-proxy)\/(\d+)(\/.*)?$/);
  if (proxyMatch && isElectronDesktop()) {
    const [, port, suffix] = proxyMatch;
    return `http://127.0.0.1:${port}${suffix || '/'}`;
  }

  if (url.startsWith('/')) {
    if (!isElectronDesktop()) {
      const proxyPortMatch = url.match(/^\/api\/(?:office-watch-proxy|ppt-proxy)\/(\d+)(\/.*)?$/);
      if (proxyPortMatch) {
        const [, port, suffix] = proxyPortMatch;
        // The backend registers /{port} and /{port}/{*path} only; a bare
        // trailing slash matches neither route and 404s (#3212), so emit a
        // suffix only when it carries a real sub-path.
        const subPath = suffix && suffix !== '/' ? suffix : '';
        return `${PROXY_PATH[docType]}/${port}${subPath}`;
      }
    }
    return `${getBaseUrl()}${url}`;
  }

  if (!isElectronDesktop()) {
    const parsed = new URL(url);
    return `${PROXY_PATH[docType]}/${parsed.port}`;
  }

  return url;
}

/**
 * Shared Office watch viewer.
 *
 * Launches an `officecli watch` child process via IPC, waits for the local
 * HTTP server to be ready, then renders it in a webview (Electron) or iframe
 * (web server mode). Cleans up the process on unmount.
 *
 * BUG-125: when the backend requires consent (missing/update) the viewer shows
 * an inline "needs install/update" panel and (desktop only) auto-opens the
 * consent dialog ONCE per start attempt. Web deployments only get the
 * server-side install guide and never call the local install endpoint.
 */
const OfficeWatchViewer: React.FC<OfficeWatchViewerProps> = ({ docType, fileRef, file_path, workspace }) => {
  const { t } = useTranslation();
  const keys = I18N_KEYS[docType];

  const [watchUrl, setWatchUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<'starting' | 'installing'>('starting');
  const [error, setError] = useState<OfficeWatchErrorState | null>(null);
  const [installPlan, setInstallPlan] = useState<OfficecliInstallPlan | null>(null);
  const [consentReason, setConsentReason] = useState<'install' | 'update'>('install');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  // Mirror both identities for the unmount cleanup; stop prefers the ref.
  const file_pathRef = useRef(file_path);
  const fileRefRef = useRef(fileRef);
  const autoOpenedAttemptRef = useRef<number | null>(null);
  const installInFlightRef = useRef(false);

  const openManualInstall = useCallback(() => {
    void openExternalUrl(OFFICECLI_INSTALL_URL);
  }, []);

  const redetect = useCallback(() => {
    setDialogOpen(false);
    setRetryKey((value) => value + 1);
  }, []);

  useEffect(() => {
    file_pathRef.current = file_path;
    fileRefRef.current = fileRef;
    const bridge = BRIDGE[docType];

    // A ChatFileRef alone is enough (explorer office tabs have no device path).
    if (!fileRef && !file_path) {
      setLoading(false);
      setError({ message: t('preview.errors.missingFilePath') });
      return;
    }

    let cancelled = false;

    const unsubStatus = bridge.status.on((evt) => {
      if (cancelled) return;
      if (evt.state === 'installing') setStatus('installing');
      else if (evt.state === 'starting') setStatus('starting');
    });

    const start = async () => {
      setLoading(true);
      setStatus('starting');
      setError(null);
      setDialogOpen(false);
      setInstallPlan(null);
      try {
        const result = await bridge.start.invoke({ file_path, workspace, file: fileRef });
        const errorCode = normalizeOfficeWatchErrorCode(result.error);
        if (errorCode) {
          const plan = normalizeOfficeInstallPlan(result.install_plan) ?? null;
          setInstallPlan(plan);
          setError({
            code: errorCode,
            message: t(errorCodeToI18nKey(errorCode)),
            details: result.error_details,
          });
          if (isElectronDesktop() && isConsentCode(errorCode) && autoOpenedAttemptRef.current !== retryKey) {
            // Auto-open the consent dialog only once per preview start attempt;
            // after the user cancels, the inline panel keeps a re-open button.
            autoOpenedAttemptRef.current = retryKey;
            setConsentReason(errorCode === 'OFFICECLI_UPDATE_CONSENT_REQUIRED' ? 'update' : 'install');
            setDialogOpen(true);
          }
          setLoading(false);
          return;
        }

        const url = result.url;
        if (!url) {
          throw new Error(t(keys.startFailed));
        }
        // Small delay to ensure the watch HTTP server is fully ready for the webview
        await new Promise((r) => setTimeout(r, 300));
        if (!cancelled) {
          const resolvedUrl = resolveOfficeWatchUrl(url, docType);
          setWatchUrl(resolvedUrl);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          const backendCode = isBackendHttpError(err) ? normalizeOfficeWatchErrorCode(err.code) : undefined;
          if (backendCode) {
            setError({
              code: backendCode,
              message: t(errorCodeToI18nKey(backendCode)),
            });
            setLoading(false);
            return;
          }
          const msg = err instanceof Error ? err.message : t(keys.startFailed);
          setError({ message: msg });
          setLoading(false);
        }
      }
    };

    void start();

    return () => {
      cancelled = true;
      unsubStatus();
      // Stop the same identity we started (backend prefers `file`), so the watch
      // session is matched and the officecli subprocess is not leaked.
      if (fileRefRef.current || file_pathRef.current) {
        bridge.stop.invoke({ file_path: file_pathRef.current, file: fileRefRef.current }).catch(() => {});
      }
    };
  }, [docType, fileRef, file_path, retryKey, t, workspace]);

  const handleInstallFailed = useCallback(
    (failure: OfficeCliInstallFailure) => {
      const message = t(failure.code ? errorCodeToI18nKey(failure.code) : 'preview.office.errors.installFailed');
      setError({ code: failure.code, message, details: failure.details });
    },
    [t]
  );

  const handleContinueAfterInstall = useCallback(() => {
    setDialogOpen(false);
    setError(null);
    setInstallPlan(null);
    setRetryKey((value) => value + 1);
  }, []);

  const handleOpenConsent = useCallback(() => {
    setConsentReason(error?.code === 'OFFICECLI_UPDATE_CONSENT_REQUIRED' ? 'update' : 'install');
    setDialogOpen(true);
  }, [error?.code]);

  // Inline "retry install": relaunch the install directly (no second consent).
  const handleInlineRetryInstall = useCallback(async () => {
    if (installInFlightRef.current) return;
    installInFlightRef.current = true;
    setLoading(true);
    setStatus('installing');
    try {
      const result: OfficecliInstallResult | undefined = await ipcBridge.officeCli.install.invoke();
      if (result?.ok) {
        setError(null);
        setInstallPlan(null);
        setRetryKey((value) => value + 1);
        return;
      }
      const code = normalizeOfficeWatchErrorCode(result?.error);
      setError({
        code,
        message: t(code ? errorCodeToI18nKey(code) : 'preview.office.errors.installFailed'),
        details: result?.error_details,
      });
    } catch (err) {
      setError({
        message: t('preview.office.errors.installFailed'),
        details: err instanceof Error ? err.message : undefined,
      });
    } finally {
      installInFlightRef.current = false;
      setLoading(false);
    }
  }, [t]);

  const runDialogInstall = useCallback(async (): Promise<OfficecliInstallResult | undefined> => {
    return ipcBridge.officeCli.install.invoke();
  }, []);

  const isElectron = isElectronDesktop();
  const dialog = isElectron ? (
    <OfficeCliInstallDialog
      visible={dialogOpen}
      plan={installPlan}
      updateMode={consentReason === 'update'}
      install={runDialogInstall}
      onClose={() => setDialogOpen(false)}
      onContinue={handleContinueAfterInstall}
      onManualInstall={openManualInstall}
      onFailed={handleInstallFailed}
    />
  ) : null;

  if (loading) {
    return (
      <>
        <div className='h-full w-full flex items-center justify-center bg-1'>
          <div className='flex flex-col items-center gap-12px'>
            <Spin size={32} />
            <span className='text-13px text-t-secondary'>
              {status === 'installing' ? t(keys.installing) : t(keys.loading)}
            </span>
          </div>
        </div>
        {dialog}
      </>
    );
  }

  if (error) {
    const actions = resolveOfficeErrorActions(error.code, isElectron);
    if (actions.variant === 'needs-install' || actions.variant === 'needs-update') {
      return (
        <>
          <OfficeCliNeedsInstallPanel
            variant={actions.variant === 'needs-update' ? 'update' : 'install'}
            plan={installPlan}
            onInstall={handleOpenConsent}
            onManualInstall={openManualInstall}
            onRedetect={redetect}
          />
          {dialog}
        </>
      );
    }

    return (
      <>
        <OfficeCliErrorPage
          variant={
            actions.variant === 'server-guide'
              ? 'server-guide'
              : actions.variant === 'install-error'
                ? 'install-error'
                : 'error'
          }
          message={error.message}
          code={error.code}
          details={error.details}
          hint={!error.code ? t(keys.installHint) : undefined}
          showRetryInstall={actions.showRetryInstall}
          showManualLink={actions.showManualLink}
          showServerInstallGuide={actions.showServerInstallGuide}
          showRetry={actions.showRetry}
          onRetryInstall={() => void handleInlineRetryInstall()}
          onManualInstall={openManualInstall}
          onRetry={redetect}
        />
        {dialog}
      </>
    );
  }

  if (!watchUrl) return dialog;

  // Electron: use <webview> via WebviewHost for full Electron integration.
  // Web server mode: use <iframe> since <webview> is Electron-only.
  if (isElectron) {
    return (
      <>
        <WebviewHost url={watchUrl} className='bg-1' />
        {dialog}
      </>
    );
  }
  return <iframe src={watchUrl} className='w-full h-full border-0 bg-1' title={IFRAME_TITLE[docType]} />;
};

export default OfficeWatchViewer;
