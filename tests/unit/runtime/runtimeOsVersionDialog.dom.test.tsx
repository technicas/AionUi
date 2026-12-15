/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  classifyRuntimeFailureDialog,
  isInstallationIntegrityFailure,
  isOsVersionUnsupportedFailure,
} from '@/renderer/services/runtime/runtimeFailureDialog';
import {
  createRuntimeInstallationReconciler,
  RUNTIME_RECONCILE_WINDOW_MS,
} from '@/renderer/services/runtime/runtimeInstallationReconciler';
import type { IRuntimeStatusEvent, RuntimeFailureKind } from '@/common/adapter/ipcBridge';

const failedEvent = (failureKind: RuntimeFailureKind): IRuntimeStatusEvent => ({
  resource: 'node',
  scope: { kind: 'custom_agent', id: 'startup' },
  phase: 'failed',
  failure_kind: failureKind,
  message: 'runtime failure',
});

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('runtimeFailureDialog classification', () => {
  it('routes os_version_unsupported to the dedicated system-version dialog', () => {
    expect(isOsVersionUnsupportedFailure('os_version_unsupported')).toBe(true);
    expect(classifyRuntimeFailureDialog('os_version_unsupported')).toBe('os_version_unsupported');
    expect(isInstallationIntegrityFailure('os_version_unsupported')).toBe(false);
  });

  it('keeps installation-integrity kinds on the integrity dialog', () => {
    for (const kind of ['bundled_resource_missing', 'bundled_resource_invalid', 'validation_failed'] as const) {
      expect(isOsVersionUnsupportedFailure(kind)).toBe(false);
      expect(isInstallationIntegrityFailure(kind)).toBe(true);
      expect(classifyRuntimeFailureDialog(kind)).toBe('installation_integrity');
    }
  });

  it('routes other failure kinds to the generic dialog', () => {
    for (const kind of ['timeout', 'activation_io_failed', 'unsupported_platform', 'unknown', undefined] as const) {
      expect(isOsVersionUnsupportedFailure(kind)).toBe(false);
      expect(isInstallationIntegrityFailure(kind)).toBe(false);
      expect(classifyRuntimeFailureDialog(kind)).toBe('generic');
    }
  });
});

describe('runtime installation reconciler with os_version_unsupported', () => {
  it('does not show the integrity dialog or report for os_version_unsupported', () => {
    const showDialog = vi.fn(() => ({ close: vi.fn() }));
    const report = vi.fn();
    const reconciler = createRuntimeInstallationReconciler({ showDialog, report });

    reconciler.handleStatus(failedEvent('os_version_unsupported'));
    vi.advanceTimersByTime(RUNTIME_RECONCILE_WINDOW_MS + 100);

    expect(showDialog).not.toHaveBeenCalled();
    expect(report).not.toHaveBeenCalled();
  });

  it('still reconciles installation-integrity kinds', () => {
    const close = vi.fn();
    const showDialog = vi.fn(() => ({ close }));
    const report = vi.fn();
    const reconciler = createRuntimeInstallationReconciler({ showDialog, report });

    reconciler.handleStatus(failedEvent('validation_failed'));
    expect(showDialog).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(RUNTIME_RECONCILE_WINDOW_MS + 100);
    expect(report).toHaveBeenCalledTimes(1);
  });
});

describe('failedOsVersion i18n key across locales', () => {
  const localesRoot = path.resolve(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');
  const locales = fs.readdirSync(localesRoot);

  it('is present in every locale settings.json and keeps the {{resource}} placeholder', () => {
    expect(locales.length).toBe(13);
    for (const locale of locales) {
      const settings = JSON.parse(fs.readFileSync(path.join(localesRoot, locale, 'settings.json'), 'utf8')) as {
        runtimeStatus?: Record<string, unknown>;
      };
      const value = settings.runtimeStatus?.failedOsVersion as string | undefined;
      expect(typeof value, `${locale} failedOsVersion`).toBe('string');
      expect(value?.includes('{{resource}}'), `${locale} placeholder`).toBe(true);
      expect(value, `${locale} threshold`).toContain('13.5');
    }
  });
});
