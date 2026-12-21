/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  OFFICECLI_SERVER_INSTALL_COMMAND,
  errorCodeToI18nKey,
  formatBytes,
  getPlanVersionDisplay,
  isConsentCode,
  isMissingInstallCode,
  isRemoteScriptPlan,
  normalizeOfficeInstallPlan,
  normalizeOfficeWatchErrorCode,
  resolveOfficeErrorActions,
} from '../../../packages/desktop/src/renderer/pages/conversation/Preview/components/viewers/officecliInstall';

const plan = {
  reason: 'missing',
  mode: 'download_asset',
  target_version: '1.0.165',
  source_url: 'https://d.officecli.ai/releases/download/v1.0.165/officecli.zip',
  fallback_url: 'https://github.com/iOfficeAI/OfficeCLI/releases/download/v1.0.165/officecli.zip',
  sha256: 'a'.repeat(64),
  size_bytes: 28.4 * 1024 * 1024,
  install_path: '%LOCALAPPDATA%\\OfficeCli\\officecli.exe',
};

describe('error code whitelist', () => {
  it('recognizes old and new BUG-125 codes and rejects unknown strings', () => {
    for (const code of [
      'OFFICECLI_NOT_FOUND',
      'OFFICECLI_INSTALL_FAILED',
      'OFFICECLI_INSTALL_CONSENT_REQUIRED',
      'OFFICECLI_UPDATE_CONSENT_REQUIRED',
      'OFFICECLI_INSTALL_VERIFICATION_FAILED',
      'OFFICECLI_DOWNLOAD_FAILED',
      'OFFICECLI_WRITE_FAILED',
      'OFFICECLI_UNSUPPORTED_PLATFORM',
      'OFFICECLI_PORT_TIMEOUT',
      'OFFICECLI_START_FAILED',
      'PATH_OUTSIDE_SANDBOX',
    ]) {
      expect(normalizeOfficeWatchErrorCode(code)).toBe(code);
    }
    expect(normalizeOfficeWatchErrorCode('SOMETHING_ELSE')).toBeUndefined();
    expect(normalizeOfficeWatchErrorCode(undefined)).toBeUndefined();
    expect(normalizeOfficeWatchErrorCode(null)).toBeUndefined();
  });

  it('maps each code to its i18n key and falls back to startFailed', () => {
    expect(errorCodeToI18nKey('OFFICECLI_INSTALL_CONSENT_REQUIRED')).toBe('preview.office.errors.consentRequired');
    expect(errorCodeToI18nKey('OFFICECLI_UPDATE_CONSENT_REQUIRED')).toBe('preview.office.errors.updateConsentRequired');
    expect(errorCodeToI18nKey('OFFICECLI_INSTALL_VERIFICATION_FAILED')).toBe(
      'preview.office.errors.verificationFailed'
    );
    expect(errorCodeToI18nKey('OFFICECLI_DOWNLOAD_FAILED')).toBe('preview.office.errors.downloadFailed');
    expect(errorCodeToI18nKey('OFFICECLI_WRITE_FAILED')).toBe('preview.office.errors.writeFailed');
    expect(errorCodeToI18nKey('OFFICECLI_UNSUPPORTED_PLATFORM')).toBe('preview.office.errors.unsupportedPlatform');
    expect(errorCodeToI18nKey('OFFICECLI_NOT_FOUND')).toBe('preview.office.errors.officecliNotFound');
    expect(errorCodeToI18nKey('OFFICECLI_INSTALL_FAILED')).toBe('preview.office.errors.installFailed');
    expect(errorCodeToI18nKey(undefined)).toBe('preview.office.errors.startFailed');
  });

  it('identifies consent/missing codes', () => {
    expect(isConsentCode('OFFICECLI_INSTALL_CONSENT_REQUIRED')).toBe(true);
    expect(isConsentCode('OFFICECLI_UPDATE_CONSENT_REQUIRED')).toBe(true);
    expect(isConsentCode('OFFICECLI_NOT_FOUND')).toBe(false);
    expect(isMissingInstallCode('OFFICECLI_NOT_FOUND')).toBe(true);
    expect(isMissingInstallCode('OFFICECLI_INSTALL_CONSENT_REQUIRED')).toBe(true);
    expect(isMissingInstallCode('OFFICECLI_INSTALL_FAILED')).toBe(false);
  });
});

