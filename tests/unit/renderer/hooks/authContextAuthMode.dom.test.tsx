/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type ElectronWindow = { electronAPI?: unknown };

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  }) as unknown as Response;

const originalElectronApi = () => (window as ElectronWindow).electronAPI;

function makeHarness(
  useAuth: () => {
    authMode: boolean | null;
    status: string;
    user: { username?: string } | null;
    logout: () => Promise<void>;
    login: (params: { username: string; password: string }) => Promise<unknown>;
  }
) {
  return function Harness() {
    const { authMode, status, user, logout, login } = useAuth();
    return (
      <div>
        <span data-testid='status'>{status}</span>
        <span data-testid='auth-mode'>{String(authMode)}</span>
        <span data-testid='user'>{user?.username ?? 'none'}</span>
        <button type='button' onClick={() => void logout()}>
          logout
        </button>
        <button type='button' onClick={() => void login({ username: 'admin', password: 'pw' })}>
          login
        </button>
      </div>
    );
  };
}

describe('AuthContext authMode', () => {
  const savedElectronApi = originalElectronApi();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.resetModules();
    (window as ElectronWindow).electronAPI = savedElectronApi;
  });

  it('reads auth_mode=true from /api/auth/status alongside the current user', async () => {
    delete (window as ElectronWindow).electronAPI;
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/user') {
        return jsonResponse(200, { success: true, user: { id: 'u1', username: 'admin' } });
      }
      if (url === '/api/auth/status') {
        return jsonResponse(200, { success: true, needs_setup: false, user_count: 1, auth_mode: true });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const { AuthProvider, useAuth } = await import('@/renderer/hooks/context/AuthContext');
    render(<AuthProvider>{React.createElement(makeHarness(useAuth))}</AuthProvider>);

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(screen.getByTestId('auth-mode')).toHaveTextContent('true');
    expect(screen.getByTestId('user')).toHaveTextContent('admin');
  });

  it.each([
    ['auth_mode false', () => jsonResponse(200, { success: true, auth_mode: false })],
    ['missing auth_mode', () => jsonResponse(200, { success: true, needs_setup: false, user_count: 1 })],
    ['string "true"', () => jsonResponse(200, { success: true, auth_mode: 'true' })],
    ['numeric 1', () => jsonResponse(200, { success: true, auth_mode: 1 })],
    ['500 response', () => jsonResponse(500, { success: false })],
    [
      'invalid JSON',
      () =>
        ({
          ok: true,
          status: 200,
          json: async () => {
            throw new Error('bad json');
          },
        }) as unknown as Response,
    ],
    ['network reject', () => Promise.reject(new Error('network down'))],
  ])('fails closed to authMode=false on %s', async (_name, statusResponse) => {
    delete (window as ElectronWindow).electronAPI;
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/user') {
        return jsonResponse(200, { success: true, user: { id: 'u1', username: 'admin' } });
      }
      if (url === '/api/auth/status') {
        return statusResponse();
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const { AuthProvider, useAuth } = await import('@/renderer/hooks/context/AuthContext');
    render(<AuthProvider>{React.createElement(makeHarness(useAuth))}</AuthProvider>);

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(screen.getByTestId('auth-mode')).toHaveTextContent('false');
  });

  it('is false on desktop runtime without requesting /api/auth/status', async () => {
    (window as ElectronWindow).electronAPI = savedElectronApi ?? {};
    const fetchMock = vi.fn(async () => {
      throw new Error('desktop runtime should not call fetch');
    });
    vi.stubGlobal('fetch', fetchMock);

    const { AuthProvider, useAuth } = await import('@/renderer/hooks/context/AuthContext');
    render(<AuthProvider>{React.createElement(makeHarness(useAuth))}</AuthProvider>);

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(screen.getByTestId('auth-mode')).toHaveTextContent('false');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps authMode after logout', async () => {
    delete (window as ElectronWindow).electronAPI;
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/user') {
        return jsonResponse(200, { success: true, user: { id: 'u1', username: 'admin' } });
      }
      if (url === '/api/auth/status') {
        return jsonResponse(200, { success: true, auth_mode: true });
      }
      if (url === '/logout') {
        return jsonResponse(200, { success: true });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const { AuthProvider, useAuth } = await import('@/renderer/hooks/context/AuthContext');
    render(<AuthProvider>{React.createElement(makeHarness(useAuth))}</AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('auth-mode')).toHaveTextContent('true'));

    fireEvent.click(screen.getByRole('button', { name: 'logout' }));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
    expect(screen.getByTestId('auth-mode')).toHaveTextContent('true');
  });

  it('keeps authMode=true through a password login', async () => {
    delete (window as ElectronWindow).electronAPI;
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/user') {
        return jsonResponse(401, { success: false });
      }
      if (url === '/api/auth/status') {
        return jsonResponse(200, { success: true, auth_mode: true });
      }
      if (url === '/login') {
        return jsonResponse(200, { success: true, user: { id: 'u1', username: 'admin' } });
      }
      if (url === '/api/auth/refresh') {
        return jsonResponse(401, { success: false });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const { AuthProvider, useAuth } = await import('@/renderer/hooks/context/AuthContext');
    render(<AuthProvider>{React.createElement(makeHarness(useAuth))}</AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
    expect(screen.getByTestId('auth-mode')).toHaveTextContent('true');

    fireEvent.click(screen.getByRole('button', { name: 'login' }));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(screen.getByTestId('auth-mode')).toHaveTextContent('true');
  });
});
