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

describe('Core CSRF double-submit transport', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    document.cookie = `${CSRF_COOKIE}=; Max-Age=0; path=/`;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.cookie = `${CSRF_COOKIE}=; Max-Age=0; path=/`;
  });

  it('resolves the token from document.cookie (non-HttpOnly aionui-csrf-token)', () => {
    document.cookie = 'theme=dark; path=/';
    document.cookie = `${CSRF_COOKIE}=csrf-token-123; path=/`;

    expect(resolveCoreCsrfToken()).toBe('csrf-token-123');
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
