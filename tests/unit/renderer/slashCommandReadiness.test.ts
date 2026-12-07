/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { BackendHttpError } from '@/common/adapter/httpBridge';
import { isAgentNotReadyError } from '@/renderer/pages/conversation/platforms/acp/slashCommandReadiness';

const errorWith = (status: number, body: unknown) =>
  new BackendHttpError({ method: 'GET', path: '/slash-commands', status, body });

describe('isAgentNotReadyError', () => {
  it('recognizes the retryable AGENT_NOT_READY code', () => {
    expect(isAgentNotReadyError(errorWith(404, { code: 'AGENT_NOT_READY', error: 'no agent' }))).toBe(true);
  });

  it('recognizes a 404 marked retryable even with a different code', () => {
    expect(
      isAgentNotReadyError(errorWith(404, { code: 'SOMETHING_ELSE', details: { retryable: true } }))
    ).toBe(true);
    expect(isAgentNotReadyError(errorWith(404, { code: 'SOMETHING_ELSE', details: { retryable: false } }))).toBe(
      false
    );
  });

  it('does not treat other failures or non-HTTP errors as retryable', () => {
    expect(isAgentNotReadyError(errorWith(500, { code: 'INTERNAL' }))).toBe(false);
    expect(isAgentNotReadyError(new Error('network'))).toBe(false);
    expect(isAgentNotReadyError(undefined)).toBe(false);
  });
});
