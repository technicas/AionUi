/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

type HttpCall = {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  body?: unknown;
};

const httpBridgeMocks = vi.hoisted(() => {
  const calls: HttpCall[] = [];
  const provider =
    (method: HttpCall['method']) =>
    <Data, Params = undefined>(path: string | ((params: Params) => string), mapBody?: (params: Params) => unknown) => ({
      provider: vi.fn(),
      invoke: vi.fn(async (params?: Params) => {
        const resolvedPath = typeof path === 'function' ? path(params as Params) : path;
        calls.push({
          method,
          path: resolvedPath,
          body: mapBody && params !== undefined ? mapBody(params as Params) : undefined,
        });
        return undefined as Data;
      }),
    });
  const emitter = () => ({ on: vi.fn(() => vi.fn()), emit: vi.fn() });

  return {
    calls,
    httpGet: provider('GET'),
    httpPost: provider('POST'),
    httpPut: provider('PUT'),
    httpPatch: provider('PATCH'),
    httpDelete: provider('DELETE'),
    httpRequest: vi.fn(),
    stubProvider: vi.fn((name: string, defaultValue: unknown) => ({
      provider: vi.fn(),
      invoke: vi.fn(async () => defaultValue),
    })),
    withResponseMap: vi.fn(
      (
        inner: { provider: unknown; invoke: (params?: unknown) => Promise<unknown> },
        map: (raw: unknown) => unknown
      ) => ({
        provider: inner.provider,
        invoke: vi.fn(async (params?: unknown) => map(await inner.invoke(params))),
      })
    ),
    wsEmitter: vi.fn(emitter),
    wsMappedEmitter: vi.fn(emitter),
    stubEmitter: vi.fn(emitter),
  };
});

vi.mock('@/common/adapter/httpBridge', () => httpBridgeMocks);

vi.mock('@/common/platform/bridge', () => ({
  bridge: {
    buildProvider: vi.fn(() => ({
      provider: vi.fn(),
      invoke: vi.fn(),
    })),
    buildEmitter: vi.fn(() => ({
      on: vi.fn(() => vi.fn()),
      emit: vi.fn(),
    })),
  },
}));

describe('ipcBridge webui adapter', () => {
  beforeEach(() => {
    httpBridgeMocks.calls.length = 0;
  });

  it('changePassword posts the new password to the local-only endpoint', async () => {
    const { webui } = await import('@/common/adapter/ipcBridge');

    await webui.changePassword.invoke({ newPassword: 'NewPass123' });

    expect(httpBridgeMocks.calls).toContainEqual({
      method: 'POST',
      path: '/api/webui/change-password',
      body: { new_password: 'NewPass123' },
    });
  });

  it('changePasswordAuth posts current and new passwords to the authenticated endpoint', async () => {
    const { webui } = await import('@/common/adapter/ipcBridge');

    await webui.changePasswordAuth.invoke({ currentPassword: 'OldPass123', newPassword: 'NewPass123' });

    expect(httpBridgeMocks.calls).toContainEqual({
      method: 'POST',
      path: '/api/auth/change-password',
      body: { current_password: 'OldPass123', new_password: 'NewPass123' },
    });
  });

  it('changeUsernameAuth posts snake_case credentials to the authenticated endpoint', async () => {
    const { webui } = await import('@/common/adapter/ipcBridge');

    await webui.changeUsernameAuth.invoke({ currentPassword: 'OldPass123', newUsername: 'admin2' });

    expect(httpBridgeMocks.calls).toContainEqual({
      method: 'POST',
      path: '/api/auth/change-username',
      body: { current_password: 'OldPass123', new_username: 'admin2' },
    });
  });

  it('generateQRTokenAuth posts the current password to the authenticated endpoint', async () => {
    const { webui } = await import('@/common/adapter/ipcBridge');

    await webui.generateQRTokenAuth.invoke({ currentPassword: 'OldPass123' });

    expect(httpBridgeMocks.calls).toContainEqual({
      method: 'POST',
      path: '/api/auth/generate-qr-token',
      body: { current_password: 'OldPass123' },
    });
  });
});
