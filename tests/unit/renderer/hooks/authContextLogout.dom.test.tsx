/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Browser-mode logout must echo the Core CSRF double-submit token in
 * `x-csrf-token` (AionCore csrf_middleware does not exempt POST /logout);
 * desktop/local mode must stay a no-network local state reset.
 */

import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type ElectronWindow = { electronAPI?: unknown; __backendPort?: number };

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  }) as unknown as Response;

const originalElectronApi = () => (window as ElectronWindow).electronAPI;

function makeHarness(
  useAuth: () => { logout: () => Promise<void>; status: string; user: { username?: string } | null }
) {
  return function Harness() {
    const { logout, status, user } = useAuth();
    return (
      <div>
        <span data-testid='status'>{status}</span>
        <span data-testid='user'>{user?.username ?? 'none'}</span>
        <button type='button' onClick={() => void logout()}>
          logout
        </button>
      </div>
    );
  };
}

describe('AuthContext logout CSRF', () => {
  const savedElectronApi = originalElectronApi();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
    document.cookie = 'aionui-csrf-token=; Max-Age=0; path=/';
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.resetModules();
    (window as ElectronWindow).electronAPI = savedElectronApi;
    document.cookie = 'aionui-csrf-token=; Max-Age=0; path=/';
  });

  it('sends x-csrf-token and credentials include on browser logout when the CSRF cookie exists', async () => {
    delete (window as ElectronWindow).electronAPI;
    document.cookie = 'aionui-csrf-token=logout-csrf-789; path=/';
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/user') {
        return jsonResponse(200, { success: true, user: { id: 'u1', username: 'admin' } });
      }
      if (url === '/logout') return jsonResponse(200, { success: true });
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const { AuthProvider, useAuth } = await import('@/renderer/hooks/context/AuthContext');
    const Harness = makeHarness(useAuth);
    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));

    fireEvent.click(screen.getByRole('button', { name: 'logout' }));

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
    const logoutCall = fetchMock.mock.calls.find(([url]) => url === '/logout');
    expect(logoutCall).toBeDefined();
    const init = logoutCall?.[1] as RequestInit;
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      'x-csrf-token': 'logout-csrf-789',
    });
    expect(init.body).toBe('{}');
  });

  it('omits x-csrf-token when the cookie is missing and logs a 403 without throwing', async () => {
    delete (window as ElectronWindow).electronAPI;
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/user') {
        return jsonResponse(200, { success: true, user: { id: 'u1', username: 'admin' } });
      }
      if (url === '/logout') {
        return jsonResponse(403, {
          success: false,
          error: 'CSRF token validation failed',
          code: 'CSRF_INVALID',
        });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const { AuthProvider, useAuth } = await import('@/renderer/hooks/context/AuthContext');
    const Harness = makeHarness(useAuth);
    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));

    fireEvent.click(screen.getByRole('button', { name: 'logout' }));

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
    const logoutCall = fetchMock.mock.calls.find(([url]) => url === '/logout');
    const init = logoutCall?.[1] as RequestInit;
    expect(init.credentials).toBe('include');
    expect(init.headers ?? {}).not.toHaveProperty('x-csrf-token');
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('403'));
    expect(screen.getByTestId('user')).toHaveTextContent('none');
  });

  it('keeps desktop/local logout local-only without fetch', async () => {
    (window as ElectronWindow).electronAPI = savedElectronApi ?? {};
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { AuthProvider, useAuth } = await import('@/renderer/hooks/context/AuthContext');
    const Harness = makeHarness(useAuth);
    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));

    fireEvent.click(screen.getByRole('button', { name: 'logout' }));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('user')).toHaveTextContent('none');
  });
});
