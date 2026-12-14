/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../src/backend-launcher.js', () => ({ startBackend: vi.fn() }));
vi.mock('../src/static-server.js', () => ({ startStaticServer: vi.fn() }));

import { startBackend } from '../src/backend-launcher.js';
import { startStaticServer } from '../src/static-server.js';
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
    vi.mocked(startStaticServer).mockResolvedValue({
      port: 33000,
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
});
