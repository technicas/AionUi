/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-125 officecli install/update consent dialog. Shows the pinned source /
 * fallback URL / SHA-256 / install path / size from the backend plan, asks for
 * explicit consent, then installs via the injected `install` callback
 * (`POST /api/office/officecli/install`). Phase state machine lives here:
 * consent → installing → success | error (retryable without a second consent).
 */

import type { OfficecliInstallPlan, OfficecliInstallResult } from '@/common/types/office/preview';
import { Button, Modal, Spin } from '@arco-design/web-react';
import { Caution, CheckOne, Close, Copy } from '@icon-park/react';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import own from './OfficeCliInstallDialog.module.css';
import {
  errorCodeToI18nKey,
  formatBytes,
  getPlanVersionDisplay,
  isRemoteScriptPlan,
  normalizeOfficeWatchErrorCode,
  type OfficeWatchErrorCode,
} from './officecliInstall';

export type OfficeCliInstallFailure = {
  code?: OfficeWatchErrorCode;
  rawCode?: string;
  details?: string;
};

export type OfficeCliInstallDialogProps = {
  visible: boolean;
  plan?: OfficecliInstallPlan | null;
  updateMode?: boolean;
  install: () => Promise<OfficecliInstallResult | undefined>;
  onClose: () => void;
  onContinue: () => void;
  onManualInstall: () => void;
  onFailed?: (failure: OfficeCliInstallFailure) => void;
};

type Phase = 'consent' | 'installing' | 'success' | 'error';

const COPY_RESET_MS = 1600;