describe('resolveOfficeErrorActions', () => {
  it('desktop: missing/consent codes become needs-install with install/manual/redetect actions', () => {
    for (const code of ['OFFICECLI_NOT_FOUND', 'OFFICECLI_INSTALL_CONSENT_REQUIRED'] as const) {
      expect(resolveOfficeErrorActions(code, true)).toEqual({
        variant: 'needs-install',
        showInstallButton: true,
        showRetryInstall: false,
        showManualLink: true,
        showRedetect: true,
        showServerInstallGuide: false,
        showRetry: false,
      });
    }
  });

  it('desktop: update consent becomes needs-update', () => {
    expect(resolveOfficeErrorActions('OFFICECLI_UPDATE_CONSENT_REQUIRED', true)).toMatchObject({
      variant: 'needs-update',
      showInstallButton: true,
      showManualLink: true,
      showRedetect: true,
    });
  });

  it('desktop: install failures become install-error with retry install and manual link', () => {
    for (const code of [
      'OFFICECLI_INSTALL_FAILED',
      'OFFICECLI_INSTALL_VERIFICATION_FAILED',
      'OFFICECLI_DOWNLOAD_FAILED',
      'OFFICECLI_WRITE_FAILED',
    ] as const) {
      expect(resolveOfficeErrorActions(code, true)).toMatchObject({
        variant: 'install-error',
        showRetryInstall: true,
        showManualLink: true,
        showInstallButton: false,
        showRedetect: false,
        showServerInstallGuide: false,
      });
    }
    expect(resolveOfficeErrorActions('OFFICECLI_UNSUPPORTED_PLATFORM', true)).toMatchObject({
      variant: 'install-error',
      showRetryInstall: false,
      showManualLink: true,
    });
  });

  it('desktop: timeout retries, sandbox/start-failed/unknown offer no actions', () => {
    expect(resolveOfficeErrorActions('OFFICECLI_PORT_TIMEOUT', true)).toMatchObject({
      variant: 'error',
      showRetry: true,
    });
    expect(resolveOfficeErrorActions('PATH_OUTSIDE_SANDBOX', true)).toMatchObject({
      variant: 'error',
      showRetry: false,
      showManualLink: false,
    });
    expect(resolveOfficeErrorActions('OFFICECLI_START_FAILED', true)).toMatchObject({
      variant: 'error',
      showRetry: false,
    });
    expect(resolveOfficeErrorActions(undefined, true)).toMatchObject({ variant: 'error', showRetry: false });
  });

  it('web: all missing/consent/install-failure codes become the server guide (never a local install)', () => {
    for (const code of [
      'OFFICECLI_NOT_FOUND',
      'OFFICECLI_INSTALL_CONSENT_REQUIRED',
      'OFFICECLI_UPDATE_CONSENT_REQUIRED',
      'OFFICECLI_INSTALL_FAILED',
      'OFFICECLI_INSTALL_VERIFICATION_FAILED',
      'OFFICECLI_DOWNLOAD_FAILED',
      'OFFICECLI_WRITE_FAILED',
      'OFFICECLI_UNSUPPORTED_PLATFORM',
    ] as const) {
      expect(resolveOfficeErrorActions(code, false)).toEqual({
        variant: 'server-guide',
        showInstallButton: false,
        showRetryInstall: false,
        showManualLink: false,
        showRedetect: false,
        showServerInstallGuide: true,
        showRetry: true,
      });
    }
    expect(resolveOfficeErrorActions('OFFICECLI_PORT_TIMEOUT', false)).toMatchObject({
      variant: 'error',
      showRetry: true,
      showServerInstallGuide: false,
    });
    expect(resolveOfficeErrorActions('PATH_OUTSIDE_SANDBOX', false)).toMatchObject({
      variant: 'error',
      showRetry: false,
      showServerInstallGuide: false,
    });
  });

  it('keeps the manual server install command text', () => {
    expect(OFFICECLI_SERVER_INSTALL_COMMAND).toBe('curl -fsSL https://d.officecli.ai/install.sh | bash');
  });
});

describe('normalizeOfficeInstallPlan', () => {
  it('accepts a complete plan and keeps optional fields', () => {
    expect(normalizeOfficeInstallPlan(plan)).toEqual(plan);
  });

  it('accepts the minimal required triplet', () => {
    const minimal = {
      target_version: '1.0.165',
      source_url: 'https://example.test/a.zip',
      sha256: 'b'.repeat(64),
    };
    expect(normalizeOfficeInstallPlan(minimal)).toEqual({ ...minimal, reason: 'missing' });
  });

  it('returns undefined when required security fields are missing or raw is invalid', () => {
    expect(normalizeOfficeInstallPlan(undefined)).toBeUndefined();
    expect(normalizeOfficeInstallPlan(null)).toBeUndefined();
    expect(normalizeOfficeInstallPlan('plan')).toBeUndefined();
    expect(normalizeOfficeInstallPlan({ ...plan, target_version: '' })).toBeUndefined();
    expect(normalizeOfficeInstallPlan({ ...plan, source_url: undefined })).toBeUndefined();
    expect(normalizeOfficeInstallPlan({ ...plan, sha256: 42 })).toBeUndefined();
  });

  it('drops invalid optional fields instead of failing', () => {
    const normalized = normalizeOfficeInstallPlan({
      ...plan,
      size_bytes: -5,
      fallback_url: '',
      install_path: '   ',
    });
    expect(normalized).toBeDefined();
    expect(normalized?.size_bytes).toBeUndefined();
    expect(normalized?.fallback_url).toBeUndefined();
    expect(normalized?.install_path).toBeUndefined();
  });
});

describe('plan helpers', () => {
  it('detects update-style version transitions', () => {
    expect(getPlanVersionDisplay({ ...plan, reason: 'update', current_version: '0.9.1' })).toEqual({
      kind: 'update',
      current: '0.9.1',
      target: '1.0.165',
    });
    expect(getPlanVersionDisplay({ ...plan, current_version: '0.9.1' }).kind).toBe('update');
    expect(getPlanVersionDisplay(plan)).toEqual({ kind: 'new', target: '1.0.165' });
    expect(getPlanVersionDisplay({ ...plan, reason: 'update', current_version: '1.0.165' })).toEqual({
      kind: 'update',
      current: '1.0.165',
      target: '1.0.165',
    });
  });

  it('detects the legacy remote_script mode', () => {
    expect(isRemoteScriptPlan({ ...plan, mode: 'remote_script' })).toBe(true);
    expect(isRemoteScriptPlan(plan)).toBe(false);
    expect(isRemoteScriptPlan(null)).toBe(false);
  });

  it('formats byte sizes and ignores invalid input', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(28.4 * 1024 * 1024)).toBe('28.4 MB');
    expect(formatBytes(1024 * 1024 * 1024)).toBe('1 GB');
    expect(formatBytes(undefined)).toBeUndefined();
    expect(formatBytes(-1)).toBeUndefined();
    expect(formatBytes(Number.NaN)).toBeUndefined();
  });
});
