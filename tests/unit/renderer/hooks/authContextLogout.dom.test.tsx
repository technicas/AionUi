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
    delete (window as ElectronWindow).__backendPort;
    document.cookie = 'aionui-csrf-token=; Max-Age=0; path=/';
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.resetModules();
    delete (window as ElectronWindow).__backendPort;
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

  it('refreshes once and retries logout with the rotated CSRF token after a 401', async () => {
    delete (window as ElectronWindow).electronAPI;
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    document.cookie = 'aionui-csrf-token=initial-token; path=/';
    const logoutTokens: string[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/auth/user') {
        return jsonResponse(200, { success: true, user: { id: 'u1', username: 'admin' } });
      }
      if (url === '/api/auth/status') {
        return jsonResponse(200, { success: true, auth_mode: true });
      }
      if (url === '/api/auth/refresh') {
        document.cookie = 'aionui-csrf-token=rotated-token; path=/';
        return jsonResponse(200, { success: true });
      }
      if (url === '/logout') {
        const headers = (init?.headers ?? {}) as Record<string, string>;
        logoutTokens.push(headers['x-csrf-token'] ?? '');
        if (logoutTokens.length === 1) {
          return jsonResponse(401, { success: false, error: 'Authentication required', code: 'UNAUTHORIZED' });
        }
        return jsonResponse(200, { success: true });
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
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      '/api/auth/user',
      '/api/auth/status',
      '/logout',
      '/api/auth/refresh',
      '/logout',
    ]);
    expect(logoutTokens).toEqual(['initial-token', 'rotated-token']);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('does not retry logout when refresh fails on 401 and logs that the server session may persist', async () => {
    delete (window as ElectronWindow).electronAPI;
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    document.cookie = 'aionui-csrf-token=initial-token; path=/';
    let logoutCalls = 0;
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/user') {
        return jsonResponse(200, { success: true, user: { id: 'u1', username: 'admin' } });
      }
      if (url === '/api/auth/status') {
        return jsonResponse(200, { success: true, auth_mode: true });
      }
      if (url === '/logout') {
        logoutCalls += 1;
        return jsonResponse(401, { success: false, error: 'Authentication required', code: 'UNAUTHORIZED' });
      }
      if (url === '/api/auth/refresh') {
        return jsonResponse(401, { success: false, error: 'Invalid refresh token', code: 'UNAUTHORIZED' });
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
    expect(logoutCalls).toBe(1);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      '/api/auth/user',
      '/api/auth/status',
      '/logout',
      '/api/auth/refresh',
    ]);
    const output = consoleError.mock.calls.map((args) => args.map(String).join(' ')).join('\n');
    expect(output).toContain('401');
    expect(output).toMatch(/server session may still be active/i);
  });

  it('logs the terminal status when the post-refresh logout retry still fails', async () => {
    delete (window as ElectronWindow).electronAPI;
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    document.cookie = 'aionui-csrf-token=initial-token; path=/';
    let logoutCalls = 0;
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/user') {
        return jsonResponse(200, { success: true, user: { id: 'u1', username: 'admin' } });
      }
      if (url === '/api/auth/refresh') {
        document.cookie = 'aionui-csrf-token=rotated-token; path=/';
        return jsonResponse(200, { success: true });
      }
      if (url === '/logout') {
        logoutCalls += 1;
        if (logoutCalls === 1) {
          return jsonResponse(401, { success: false, error: 'Authentication required', code: 'UNAUTHORIZED' });
        }
        return jsonResponse(403, { success: false, error: 'CSRF token validation failed', code: 'CSRF_INVALID' });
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
    expect(logoutCalls).toBe(2);
    const output = consoleError.mock.calls.map((args) => args.map(String).join(' ')).join('\n');
    expect(output).toContain('403');
    expect(output).toMatch(/server session may still be active/i);
  });

  it('coalesces concurrent logout calls into a single request', async () => {
    delete (window as ElectronWindow).electronAPI;
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    document.cookie = 'aionui-csrf-token=logout-csrf-789; path=/';
    let logoutCalls = 0;
    let resolveLogout!: (response: Response) => void;
    const pendingLogout = new Promise<Response>((resolve) => {
      resolveLogout = resolve;
    });
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/user') {
        return jsonResponse(200, { success: true, user: { id: 'u1', username: 'admin' } });
      }
      if (url === '/logout') {
        logoutCalls += 1;
        return pendingLogout;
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

    const button = screen.getByRole('button', { name: 'logout' });
    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(() => expect(logoutCalls).toBe(1));
    resolveLogout(jsonResponse(200, { success: true }));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(logoutCalls).toBe(1);
    expect(consoleError).not.toHaveBeenCalled();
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
