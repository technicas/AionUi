/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../src/backend-launcher.js', () => ({ startBackend: vi.fn() }));
vi.mock('../src/static-server.js', () => ({
  startStaticServer: vi.fn(),
  checkBackendAuthCapability: vi.fn(),
  AIONCORE_PHASE1_REQUIRED_MESSAGE:
    'AionCore is missing Phase 1 auth security capabilities; use the AionCore bundled with this AionUi release',
  AUTH_PROBE_TIMEOUT_MS: 5000,
}));

import { startBackend } from '../src/backend-launcher.js';
import { checkBackendAuthCapability, startStaticServer } from '../src/static-server.js';
import { startWebHost } from '../src/index.js';

const app = {
  version: '1.0.0',
  isPackaged: false,
  resourcesPath: '/app',
  userDataPath: '/tmp/test-data',
};

describe('startWebHost ownBackend auth options', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(startBackend).mockResolvedValue({ port: 55555, stop: vi.fn().mockResolvedValue(undefined) });
    vi.mocked(checkBackendAuthCapability).mockResolvedValue('ok');
    vi.mocked(startStaticServer).mockResolvedValue({
      port: 33000,
      host: '127.0.0.1',
      url: 'http://127.0.0.1:33000',
      localUrl: 'http://127.0.0.1:33000',
      stop: vi.fn().mockResolvedValue(undefined),
    });
  });

  test('forwards local and bootstrapSecret to startBackend without exposing them on the handle', async () => {
    const handle = await startWebHost({
      app,
      staticDir: '/tmp/static',
      backend: {
        kind: 'ownBackend',
        resolveBackend: () => '/bin/backend',
        local: false,
        bootstrapSecret: 's3cr3t',
      },
    });

    expect(vi.mocked(startBackend)).toHaveBeenCalledWith(
      expect.objectContaining({ local: false, bootstrapSecret: 's3cr3t' })
    );
    expect(vi.mocked(checkBackendAuthCapability)).toHaveBeenCalledWith(55555);
    expect(JSON.stringify(handle)).not.toContain('s3cr3t');
    expect('bootstrapSecret' in handle).toBe(false);
  });

  test('rejects local:false without a bootstrapSecret before starting the backend', async () => {
    await expect(
      startWebHost({
        app,
        staticDir: '/tmp/static',
        backend: {
          kind: 'ownBackend',
          resolveBackend: () => '/bin/backend',
          local: false,
        },
      })
    ).rejects.toThrow(/bootstrapSecret/);

    expect(vi.mocked(startBackend)).not.toHaveBeenCalled();
    expect(vi.mocked(startStaticServer)).not.toHaveBeenCalled();
  });

  test.each(['missing-auth-phase', 'not-authenticated', 'unreachable'] as const)(
    'rejects an old or incompatible backend (%s) before static-server starts and stops the backend',
    async (reason) => {
      const stop = vi.fn().mockResolvedValue(undefined);
      vi.mocked(startBackend).mockResolvedValue({ port: 55555, stop });
      vi.mocked(checkBackendAuthCapability).mockResolvedValue(reason);

      await expect(
        startWebHost({
          app,
          staticDir: '/tmp/static',
          backend: {
            kind: 'ownBackend',
            resolveBackend: () => '/bin/backend',
            local: false,
            bootstrapSecret: 's3cr3t',
          },
        })
      ).rejects.toThrow(/AionCore.*Phase 1.*bundled/i);

      expect(stop).toHaveBeenCalledTimes(1);
      expect(vi.mocked(startStaticServer)).not.toHaveBeenCalled();
    }
  );

  test('does not probe auth capabilities for a local backend', async () => {
    await startWebHost({
      app,
      staticDir: '/tmp/static',
      backend: {
        kind: 'ownBackend',
        resolveBackend: () => '/bin/backend',
      },
    });

    expect(vi.mocked(checkBackendAuthCapability)).not.toHaveBeenCalled();
  });
});
