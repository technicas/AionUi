/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it, vi } from 'vitest';
import { detectRunningWebUIMode } from '../../../packages/web-cli/src/resetPasswordTarget.js';

const jsonResponse = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('detectRunningWebUIMode', () => {
  it('returns none when no WebUI is listening or auth status fails', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(detectRunningWebUIMode(25809, fetchMock as unknown as typeof fetch)).resolves.toBe('none');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const failing = vi.fn().mockResolvedValue(new Response('bad gateway', { status: 502 }));
    await expect(detectRunningWebUIMode(25809, failing as unknown as typeof fetch)).resolves.toBe('none');
  });

  it('returns local when the running backend accepts /api/auth/user without credentials', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(200, { needs_setup: false }))
      .mockResolvedValueOnce(jsonResponse(200, { success: true, user: { id: 'local_default', username: 'local' } }));

    await expect(detectRunningWebUIMode(25809, fetchMock as unknown as typeof fetch)).resolves.toBe('local');
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'http://127.0.0.1:25809/api/auth/user',
      expect.objectContaining({ credentials: 'omit' })
    );
  });

  it('returns auth when the running backend rejects /api/auth/user with 401', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(200, { needs_setup: false }))
      .mockResolvedValueOnce(jsonResponse(401, { success: false, code: 'UNAUTHORIZED' }));

    await expect(detectRunningWebUIMode(25809, fetchMock as unknown as typeof fetch)).resolves.toBe('auth');
  });

  it('fails closed to auth when the mode probe is inconclusive', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(200, { needs_setup: false }))
      .mockResolvedValueOnce(jsonResponse(500, { error: 'boom' }));

    await expect(detectRunningWebUIMode(25809, fetchMock as unknown as typeof fetch)).resolves.toBe('auth');
  });
});
