/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * fetch-level coverage for Core CSRF double-submit transport: cookie parsing,
 * credentials, header injection, and 403 CSRF_INVALID error surfacing.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendHttpError, httpPost, httpRequest, resolveCoreCsrfToken } from '@/common/adapter/httpBridge';

const CSRF_COOKIE = 'aionui-csrf-token';

type WindowWithPort = { __backendPort?: number };

describe('Core CSRF double-submit transport', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    delete (window as WindowWithPort).__backendPort;
    document.cookie = `${CSRF_COOKIE}=; Max-Age=0; path=/`;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (window as WindowWithPort).__backendPort;
    document.cookie = `${CSRF_COOKIE}=; Max-Age=0; path=/`;
  });

  it('resolves the token from document.cookie (non-HttpOnly aionui-csrf-token)', () => {
    document.cookie = 'theme=dark; path=/';
    document.cookie = `${CSRF_COOKIE}=csrf-token-123; path=/`;

    expect(resolveCoreCsrfToken()).toBe('csrf-token-123');
  });

  it('returns the raw cookie value without URL-decoding (Core compares raw cookie to header)', () => {
    document.cookie = `${CSRF_COOKIE}=abc%2Fdef; path=/`;
    expect(resolveCoreCsrfToken()).toBe('abc%2Fdef');
  });

  it('returns an empty string when the cookie is absent or value empty', () => {
    document.cookie = 'theme=dark; path=/';
    expect(resolveCoreCsrfToken()).toBe('');

    document.cookie = `${CSRF_COOKIE}=; path=/`;
    expect(resolveCoreCsrfToken()).toBe('');
  });

  it('attaches x-csrf-token and credentials include when the cookie is present', async () => {
    document.cookie = `${CSRF_COOKIE}=csrf-token-123; path=/`;
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'debug').mockImplementation(() => {});

    await httpPost<void, { currentPassword: string; newPassword: string }>('/api/auth/change-password').invoke({
      currentPassword: 'OldPass123',
      newPassword: 'NewPass123',
    });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/change-password');
    expect(init.credentials).toBe('include');
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      'x-csrf-token': 'csrf-token-123',
    });
    expect(init.body).toBe(JSON.stringify({ currentPassword: 'OldPass123', newPassword: 'NewPass123' }));
  });

  it('preserves a caller-provided x-csrf-token instead of overwriting it with the cookie value', async () => {
    document.cookie = `${CSRF_COOKIE}=cookie-token; path=/`;
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'debug').mockImplementation(() => {});

    await httpRequest('POST', '/api/x', { a: 1 }, { headers: { 'X-CSRF-Token': 'caller-token' } });

    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    const headers = (init.headers ?? {}) as Record<string, string>;
    const csrfEntries = Object.entries(headers).filter(([name]) => name.toLowerCase() === 'x-csrf-token');
    expect(csrfEntries).toEqual([['X-CSRF-Token', 'caller-token']]);
  });

  it.each(['GET', 'HEAD', 'OPTIONS'])(
    'does not attach x-csrf-token to safe %s requests even when the cookie exists',
    async (method) => {
      document.cookie = `${CSRF_COOKIE}=csrf-token-123; path=/`;
      const fetchSpy = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ data: { ok: true } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
      vi.stubGlobal('fetch', fetchSpy);
      vi.spyOn(console, 'debug').mockImplementation(() => {});

      await httpRequest(method, '/api/settings/client');

      const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(init.credentials).toBe('include');
      expect(init.headers ?? {}).not.toHaveProperty('x-csrf-token');
    }
  );

  it('uses same-origin credentials (not include) for Electron file:// pages', async () => {
    vi.stubGlobal('window', {
      __backendPort: 13400,
      location: { origin: 'null', href: 'file:///app/index.html' },
    });
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'debug').mockImplementation(() => {});

    await httpRequest('GET', '/api/settings/client');

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:13400/api/settings/client');
    expect(init.credentials).toBe('same-origin');
  });

  it('includes credentials when an Electron window origin matches the backend origin', async () => {
    vi.stubGlobal('window', {
      __backendPort: 13400,
      location: { origin: 'http://127.0.0.1:13400' },
    });
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'debug').mockImplementation(() => {});

    await httpRequest('POST', '/api/x', { a: 1 });

    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(init.credentials).toBe('include');
  });

  it('keeps default same-origin credentials (not include) for cross-origin Electron renderer requests', async () => {
    // Electron renderer: window.__backendPort is set and the page origin differs
    // from http://127.0.0.1:<port> (local AionCore CORS does not allow credentials).
    (window as WindowWithPort).__backendPort = 13400;
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'debug').mockImplementation(() => {});

    await httpRequest('POST', '/api/x', { a: 1 });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:13400/api/x');
    expect(init.credentials).toBe('same-origin');
  });

  it('omits x-csrf-token but still sends credentials include when the cookie is absent', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'debug').mockImplementation(() => {});

    await httpRequest('GET', '/api/settings/client');

    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(init.credentials).toBe('include');
    expect(init.headers ?? {}).not.toHaveProperty('x-csrf-token');
  });

  it('surfaces a 403 CSRF_INVALID response as BackendHttpError with backend message', async () => {
    document.cookie = `${CSRF_COOKIE}=wrong-token; path=/`;
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: false, error: 'CSRF token validation failed', code: 'CSRF_INVALID' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await httpPost('/api/auth/change-password').invoke({ currentPassword: 'Old', newPassword: 'NewPass123' });
      expect.fail('Should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(BackendHttpError);
      const err = error as BackendHttpError;
      expect(err.status).toBe(403);
      expect(err.code).toBe('CSRF_INVALID');
      expect(err.backendMessage).toBe('CSRF token validation failed');
    }
  });
});
