/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Determine whether the standalone WebUI currently listening on a port runs a
 * local (unauthenticated) backend or an authenticated one. The offline
 * resetpass fast path only works against local backends: an authenticated
 * backend gates POST /api/webui/reset-password on a per-launch bootstrap secret
 * that a separate CLI process cannot know.
 */

export type RunningWebUIMode = 'none' | 'local' | 'auth';

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function detectRunningWebUIMode(
  port: number,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 1500
): Promise<RunningWebUIMode> {
  let status: Response;
  try {
    status = await fetchWithTimeout(
      fetchImpl,
      `http://127.0.0.1:${port}/api/auth/status`,
      { method: 'GET' },
      timeoutMs
    );
  } catch {
    return 'none';
  }
  if (!status.ok) {
    await status.body?.cancel().catch(() => {});
    return 'none';
  }
  await status.body?.cancel().catch(() => {});

  try {
    // Local mode injects the default user and answers 200 without credentials;
    // an authenticated backend rejects a credential-less request with 401.
    const user = await fetchWithTimeout(
      fetchImpl,
      `http://127.0.0.1:${port}/api/auth/user`,
      { method: 'GET', credentials: 'omit' },
      timeoutMs
    );
    await user.body?.cancel().catch(() => {});
    if (user.status === 401) return 'auth';
    return user.ok ? 'local' : 'auth';
  } catch {
    // The WebUI is up but its mode is unknown; never use the secretless fast path.
    return 'auth';
  }
}
