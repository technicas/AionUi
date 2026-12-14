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

import { restoreDesktopWebUIFromPreferences, startDesktopWebUI } from '@process/utils/webuiConfig';

const REMOTE_REJECTED = 'Remote WebUI requires an authenticated backend; Local mode can only be served on loopback';

describe('desktop WebUI remote guard', () => {
  beforeEach(() => {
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
  });
});
