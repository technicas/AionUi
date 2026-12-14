/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpRequest } from '@/common/adapter/httpBridge';

type WindowWithPort = { __backendPort?: number };

/** Minimal `Response`-like stub covering the fields `httpRequest` reads. */
function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => (name.toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

function errorResponse(status: number, body: unknown) {
  return {
    ok: false,
    status,
    headers: { get: () => null },
    text: async () => JSON.stringify(body),
  };
}

describe('httpRequest 401 → refresh → replay (WebUI #4124 fix)', () => {
  beforeEach(() => {
    // Browser mode so getBaseUrl() === '' and refresh is active.
    delete (window as WindowWithPort).__backendPort;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete (window as WindowWithPort).__backendPort;
  });

  it('refreshes once and replays the original request on 401, returning unwrapped data', async () => {
    let dataCalls = 0;
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/refresh') return { ok: true };
      dataCalls += 1;
      if (dataCalls === 1) return errorResponse(401, { code: 'UNAUTHORIZED', error: 'expired' });
      return jsonResponse(200, { data: { value: 42 } });
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(httpRequest('GET', '/api/data')).resolves.toEqual({ value: 42 });

    // original 401 + refresh + replay = 3 calls
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/data', '/api/auth/refresh', '/api/data']);
  });

  it('throws the original 401 when the refresh also fails (no infinite retry)', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/auth/refresh') return { ok: false, status: 401 };
      return errorResponse(401, { code: 'UNAUTHORIZED', error: 'expired' });
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(httpRequest('GET', '/api/data')).rejects.toMatchObject({
      name: 'BackendHttpError',
      status: 401,
      code: 'UNAUTHORIZED',
    });

    // original 401 + one refresh attempt, then give up (no replay)
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not refresh when the first response succeeds', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { data: { ok: true } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(httpRequest('GET', '/api/data')).resolves.toEqual({ ok: true });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalledWith('/api/auth/refresh', expect.anything());
  });

  it('does not recurse when the refresh endpoint itself returns 401', async () => {
    const fetchMock = vi.fn(async () => errorResponse(401, { code: 'UNAUTHORIZED', error: 'expired' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(httpRequest('POST', '/api/auth/refresh')).rejects.toMatchObject({
      name: 'BackendHttpError',
      status: 401,
    });

    // Called exactly once — the auth endpoint is exempt from refresh-replay.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('re-reads the CSRF cookie before replaying after a refresh (rotated token)', async () => {
    document.cookie = 'aionui-csrf-token=old-token; path=/';
    const seenTokens: string[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/auth/refresh') {
        document.cookie = 'aionui-csrf-token=new-token; path=/';
        return { ok: true };
      }
      const headers = (init?.headers ?? {}) as Record<string, string>;
      seenTokens.push(headers['x-csrf-token'] ?? '');
      if (seenTokens.length === 1) return errorResponse(401, { code: 'UNAUTHORIZED', error: 'expired' });
      return jsonResponse(200, { data: { ok: true } });
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      await expect(httpRequest('POST', '/api/data', { a: 1 })).resolves.toEqual({ ok: true });

      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/data', '/api/auth/refresh', '/api/data']);
      expect(seenTokens).toEqual(['old-token', 'new-token']);
    } finally {
      document.cookie = 'aionui-csrf-token=; Max-Age=0; path=/';
    }
  });

  it('removes the auto CSRF header before replay when the cookie disappeared during refresh', async () => {
    document.cookie = 'aionui-csrf-token=old-token; path=/';
    const seenHeaders: Array<Record<string, string>> = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/auth/refresh') {
        document.cookie = 'aionui-csrf-token=; Max-Age=0; path=/';
        return { ok: true };
      }
      seenHeaders.push({ ...((init?.headers ?? {}) as Record<string, string>) });
      if (seenHeaders.length === 1) return errorResponse(401, { code: 'UNAUTHORIZED', error: 'expired' });
      return jsonResponse(200, { data: { ok: true } });
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      await expect(httpRequest('POST', '/api/data', { a: 1 })).resolves.toEqual({ ok: true });

      expect(seenHeaders).toHaveLength(2);
      expect(seenHeaders[0]['x-csrf-token']).toBe('old-token');
      expect(seenHeaders[1]).not.toHaveProperty('x-csrf-token');
    } finally {
      document.cookie = 'aionui-csrf-token=; Max-Age=0; path=/';
    }
  });

  it('preserves a caller-provided CSRF header across a refresh replay', async () => {
    document.cookie = 'aionui-csrf-token=cookie-token; path=/';
    const seenTokens: string[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/auth/refresh') return { ok: true };
      const headers = (init?.headers ?? {}) as Record<string, string>;
      seenTokens.push(headers['X-CSRF'] ?? headers['X-CSRF-Token'] ?? headers['x-csrf-token'] ?? '');
      if (seenTokens.length === 1) return errorResponse(401, { code: 'UNAUTHORIZED', error: 'expired' });
      return jsonResponse(200, { data: { ok: true } });
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      await expect(
        httpRequest('POST', '/api/data', { a: 1 }, { headers: { 'X-CSRF-Token': 'caller-token' } })
      ).resolves.toEqual({ ok: true });

      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(seenTokens).toEqual(['caller-token', 'caller-token']);
    } finally {
      document.cookie = 'aionui-csrf-token=; Max-Age=0; path=/';
    }
  });

  it('does not refresh or replay a 401 from /api/auth/change-password (wrong current password)', async () => {
    const fetchMock = vi.fn(async () =>
      errorResponse(401, { success: false, error: 'Current password is incorrect', code: 'UNAUTHORIZED' })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      httpRequest('POST', '/api/auth/change-password', {
        current_password: 'WrongPass1',
        new_password: 'NewPass123',
      })
    ).rejects.toMatchObject({
      name: 'BackendHttpError',
      status: 401,
      code: 'UNAUTHORIZED',
      backendMessage: 'Current password is incorrect',
    });

    // Wrong current password is a credential decision, not expired-session:
    // exactly one request, no POST /api/auth/refresh and no replay.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/auth/change-password']);
  });
});
