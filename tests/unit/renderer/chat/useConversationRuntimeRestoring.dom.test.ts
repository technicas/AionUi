/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Payload = { conversation_id: string; phase: 'restoring' | 'ready'; elapsed_ms?: number };
const handlers = vi.hoisted(() => ({
  restoring: [] as Array<(p: Payload) => void>,
  ready: [] as Array<(p: Payload) => void>,
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    conversation: {
      runtimeRestoring: { on: (h: (p: Payload) => void) => (handlers.restoring.push(h), () => {}) },
      runtimeReady: { on: (h: (p: Payload) => void) => (handlers.ready.push(h), () => {}) },
    },
  },
}));

import {
  RUNTIME_RESTORING_TIMEOUT_MS,
  useConversationRuntimeRestoring,
} from '@/renderer/hooks/chat/useConversationRuntimeRestoring';

const emitRestoring = (conversation_id: string) =>
  act(() => handlers.restoring.forEach((h) => h({ conversation_id, phase: 'restoring' })));
const emitReady = (conversation_id: string) =>
  act(() => handlers.ready.forEach((h) => h({ conversation_id, phase: 'ready' })));

beforeEach(() => {
  handlers.restoring.length = 0;
  handlers.ready.length = 0;
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useConversationRuntimeRestoring', () => {
  it('shows for the current conversation and hides on ready', () => {
    const { result } = renderHook(() => useConversationRuntimeRestoring('conv-1'));

    expect(result.current).toBe(false);
    emitRestoring('conv-1');
    expect(result.current).toBe(true);
    emitReady('conv-1');
    expect(result.current).toBe(false);
  });

  it('ignores events for other conversations', () => {
    const { result } = renderHook(() => useConversationRuntimeRestoring('conv-1'));

    emitRestoring('conv-2');
    expect(result.current).toBe(false);
    emitReady('conv-2');
    expect(result.current).toBe(false);
  });

  it('self-clears when ready never arrives', () => {
    const { result } = renderHook(() => useConversationRuntimeRestoring('conv-1'));

    emitRestoring('conv-1');
    expect(result.current).toBe(true);
    act(() => {
      vi.advanceTimersByTime(RUNTIME_RESTORING_TIMEOUT_MS + 1);
    });
    expect(result.current).toBe(false);
  });

  it('resets when switching conversations', () => {
    const { result, rerender } = renderHook(({ id }: { id: string }) => useConversationRuntimeRestoring(id), {
      initialProps: { id: 'conv-1' },
    });

    emitRestoring('conv-1');
    expect(result.current).toBe(true);
    rerender({ id: 'conv-2' });
    expect(result.current).toBe(false);
  });
});
