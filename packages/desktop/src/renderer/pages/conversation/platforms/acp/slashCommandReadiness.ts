/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { BackendHttpError } from '@/common/adapter/httpBridge';

/** Retry cadence while the agent has not registered its command catalogue yet. */
export const SLASH_COMMANDS_RETRY_MS = 2000;

/**
 * True when the slash-command catalogue is not available *yet* but the backend
 * says it is worth asking again (no live agent / session still starting).
 *
 * AionCore returns 404 with `code: AGENT_NOT_READY` and `details.retryable:
 * true` in that case. Treating it as a final error leaves the `/` menu empty
 * with no feedback; the caller keeps the loading state and retries instead.
 */
export const isAgentNotReadyError = (error: unknown): boolean => {
  if (!(error instanceof BackendHttpError)) return false;
  if (error.code === 'AGENT_NOT_READY') return true;
  const details = error.details as { retryable?: unknown } | null | undefined;
  return error.status === 404 && details?.retryable === true;
};
