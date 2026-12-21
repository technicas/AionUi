/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  startWebHost: vi.fn(),
  httpRequest: vi.fn(),
  handleStop: vi.fn(),
}));

vi.mock('electron', () => ({
  app: {
    getVersion: () => '2.2.2-test',
    isPackaged: true,
    getAppPath: () => '/app',
  },
}));
vi.mock('@aionui/web-host', () => ({
  startWebHost: mocks.startWebHost,
  REMOTE_WEBUI_REQUIRES_AUTH_MESSAGE:
    'Remote WebUI requires an authenticated backend; Local mode can only be served on loopback',
}));
vi.mock('@/common/adapter/httpBridge', () => ({
  httpRequest: mocks.httpRequest,
}));
vi.mock('@/process/utils/initStorage', () => ({
  getSystemDir: () => ({ cacheDir: '/cache', workDir: '/work', logDir: '/logs' }),
}));
vi.mock('@/process/utils/utils', () => ({
  getDataPath: () => '/data',
}));

import {
  detectBackendAuthMode,
  restoreDesktopWebUIFromPreferences,
  startDesktopWebUI,
  stopDesktopWebUI,
} from '@process/utils/webuiConfig';

const REMOTE_REJECTED = 'Remote WebUI requires an authenticated backend; Local mode can only be served on loopback';

describe('desktop WebUI remote guard', () => {
  beforeEach(async () => {
    // Reset module-level currentHandle so each test starts from a stopped state.
    await stopDesktopWebUI();
    mocks.startWebHost.mockReset();
    mocks.httpRequest.mockReset();
    mocks.handleStop.mockReset().mockResolvedValue(undefined);
    mocks.startWebHost.mockResolvedValue({
      port: 25808,
      backendPort: 13400,
      url: 'http://127.0.0.1:25808',
      localUrl: 'http://127.0.0.1:25808',
      stop: mocks.handleStop,
    });
    (globalThis as typeof globalThis & { __backendPort?: number }).__backendPort = 13400;
  });

  afterEach(() => {
    delete (globalThis as typeof globalThis & { __backendPort?: number }).__backendPort;
  });

  it('rejects remote start before binding the local desktop backend', async () => {
    await expect(startDesktopWebUI({ port: 25808, allowRemote: true })).rejects.toThrow(REMOTE_REJECTED);

    expect(mocks.startWebHost).not.toHaveBeenCalled();
  });

  it('still starts loopback WebUI against the existing backend', async () => {
    const handle = await startDesktopWebUI({ port: 25808, allowRemote: false });

    expect(mocks.startWebHost).toHaveBeenCalledWith(
      expect.objectContaining({ port: 25808, allowRemote: false, backend: { kind: 'useExistingBackend', port: 13400 } })
    );
    expect(handle.localUrl).toBe('http://127.0.0.1:25808');
    expect(handle.allowRemote).toBe(false);
  });

  it('rolls back persisted remote and enabled flags when auto-restore is rejected', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.httpRequest.mockImplementation((method: string) => {
      if (method === 'GET') {
        return Promise.resolve({
          'webui.desktop.enabled': true,
          'webui.desktop.allowRemote': true,
          'webui.desktop.port': 25808,
        });
      }
      return Promise.resolve(undefined);
    });

    await restoreDesktopWebUIFromPreferences();

    expect(mocks.startWebHost).not.toHaveBeenCalled();
    const puts = mocks.httpRequest.mock.calls.filter(([method]) => method === 'PUT');
    expect(puts).toHaveLength(2);
    expect(puts[0][2]).toEqual({ 'webui.desktop.enabled': false });
    expect(puts[1][2]).toEqual({ 'webui.desktop.allowRemote': false });
    consoleError.mockRestore();
  });

  it('auto-restores loopback WebUI from preferences', async () => {
    mocks.httpRequest.mockImplementation((method: string) => {
      if (method === 'GET') {
        return Promise.resolve({
          'webui.desktop.enabled': true,
          'webui.desktop.allowRemote': false,
          'webui.desktop.port': 25808,
        });
      }
      return Promise.resolve(undefined);
    });

    await restoreDesktopWebUIFromPreferences();

    expect(mocks.startWebHost).toHaveBeenCalledWith(expect.objectContaining({ allowRemote: false, port: 25808 }));
    expect(mocks.handleStop).not.toHaveBeenCalled();
  });
});

describe('detectBackendAuthMode', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns true when /api/auth/user answers 401 (non-local auth backend)', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ status: 401 });
    vi.stubGlobal('fetch', fetchMock);

    await expect(detectBackendAuthMode(13400)).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:13400/api/auth/user',
      expect.objectContaining({ method: 'GET', credentials: 'omit', redirect: 'error' })
    );
  });

  it('returns false when the local backend answers 200', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ status: 200 });
    vi.stubGlobal('fetch', fetchMock);

    await expect(detectBackendAuthMode(13400)).resolves.toBe(false);
  });

  it('returns false on unexpected status or network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 500 }));
    await expect(detectBackendAuthMode(13400)).resolves.toBe(false);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));
    await expect(detectBackendAuthMode(13400)).resolves.toBe(false);
  });

  it('returns false without probing when no backend port is available', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(detectBackendAuthMode(undefined)).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
