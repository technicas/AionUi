/**
 * Tests for startWebHost (M6)
 *
 * After the M6 auth cleanup, startWebHost is a thin orchestrator: start backend,
 * start static-server, return the combined handle. No credentials, no config
 * file reads — the caller (Electron main process, aionui-web CLI) resolves
 * port / allowRemote from its own source of truth.
 */

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const app = {
  version: '1.0.0',
  isPackaged: false,
  resourcesPath: '/app',
  userDataPath: '/tmp/test-data',
};

function ownBackendOptions() {
  return {
    app,
    staticDir: '/tmp/static',
    backend: {
      kind: 'ownBackend' as const,
      resolveBackend: () => '/bin/backend',
    },
  };
}

function mockWebHostModules(overrides?: {
  startBackend?: ReturnType<typeof vi.fn>;
  startStaticServer?: ReturnType<typeof vi.fn>;
}) {
  const startBackend =
    overrides?.startBackend ??
    vi.fn().mockResolvedValue({
      port: 55555,
      stop: vi.fn().mockResolvedValue(undefined),
    });
  const startStaticServer =
    overrides?.startStaticServer ??
    vi.fn().mockResolvedValue({
      port: 33000,
      host: '127.0.0.1',
      url: 'http://127.0.0.1:33000',
      localUrl: 'http://127.0.0.1:33000',
      stop: vi.fn().mockResolvedValue(undefined),
    });
  vi.doMock('../src/backend-launcher.js', () => ({ startBackend }));
  vi.doMock('../src/static-server.js', () => ({
    startStaticServer,
    checkBackendAuthCapability: vi.fn().mockResolvedValue('ok'),
    AIONCORE_AUTH_PHASE_HEADER: 'x-aioncore-auth-phase',
    AIONCORE_PHASE1_REQUIRED_MESSAGE: 'phase 1 required',
    AUTH_PROBE_TIMEOUT_MS: 5000,
  }));
  return { startBackend, startStaticServer };
}

describe('startWebHost', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.doUnmock('../src/backend-launcher.js');
    vi.doUnmock('../src/static-server.js');
  });

  test('Returns handle without initialPassword', async () => {
    mockWebHostModules();
    const { startWebHost } = await import('../src/index.js');

    const handle = await startWebHost(ownBackendOptions());

    // No initialPassword field on the handle — admin credentials flow through
    // backend's /api/webui/reset-password, not through startWebHost.
    expect('initialPassword' in handle).toBe(false);
    expect(handle.port).toBe(33000);
    expect(handle.host).toBe('127.0.0.1');
    expect(handle.backendPort).toBe(55555);

    await handle.stop();
  });

  test('Backend port conflict: throws and does not leak resources', async () => {
    const startBackend = vi.fn().mockRejectedValue(new Error('EADDRINUSE: backend port conflict'));
    const { startStaticServer } = mockWebHostModules({ startBackend });
    const { startWebHost } = await import('../src/index.js');

    await expect(startWebHost(ownBackendOptions())).rejects.toThrow('EADDRINUSE: backend port conflict');
    expect(startBackend).toHaveBeenCalledTimes(1);
    expect(startStaticServer).not.toHaveBeenCalled();
  });

  test('Static-server port conflict: cleans up backend before throwing', async () => {
    const backendStop = vi.fn().mockResolvedValue(undefined);
    const startBackend = vi.fn().mockResolvedValue({ port: 55555, stop: backendStop });
    const startStaticServer = vi.fn().mockRejectedValue(new Error('EADDRINUSE: static port conflict'));
    mockWebHostModules({ startBackend, startStaticServer });
    const { startWebHost } = await import('../src/index.js');

    await expect(startWebHost(ownBackendOptions())).rejects.toThrow('EADDRINUSE: static port conflict');
    expect(backendStop).toHaveBeenCalledTimes(1);
  });

  test('Stop cleanup: stops static-server then backend in sequence', async () => {
    const order: string[] = [];
    const backendStop = vi.fn(async () => {
      order.push('backend');
    });
    const staticStop = vi.fn(async () => {
      order.push('static');
    });
    mockWebHostModules({
      startBackend: vi.fn().mockResolvedValue({ port: 55555, stop: backendStop }),
      startStaticServer: vi.fn().mockResolvedValue({
        port: 33000,
        host: '127.0.0.1',
        url: 'http://127.0.0.1:33000',
        localUrl: 'http://127.0.0.1:33000',
        stop: staticStop,
      }),
    });
    const { startWebHost } = await import('../src/index.js');

    const handle = await startWebHost(ownBackendOptions());
    await handle.stop();

    expect(order).toEqual(['static', 'backend']);
    expect(staticStop).toHaveBeenCalledTimes(1);
    expect(backendStop).toHaveBeenCalledTimes(1);
  });
});
