/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  providers: {} as Record<string, (params?: unknown) => Promise<unknown>>,
  emit: vi.fn(),
  detectBackendAuthMode: vi.fn(),
}));

vi.mock('@aionui/web-host', () => ({
  REMOTE_WEBUI_REQUIRES_AUTH_MESSAGE: 'remote requires auth',
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    webui: {
      getStatus: { provider: (fn: (params?: unknown) => Promise<unknown>) => (mocks.providers.getStatus = fn) },
      start: { provider: (fn: (params?: unknown) => Promise<unknown>) => (mocks.providers.start = fn) },
      stop: { provider: (fn: (params?: unknown) => Promise<unknown>) => (mocks.providers.stop = fn) },
      statusChanged: { emit: mocks.emit },
    },
  },
}));

vi.mock('@process/utils/webuiConfig', () => ({
  getDesktopWebUIStatus: () => ({
    running: true,
    port: 25808,
    allowRemote: false,
    localUrl: 'http://localhost:25808',
  }),
  startDesktopWebUI: vi.fn(),
  stopDesktopWebUI: vi.fn(),
  setDesktopWebUIInitialPassword: vi.fn(),
  detectBackendAuthMode: mocks.detectBackendAuthMode,
}));

import { initWebuiBridge } from '@/process/bridge/webuiBridge';

describe('webuiBridge getStatus', () => {
  beforeEach(() => {
    mocks.detectBackendAuthMode.mockReset();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: { username: 'admin' } }),
      })
    );
    (globalThis as typeof globalThis & { __backendPort?: number }).__backendPort = 13400;
    initWebuiBridge();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (globalThis as typeof globalThis & { __backendPort?: number }).__backendPort;
  });

  it('attaches the detected auth mode to the status snapshot', async () => {
    mocks.detectBackendAuthMode.mockResolvedValue(true);

    const status = (await mocks.providers.getStatus()) as Record<string, unknown>;

    expect(mocks.detectBackendAuthMode).toHaveBeenCalledWith(13400);
    expect(status.authMode).toBe(true);
    expect(status.adminUsername).toBe('admin');
  });

  it('reports local mode when the backend probe returns false', async () => {
    mocks.detectBackendAuthMode.mockResolvedValue(false);

    const status = (await mocks.providers.getStatus()) as Record<string, unknown>;

    expect(status.authMode).toBe(false);
  });

  it('rejects the start provider when allowRemote is requested', async () => {
    await expect(mocks.providers.start({ allowRemote: true })).rejects.toThrow('remote requires auth');
  });
});
