/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it, vi } from 'vitest';
import {
  runResetPass,
  type ResetPassLogger,
  type ResetPassRunnerOptions,
} from '../../../packages/web-cli/src/resetpassRunner.js';

function makeLogger() {
  const logs: Record<keyof ResetPassLogger, string[]> = {
    info: [],
    success: [],
    error: [],
    warning: [],
    highlight: [],
  };
  const log: ResetPassLogger = {
    info: (msg) => logs.info.push(msg),
    success: (msg) => logs.success.push(msg),
    error: (msg) => logs.error.push(msg),
    warning: (msg) => logs.warning.push(msg),
    highlight: (msg) => logs.highlight.push(msg),
  };
  return { log, logs };
}

function makeOptions(overrides: Partial<ResetPassRunnerOptions> = {}): {
  options: ResetPassRunnerOptions;
  logs: Record<keyof ResetPassLogger, string[]>;
  startLocalBackend: ReturnType<typeof vi.fn>;
  resetViaProxy: ReturnType<typeof vi.fn>;
  resetViaBackend: ReturnType<typeof vi.fn>;
  resolveBackendBin: ReturnType<typeof vi.fn>;
  detectRunningMode: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
} {
  const { log, logs } = makeLogger();
  const stop = vi.fn().mockResolvedValue(undefined);
  const startLocalBackend = vi.fn().mockResolvedValue({ port: 4321, stop });
  const resetViaProxy = vi.fn().mockResolvedValue('ProxyPass123');
  const resetViaBackend = vi.fn().mockResolvedValue('BackendPass123');
  const resolveBackendBin = vi.fn().mockReturnValue('/bin/aioncore');
  const detectRunningMode = vi.fn().mockResolvedValue('none');
  const options: ResetPassRunnerOptions = {
    workDir: '/data',
    webuiPort: 25809,
    logDir: '/data/logs',
    resourcesPath: '/repo',
    log,
    resolveBackendBin,
    detectRunningMode,
    startLocalBackend,
    resetViaProxy,
    resetViaBackend,
    ...overrides,
  };
  return {
    options,
    logs,
    startLocalBackend,
    resetViaProxy,
    resetViaBackend,
    resolveBackendBin,
    detectRunningMode,
    stop,
  };
}

