/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-125 pure helpers for the Office preview install consent flow: error-code
 * whitelist, action plan resolution (desktop consent vs web server guide),
 * install-plan normalization and formatting helpers. No React / IPC here so it
 * is directly unit-testable.
 */

import type { OfficecliInstallPlan } from '@/common/types/office/preview';

export type OfficeWatchErrorCode =
  | 'OFFICECLI_NOT_FOUND'
  | 'OFFICECLI_INSTALL_FAILED'
  | 'OFFICECLI_INSTALL_CONSENT_REQUIRED'
  | 'OFFICECLI_UPDATE_CONSENT_REQUIRED'
  | 'OFFICECLI_INSTALL_VERIFICATION_FAILED'
  | 'OFFICECLI_DOWNLOAD_FAILED'
  | 'OFFICECLI_WRITE_FAILED'
  | 'OFFICECLI_UNSUPPORTED_PLATFORM'
  | 'OFFICECLI_PORT_TIMEOUT'
  | 'OFFICECLI_START_FAILED'
  | 'PATH_OUTSIDE_SANDBOX';

const OFFICE_WATCH_ERROR_CODES = new Set<string>([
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
]);

const ERROR_I18N_KEYS: Record<OfficeWatchErrorCode, string> = {
  OFFICECLI_NOT_FOUND: 'preview.office.errors.officecliNotFound',
  OFFICECLI_INSTALL_FAILED: 'preview.office.errors.installFailed',
  OFFICECLI_INSTALL_CONSENT_REQUIRED: 'preview.office.errors.consentRequired',
  OFFICECLI_UPDATE_CONSENT_REQUIRED: 'preview.office.errors.updateConsentRequired',
  OFFICECLI_INSTALL_VERIFICATION_FAILED: 'preview.office.errors.verificationFailed',
  OFFICECLI_DOWNLOAD_FAILED: 'preview.office.errors.downloadFailed',
  OFFICECLI_WRITE_FAILED: 'preview.office.errors.writeFailed',
  OFFICECLI_UNSUPPORTED_PLATFORM: 'preview.office.errors.unsupportedPlatform',
  OFFICECLI_PORT_TIMEOUT: 'preview.office.errors.portTimeout',
  OFFICECLI_START_FAILED: 'preview.office.errors.startFailed',
  PATH_OUTSIDE_SANDBOX: 'preview.office.errors.outsideSandbox',
};

export type OfficeErrorVariant = 'needs-install' | 'needs-update' | 'install-error' | 'server-guide' | 'error';

export type OfficeErrorActionPlan = {
  variant: OfficeErrorVariant;
  /** Electron: open the consent dialog. */
  showInstallButton: boolean;
  /** Electron: POST install directly (no second consent). */
  showRetryInstall: boolean;
  /** Electron: external manual install guide link. */
  showManualLink: boolean;
  /** Electron: retry the preview start (re-detect officecli). */
  showRedetect: boolean;
  /** Web: copyable server-side install command. */
  showServerInstallGuide: boolean;
  /** Existing retry for transient start failures (PORT_TIMEOUT). */
  showRetry: boolean;
};

// officecli runs next to the backend, so on web deployments it must be
// installed on the server. Manual server-side install command (never executed
// by the frontend; shown as copyable text only).
export const OFFICECLI_SERVER_INSTALL_COMMAND = 'curl -fsSL https://d.officecli.ai/install.sh | bash';

export function normalizeOfficeWatchErrorCode(error?: string | null): OfficeWatchErrorCode | undefined {
  if (typeof error !== 'string' || !OFFICE_WATCH_ERROR_CODES.has(error)) return undefined;
  return error as OfficeWatchErrorCode;
}

export function errorCodeToI18nKey(code: OfficeWatchErrorCode | undefined): string {
  return code ? ERROR_I18N_KEYS[code] : 'preview.office.errors.startFailed';
}

export function isConsentCode(code: OfficeWatchErrorCode | undefined): boolean {
  return code === 'OFFICECLI_INSTALL_CONSENT_REQUIRED' || code === 'OFFICECLI_UPDATE_CONSENT_REQUIRED';
}

export function isMissingInstallCode(code: OfficeWatchErrorCode | undefined): boolean {
  return code === 'OFFICECLI_NOT_FOUND' || code === 'OFFICECLI_INSTALL_CONSENT_REQUIRED';
}

const INSTALL_ERROR_CODES = new Set<OfficeWatchErrorCode>([
  'OFFICECLI_INSTALL_FAILED',
  'OFFICECLI_INSTALL_VERIFICATION_FAILED',
  'OFFICECLI_DOWNLOAD_FAILED',
  'OFFICECLI_WRITE_FAILED',
  'OFFICECLI_UNSUPPORTED_PLATFORM',
]);

const WEB_SERVER_GUIDE_CODES = new Set<OfficeWatchErrorCode>([
  'OFFICECLI_NOT_FOUND',
  'OFFICECLI_INSTALL_CONSENT_REQUIRED',
  'OFFICECLI_UPDATE_CONSENT_REQUIRED',
  ...INSTALL_ERROR_CODES,
]);

