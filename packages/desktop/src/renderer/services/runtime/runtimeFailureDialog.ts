/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */
import type { RuntimeFailureKind } from '@/common/adapter/ipcBridge';

/** Failure kinds that mean the installed runtime component is missing/corrupt
 * and drive the install-integrity dialog/reconciler. */
export const INSTALLATION_INTEGRITY_FAILURES = new Set<RuntimeFailureKind>([
  'bundled_resource_missing',
  'bundled_resource_invalid',
  'validation_failed',
]);

export type RuntimeFailureDialogKind = 'installation_integrity' | 'os_version_unsupported' | 'generic';

export function isInstallationIntegrityFailure(kind: RuntimeFailureKind | undefined): boolean {
  return INSTALLATION_INTEGRITY_FAILURES.has(kind ?? 'unknown');
}

/**
 * Host OS is below the minimum supported version for the managed runtime
 * (BUG-147): show the dedicated system-version dialog, never the
 * installation-integrity dialog or the Sentry integrity report.
 */
export function isOsVersionUnsupportedFailure(kind: RuntimeFailureKind | undefined): boolean {
  return kind === 'os_version_unsupported';
}

/** Decide which modal a failed runtime event routes to. */
export function classifyRuntimeFailureDialog(kind: RuntimeFailureKind | undefined): RuntimeFailureDialogKind {
  if (isOsVersionUnsupportedFailure(kind)) return 'os_version_unsupported';
  if (isInstallationIntegrityFailure(kind)) return 'installation_integrity';
  return 'generic';
}
