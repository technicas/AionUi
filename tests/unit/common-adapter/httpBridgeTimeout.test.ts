/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * #3418: client-side request timeouts. A wedged backend must reject with a
 * recognisable error instead of leaving the UI spinning forever.
 *
 * @vitest-environment node
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpTimeoutError, httpPost, httpRequest, isHttpTimeoutError } from '@/common/adapter/httpBridge';
import { team } from '@/common/adapter/ipcBridge';

/** A fetch that never settles unless the request signal is aborted. */
const hangingFetch = () =>
  vi.fn(
    (_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      })
  );

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'debug').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('httpRequest timeoutMs', () => {
  it('rejects with HttpTimeoutError after the budget elapses and passes a signal', async () => {
    const fetchSpy = hangingFetch();
    vi.stubGlobal('fetch', fetchSpy);

    const request = httpRequest('GET', '/api/slow', undefined, { timeoutMs: 50 });
    const assertion = expect(request).rejects.toBeInstanceOf(HttpTimeoutError);
    await vi.advanceTimersByTimeAsync(60);
    await assertion;

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('does not pass a signal or start a timer when timeoutMs is unset', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchSpy);

    const result = await httpRequest<{ ok: boolean }>('GET', '/api/fast');

    expect(result).toEqual({ ok: true });
    expect(fetchSpy.mock.calls[0][1]?.signal).toBeUndefined();
  });

  it('exposes an isHttpTimeoutError guard that works by name/code as well', () => {
    const error = new HttpTimeoutError('/api/slow', 50);
    expect(isHttpTimeoutError(error)).toBe(true);
    expect(isHttpTimeoutError({ name: 'HttpTimeoutError', code: 'HTTP_TIMEOUT' })).toBe(true);
    expect(isHttpTimeoutError(new Error('other'))).toBe(false);
    expect(isHttpTimeoutError(null)).toBe(false);
  });

  it('does not convert a normal backend failure into a timeout', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: false, error: 'boom', code: 'INTERNAL' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(httpPost('/api/x').invoke()).rejects.not.toBeInstanceOf(HttpTimeoutError);
  });
});

describe('team send timeout', () => {
  it('bounds team.sendMessage with a 60s client timeout', async () => {
    const fetchSpy = hangingFetch();
    vi.stubGlobal('fetch', fetchSpy);

    const request = team.sendMessage.invoke({ team_id: 'team-1', input: 'hello' } as never);
    const assertion = expect(request).rejects.toSatisfy(isHttpTimeoutError);

    await vi.advanceTimersByTimeAsync(59_000);
    // Still waiting just below the budget.
    expect(fetchSpy.mock.calls[0][1]?.signal?.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1_500);
    await assertion;
  });
});