const NO_ACTION_PLAN: OfficeErrorActionPlan = {
  variant: 'error',
  showInstallButton: false,
  showRetryInstall: false,
  showManualLink: false,
  showRedetect: false,
  showServerInstallGuide: false,
  showRetry: false,
};

/**
 * Decide what actions the preview can offer for an error code.
 * Desktop consent/missing codes become inline "needs install/update" panels;
 * web deployments only ever get the server-side install guide (never a local
 * install button or dialog).
 */
export function resolveOfficeErrorActions(
  code: OfficeWatchErrorCode | undefined,
  isElectron: boolean
): OfficeErrorActionPlan {
  if (!code) return NO_ACTION_PLAN;

  if (!isElectron) {
    if (WEB_SERVER_GUIDE_CODES.has(code)) {
      return {
        ...NO_ACTION_PLAN,
        variant: 'server-guide',
        showServerInstallGuide: true,
        showRetry: true,
      };
    }
    return code === 'OFFICECLI_PORT_TIMEOUT'
      ? { ...NO_ACTION_PLAN, variant: 'error', showRetry: true }
      : NO_ACTION_PLAN;
  }

  if (code === 'OFFICECLI_NOT_FOUND' || code === 'OFFICECLI_INSTALL_CONSENT_REQUIRED') {
    return {
      ...NO_ACTION_PLAN,
      variant: 'needs-install',
      showInstallButton: true,
      showManualLink: true,
      showRedetect: true,
    };
  }
  if (code === 'OFFICECLI_UPDATE_CONSENT_REQUIRED') {
    return {
      ...NO_ACTION_PLAN,
      variant: 'needs-update',
      showInstallButton: true,
      showManualLink: true,
      showRedetect: true,
    };
  }
  if (code === 'OFFICECLI_UNSUPPORTED_PLATFORM') {
    return {
      ...NO_ACTION_PLAN,
      variant: 'install-error',
      showManualLink: true,
    };
  }
  if (INSTALL_ERROR_CODES.has(code)) {
    return {
      ...NO_ACTION_PLAN,
      variant: 'install-error',
      showRetryInstall: true,
      showManualLink: true,
    };
  }
  if (code === 'OFFICECLI_PORT_TIMEOUT') {
    return { ...NO_ACTION_PLAN, variant: 'error', showRetry: true };
  }
  return NO_ACTION_PLAN;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const nonEmptyString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim().length > 0 ? value : undefined;

const nonNegativeNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;

/**
 * Tolerantly normalize the wire `install_plan`. A plan is only shown when the
 * three security-critical fields (target version, source URL, SHA-256) are
 * present; otherwise the dialog falls back to the generic "no plan" note
 * instead of fabricating URLs or hashes.
 */
export function normalizeOfficeInstallPlan(raw: unknown): OfficecliInstallPlan | undefined {
  if (!isRecord(raw)) return undefined;
  const targetVersion = nonEmptyString(raw.target_version);
  const sourceUrl = nonEmptyString(raw.source_url);
  const sha256 = nonEmptyString(raw.sha256);
  if (!targetVersion || !sourceUrl || !sha256) return undefined;
  const plan: OfficecliInstallPlan = {
    reason: nonEmptyString(raw.reason) ?? 'missing',
    target_version: targetVersion,
    source_url: sourceUrl,
    sha256,
  };
  const mode = nonEmptyString(raw.mode);
  if (mode) plan.mode = mode;
  const currentVersion = nonEmptyString(raw.current_version);
  if (currentVersion) plan.current_version = currentVersion;
  const fallbackUrl = nonEmptyString(raw.fallback_url);
  if (fallbackUrl) plan.fallback_url = fallbackUrl;
  const sizeBytes = nonNegativeNumber(raw.size_bytes);
  if (sizeBytes !== undefined) plan.size_bytes = sizeBytes;
  const installPath = nonEmptyString(raw.install_path);
  if (installPath) plan.install_path = installPath;
  const releaseNotesUrl = nonEmptyString(raw.release_notes_url);
  if (releaseNotesUrl) plan.release_notes_url = releaseNotesUrl;
  return plan;
}

/** True when the consent dialog should present the legacy remote-script wording. */
export function isRemoteScriptPlan(plan?: OfficecliInstallPlan | null): boolean {
  return plan?.mode === 'remote_script';
}

/** Update-style version display (`vCurrent → vTarget`) vs a fresh install (`vTarget`). */
export function getPlanVersionDisplay(plan: OfficecliInstallPlan): {
  kind: 'new' | 'update';
  current?: string;
  target: string;
} {
  const current = nonEmptyString(plan.current_version);
  if (plan.reason === 'update' || (current && current !== plan.target_version)) {
    return { kind: 'update', current, target: plan.target_version };
  }
  return { kind: 'new', target: plan.target_version };
}

/** Human-readable byte size (`28.4 MB`); undefined for missing/invalid input. */
export function formatBytes(bytes?: number): string | undefined {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return undefined;
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  const rounded = Math.round(value * 10) / 10;
  return `${rounded} ${units[unitIndex]}`;
}