const OfficeCliInstallDialog: React.FC<OfficeCliInstallDialogProps> = ({
  visible,
  plan,
  updateMode = false,
  install,
  onClose,
  onContinue,
  onManualInstall,
  onFailed,
}) => {
  const { t } = useTranslation();
  const titleId = useId();
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const inFlightRef = useRef(false);
  const copyTimerRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<Phase>('consent');
  const [failure, setFailure] = useState<OfficeCliInstallFailure | null>(null);
  const [installed, setInstalled] = useState<{ version?: string; path?: string }>({});
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    inFlightRef.current = false;
    setPhase('consent');
    setFailure(null);
    setInstalled({});
    setDetailsOpen(false);
    setCopiedField(null);
  }, [visible]);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    []
  );

  useEffect(() => {
    if (!visible) return;
    // Defer one tick so Arco Modal's own autofocus (focus trap) runs first and
    // our initial focus target (cancel / continue / error alert) wins.
    const timer = window.setTimeout(() => {
      if (phase === 'consent') {
        bodyRef.current?.querySelector<HTMLElement>('[data-testid="officecli-install-dialog-cancel"]')?.focus();
      } else if (phase === 'success') {
        bodyRef.current?.querySelector<HTMLElement>('[data-testid="officecli-install-dialog-continue"]')?.focus();
      } else if (phase === 'error') {
        errorRef.current?.focus();
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [phase, visible]);

  const startInstall = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setPhase('installing');
    setFailure(null);
    setDetailsOpen(false);
    try {
      const result = await install();
      if (result?.ok) {
        setInstalled({ version: result.installed_version, path: result.install_path });
        setPhase('success');
        return;
      }
      const next: OfficeCliInstallFailure = {
        code: normalizeOfficeWatchErrorCode(result?.error),
        rawCode: result?.error,
        details: result?.error_details,
      };
      setFailure(next);
      setPhase('error');
      onFailed?.(next);
    } catch (error) {
      const next: OfficeCliInstallFailure = {
        details: error instanceof Error ? error.message : String(error),
      };
      setFailure(next);
      setPhase('error');
      onFailed?.(next);
    } finally {
      inFlightRef.current = false;
    }
  }, [install, onFailed]);

  const handleRequestClose = useCallback(() => {
    if (phase === 'installing') return;
    onClose();
  }, [onClose, phase]);

  const handleCopy = useCallback(async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedField((current) => (current === field ? null : current));
      }, COPY_RESET_MS);
    } catch {
      /* clipboard unavailable — silently fall back */
    }
  }, []);

  const heading = (() => {
    if (phase === 'installing') return t('preview.office.consent.installing');
    if (phase === 'success') return t('preview.office.consent.installedTitle');
    if (phase === 'error') return t('preview.office.consent.failedTitle');
    return updateMode || plan?.reason === 'update'
      ? t('preview.office.consent.titleUpdate')
      : t('preview.office.consent.title');
  })();

  const remoteScript = isRemoteScriptPlan(plan);
  const versionDisplay = plan ? getPlanVersionDisplay(plan) : undefined;
  const sizeText = plan ? formatBytes(plan.size_bytes) : undefined;
  const hasDetails = Boolean(failure?.details);
  const failureCode = failure?.code;
  const failureMessage = t(failureCode ? errorCodeToI18nKey(failureCode) : 'preview.office.errors.installFailed');
  const canRetry = failureCode !== 'OFFICECLI_UNSUPPORTED_PLATFORM';
  const installing = phase === 'installing';
  const successVersion = installed.version ?? plan?.target_version ?? '';
  const successPath = installed.path ?? plan?.install_path ?? '';

  const copyButton = (field: string, label: string, value: string) => {
    const copied = copiedField === field;
    return (
      <button
        type='button'
        className={own.copyButton}
        onClick={() => void handleCopy(field, value)}
        aria-label={t('preview.office.consent.copyLabel', { label })}
        data-testid={`officecli-install-dialog-copy-${field}`}
      >
        {copied ? (
          <CheckOne theme='outline' size={12} aria-hidden='true' />
        ) : (
          <Copy theme='outline' size={12} aria-hidden='true' />
        )}
        <span aria-live='polite'>
          {copied ? t('common.copySuccess', { defaultValue: 'Copied' }) : t('common.copy', { defaultValue: 'Copy' })}
        </span>
      </button>
    );
  };

  const header = (
    <div className={own.header}>
      <Caution theme='outline' size={20} className={own.headerIcon} fill='currentColor' aria-hidden='true' />
      <span id={titleId} className={own.title} data-testid='officecli-install-dialog-title'>
        {heading}
      </span>
      <button
        type='button'
        className={own.closeButton}
        onClick={handleRequestClose}
        disabled={installing}
        aria-label={t('common.close', { defaultValue: 'Close' })}
        data-testid='officecli-install-dialog-close'
      >
        <Close theme='outline' size={16} aria-hidden='true' />
      </button>
    </div>
  );

  return (
    <Modal
      visible={visible}
      title={header}
      footer={null}
      closable={false}
      maskClosable={false}
      escToExit={!installing}
      onCancel={handleRequestClose}
      style={{ width: 'min(520px, calc(100vw - 24px))' }}
      data-testid='officecli-install-dialog-modal'
    >
      <div ref={bodyRef} className={own.body} aria-busy={installing} data-testid='officecli-install-dialog'>
        {phase === 'consent' ? (
          <>
            <p className={own.lead}>
              {remoteScript ? t('preview.office.consent.bodyScript') : t('preview.office.consent.bodyDownload')}
            </p>
            {plan ? (
              <div className={own.detailsBlock}>
                <p className={own.detailsTitle}>{t('preview.office.consent.detailsTitle')}</p>
                <dl className={own.detailsList}>
                  <dt className={own.detailLabel}>{t('preview.office.consent.versionLabel')}</dt>
                  <dd className={own.detailValue}>
                    <span className={own.versionValue} dir='ltr' data-testid='officecli-install-dialog-version'>
                      {versionDisplay?.kind === 'update'
                        ? t('preview.office.consent.versionUpdate', {
                            current: versionDisplay.current ?? '',
                            target: versionDisplay.target,
                          })
                        : t('preview.office.consent.versionNew', { target: versionDisplay?.target ?? '' })}
                    </span>
                  </dd>

                  <dt className={own.detailLabel}>{t('preview.office.consent.sourceLabel')}</dt>
                  <dd className={own.detailValue}>
                    <span className={own.value} data-testid='officecli-install-dialog-source'>
                      {plan.source_url}
                    </span>
                    {copyButton('source', t('preview.office.consent.sourceLabel'), plan.source_url)}
                  </dd>

                  {plan.fallback_url ? (
                    <>
                      <dt className={own.detailLabel}>{t('preview.office.consent.fallbackSourceLabel')}</dt>
                      <dd className={own.detailValue}>
                        <span className={own.value} data-testid='officecli-install-dialog-fallback'>
                          {plan.fallback_url}
                        </span>
                        {copyButton('fallback', t('preview.office.consent.fallbackSourceLabel'), plan.fallback_url)}
                      </dd>
                    </>
                  ) : null}

                  <dt className={own.detailLabel}>{t('preview.office.consent.checksumLabel')}</dt>
                  <dd className={own.detailValue}>
                    {remoteScript ? (
                      <span className={own.value}>{t('preview.office.consent.checksumUnavailable')}</span>
                    ) : (
                      <>
                        <span className={own.value} data-testid='officecli-install-dialog-sha256'>
                          {plan.sha256}
                        </span>
                        {copyButton('sha256', t('preview.office.consent.checksumLabel'), plan.sha256)}
                      </>
                    )}
                  </dd>
                  {!remoteScript ? (
                    <p className={own.checksumHint}>{t('preview.office.consent.checksumHint')}</p>
                  ) : null}

                  {plan.install_path ? (
                    <>
                      <dt className={own.detailLabel}>{t('preview.office.consent.pathLabel')}</dt>
                      <dd className={own.detailValue}>
                        <span className={own.value} data-testid='officecli-install-dialog-path'>
                          {plan.install_path}
                        </span>
                        {copyButton('path', t('preview.office.consent.pathLabel'), plan.install_path)}
                      </dd>
                    </>
                  ) : null}

                  {sizeText ? (
                    <>
                      <dt className={own.detailLabel}>{t('preview.office.consent.sizeLabel')}</dt>
                      <dd className={own.detailValue}>
                        <span className={own.value} data-testid='officecli-install-dialog-size'>
                          {sizeText}
                        </span>
                      </dd>
                    </>
                  ) : null}
                </dl>
              </div>
            ) : (
              <p className={own.noPlanNote} data-testid='officecli-install-dialog-no-plan'>
                {t('preview.office.consent.noPlan')}
              </p>
            )}

            <div className={own.risks}>
              <p className={own.risksTitle}>{t('preview.office.consent.risksTitle')}</p>
              <ul className={own.risksList}>
                <li className={own.riskItem}>{t('preview.office.consent.riskWrites')}</li>
                {remoteScript ? (
                  <li className={own.riskItem} data-testid='officecli-install-dialog-risk-script'>
                    {t('preview.office.consent.riskScript')}
                  </li>
                ) : null}
                <li className={own.riskItem}>{t('preview.office.consent.riskVerify')}</li>
              </ul>
            </div>

            <div className={own.footer}>
              <Button onClick={handleRequestClose} data-testid='officecli-install-dialog-cancel'>
                {t('common.cancel', { defaultValue: 'Cancel' })}
              </Button>
              <Button type='primary' onClick={() => void startInstall()} data-testid='officecli-install-dialog-agree'>
                {t('preview.office.consent.agree')}
              </Button>
            </div>
          </>
        ) : null}

        {phase === 'installing' ? (
          <>
            <div
              className={own.installingRow}
              role='status'
              aria-live='polite'
              data-testid='officecli-install-dialog-installing'
            >
              <Spin size={20} />
              <span>{t('preview.office.consent.installingHint')}</span>
            </div>
            <div className={own.footer}>
              <Button disabled onClick={handleRequestClose} data-testid='officecli-install-dialog-cancel'>
                {t('common.cancel', { defaultValue: 'Cancel' })}
              </Button>
              <Button type='primary' loading disabled data-testid='officecli-install-dialog-agree'>
                {t('preview.office.consent.agree')}
              </Button>
            </div>
          </>
        ) : null}

        {phase === 'success' ? (
          <>
            <div
              className={own.successRow}
              role='status'
              aria-live='polite'
              data-testid='officecli-install-dialog-success'
            >
              <CheckOne theme='outline' size={16} className={own.successIcon} aria-hidden='true' />
              <span>
                {successPath
                  ? t('preview.office.consent.installedBody', { version: successVersion, path: successPath })
                  : t('preview.office.consent.installedVersionOnly', { version: successVersion })}
              </span>
            </div>
            <div className={own.footer}>
              <Button type='text' onClick={onManualInstall} data-testid='officecli-install-dialog-manual'>
                {t('preview.office.manualInstall')}
              </Button>
              <Button type='primary' onClick={onContinue} data-testid='officecli-install-dialog-continue'>
                {t('preview.office.consent.continue')}
              </Button>
            </div>
          </>
        ) : null}

        {phase === 'error' ? (
          <>
            <div
              ref={errorRef}
              className={own.errorBox}
              role='alert'
              aria-live='assertive'
              tabIndex={-1}
              data-testid='officecli-install-dialog-error'
            >
              <div className={own.errorRow}>
                <Caution theme='outline' size={16} aria-hidden='true' />
                <span className={own.errorText}>{failureMessage}</span>
              </div>
              {hasDetails ? (
                <>
                  <button
                    type='button'
                    className={own.detailsToggle}
                    aria-expanded={detailsOpen}
                    onClick={() => setDetailsOpen((open) => !open)}
                    data-testid='officecli-install-dialog-details-toggle'
                  >
                    {t('common.error_details', { defaultValue: 'Error Details' })}
                  </button>
                  {detailsOpen ? (
                    <p className={own.errorDetails} data-testid='officecli-install-dialog-error-details'>
                      {failure?.details}
                    </p>
                  ) : null}
                </>
              ) : null}
            </div>
            <div className={own.footer}>
              <Button type='text' onClick={onManualInstall} data-testid='officecli-install-dialog-manual'>
                {t('preview.office.manualInstall')}
              </Button>
              {canRetry ? (
                <Button type='primary' onClick={() => void startInstall()} data-testid='officecli-install-dialog-retry'>
                  {t('preview.office.consent.retryInstall')}
                </Button>
              ) : null}
              <Button onClick={handleRequestClose} data-testid='officecli-install-dialog-close-footer'>
                {t('common.close', { defaultValue: 'Close' })}
              </Button>
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  );
};

export default OfficeCliInstallDialog;