describe('runResetPass', () => {
  it('runs the offline local backend path when no WebUI is running', async () => {
    const mocks = makeOptions();
    mocks.detectRunningMode.mockResolvedValue('none');

    const exitCode = await runResetPass(mocks.options);

    expect(exitCode).toBe(0);
    expect(mocks.detectRunningMode).toHaveBeenCalledWith(25809);
    expect(mocks.resolveBackendBin).toHaveBeenCalledTimes(1);
    expect(mocks.startLocalBackend).toHaveBeenCalledWith({
      workDir: '/data',
      logDir: '/data/logs',
      backendBin: '/bin/aioncore',
      resourcesPath: '/repo',
    });
    expect(mocks.resetViaBackend).toHaveBeenCalledWith(4321);
    expect(mocks.resetViaProxy).not.toHaveBeenCalled();
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    expect(mocks.logs.success).toContain('Password reset successfully.');
    expect(mocks.logs.highlight).toContain('BackendPass123');
  });

  it('fails fast when a running authenticated WebUI owns the data dir (never starts a second backend)', async () => {
    const mocks = makeOptions();
    mocks.detectRunningMode.mockResolvedValue('auth');

    const exitCode = await runResetPass(mocks.options);

    expect(exitCode).toBe(1);
    expect(mocks.startLocalBackend).not.toHaveBeenCalled();
    expect(mocks.resetViaProxy).not.toHaveBeenCalled();
    expect(mocks.resetViaBackend).not.toHaveBeenCalled();
    expect(mocks.resolveBackendBin).not.toHaveBeenCalled();
    expect(mocks.logs.error.join('\n')).toMatch(/authenticated WebUI/i);
    expect(mocks.logs.error.join('\n')).toMatch(/instance lock/i);
    expect(mocks.logs.info.join('\n')).toMatch(/Stop the running WebUI/i);
  });

  it('reuses a running local-mode WebUI through its proxy', async () => {
    const mocks = makeOptions();
    mocks.detectRunningMode.mockResolvedValue('local');

    const exitCode = await runResetPass(mocks.options);

    expect(exitCode).toBe(0);
    expect(mocks.resetViaProxy).toHaveBeenCalledWith(25809);
    expect(mocks.startLocalBackend).not.toHaveBeenCalled();
    expect(mocks.resetViaBackend).not.toHaveBeenCalled();
    expect(mocks.logs.success).toContain('Password reset successfully.');
    expect(mocks.logs.highlight).toContain('ProxyPass123');
  });

  it('returns failure and hints the offline path when the local proxy reset fails', async () => {
    const mocks = makeOptions();
    mocks.detectRunningMode.mockResolvedValue('local');
    mocks.resetViaProxy.mockRejectedValue(new Error('reset-password failed (403): denied'));

    const exitCode = await runResetPass(mocks.options);

    expect(exitCode).toBe(1);
    expect(mocks.startLocalBackend).not.toHaveBeenCalled();
    expect(mocks.logs.error.join('\n')).toContain('403');
    expect(mocks.logs.info.join('\n')).toMatch(/Stop the running WebUI/i);
  });

  it('stops the short-lived backend and returns failure when reset fails', async () => {
    const mocks = makeOptions();
    mocks.resetViaBackend.mockRejectedValue(new Error('reset-password returned no new_password'));

    const exitCode = await runResetPass(mocks.options);

    expect(exitCode).toBe(1);
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    expect(mocks.logs.error.join('\n')).toContain('no new_password');
  });

  it('returns failure when the short-lived backend cannot start due to the data-dir instance lock', async () => {
    const mocks = makeOptions();
    mocks.startLocalBackend.mockRejectedValue(
      new Error(
        'backend startup failed: BOOTSTRAP_PEER_ALREADY_RUNNING (another aioncore already owns this data directory)'
      )
    );

    const exitCode = await runResetPass(mocks.options);

    expect(exitCode).toBe(1);
    expect(mocks.resetViaBackend).not.toHaveBeenCalled();
    const errors = mocks.logs.error.join('\n');
    expect(errors).toMatch(/running WebUI/i);
    expect(errors).toMatch(/instance lock/i);
    expect(errors).toMatch(/Stop the running WebUI first/i);
    expect(errors).toContain('BOOTSTRAP_PEER_ALREADY_RUNNING');
  });

  it('returns failure when the backend binary cannot be resolved', async () => {
    const mocks = makeOptions();
    mocks.resolveBackendBin.mockImplementation(() => {
      throw new Error('Cannot find "aioncore". Set AIONUI_BACKEND_BIN or put it on PATH.');
    });

    const exitCode = await runResetPass(mocks.options);

    expect(exitCode).toBe(1);
    expect(mocks.startLocalBackend).not.toHaveBeenCalled();
    expect(mocks.resetViaBackend).not.toHaveBeenCalled();
    expect(mocks.logs.error.join('\n')).toContain('Cannot find "aioncore"');
  });

  it('reports generic backend startup errors without the instance-lock hint', async () => {
    const mocks = makeOptions();
    mocks.startLocalBackend.mockRejectedValue(new Error('spawn aioncore ENOENT'));

    const exitCode = await runResetPass(mocks.options);

    expect(exitCode).toBe(1);
    const errors = mocks.logs.error.join('\n');
    expect(errors).toContain('spawn aioncore ENOENT');
    expect(errors).not.toMatch(/instance lock/i);
  });

  it('warns when stopping the short-lived backend fails after a successful reset', async () => {
    const mocks = makeOptions();
    mocks.stop.mockRejectedValue(new Error('stop boom'));

    const exitCode = await runResetPass(mocks.options);

    expect(exitCode).toBe(0);
    expect(mocks.logs.warning.join('\n')).toContain('backend stop failed: stop boom');
  });
});
