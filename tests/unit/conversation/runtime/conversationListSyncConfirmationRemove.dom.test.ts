/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Sidebar waiting-confirmation indicator: `permission` frames mark waiting by
 * `call_id` while `confirmation.remove` carries the confirmation `id` (plus an
 * optional `call_id`). Removing must unmark both so the icon clears as soon as
 * the confirmation resolves, while legacy `id`-only payloads keep working.
 */

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const handlers = vi.hoisted(() => ({
  remove: undefined as ((event: { conversation_id: string; id: string; call_id?: string }) => void) | undefined,
  stream: undefined as ((message: Record<string, unknown>) => void) | undefined,
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    database: {
      getUserConversations: { invoke: vi.fn(() => new Promise(() => {})) },
    },
    conversation: {
      listChanged: { on: () => () => {} },
      responseStream: {
        on: (handler: (message: Record<string, unknown>) => void) => {
          handlers.stream = handler;
          return () => {};
        },
      },
      turnCompleted: { on: () => () => {} },
      confirmation: {
        remove: {
          on: (handler: (event: { conversation_id: string; id: string; call_id?: string }) => void) => {
            handlers.remove = handler;
            return () => {};
          },
        },
      },
    },
    application: {
      writeRendererLog: { invoke: vi.fn().mockResolvedValue(undefined) },
    },
  },
}));

vi.mock('@/renderer/utils/emitter', () => ({ addEventListener: () => () => {} }));

import { useConversationListSync } from '@/renderer/pages/conversation/GroupedHistory/hooks/useConversationListSync';

describe('useConversationListSync confirmation.remove call_id unmark', () => {
  it('clears a permission-derived waiting marker via the remove call_id', () => {
    const { result } = renderHook(() => useConversationListSync());
    expect(result.current.isConversationWaitingConfirmation('conv-remove-a')).toBe(false);

    act(() => {
      handlers.stream?.({
        conversation_id: 'conv-remove-a',
        type: 'permission',
        msg_id: 'm1',
        turn_id: 'turn-1',
        data: { id: 'conf-1', call_id: 'call-1', title: 'Allow' },
      });
    });
    expect(result.current.isConversationWaitingConfirmation('conv-remove-a')).toBe(true);

    act(() => {
      handlers.remove?.({ conversation_id: 'conv-remove-a', id: 'conf-1', call_id: 'call-1' });
    });
    expect(result.current.isConversationWaitingConfirmation('conv-remove-a')).toBe(false);
  });

  it('still clears an id-marked waiting frame from a legacy id-only remove payload', () => {
    const { result } = renderHook(() => useConversationListSync());

    act(() => {
      handlers.stream?.({
        conversation_id: 'conv-remove-b',
        type: 'ask',
        msg_id: 'm2',
        turn_id: 'turn-2',
        data: { request_id: 'req-2', questions: [] },
      });
    });
    expect(result.current.isConversationWaitingConfirmation('conv-remove-b')).toBe(true);

    act(() => {
      handlers.remove?.({ conversation_id: 'conv-remove-b', id: 'req-2' });
    });
    expect(result.current.isConversationWaitingConfirmation('conv-remove-b')).toBe(false);
  });
});
