/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAionrsMessage } from '@/renderer/pages/conversation/platforms/aionrs/useAionrsMessage';
import { getConversationOrNull } from '@/renderer/pages/conversation/utils/conversationCache';
import { resetConversationTurnClockForTests } from '@/renderer/pages/conversation/utils/conversationTurnClock';
import type { IResponseMessage } from '@/common/adapter/ipcBridge';

type TurnCompletedHandler = (event: {
  session_id: string;
  turn_id?: string;
  runtime?: { is_processing?: boolean };
}) => void;

const {
  addOrUpdateMessageMock,
  conversationUpdateInvokeMock,
  responseStreamOnMock,
  responseStreamHandlerRef,
  turnCompletedOnMock,
  turnCompletedHandlerRef,
} = vi.hoisted(() => ({
  addOrUpdateMessageMock: vi.fn(),
  conversationUpdateInvokeMock: vi.fn(),
  responseStreamOnMock: vi.fn(),
  responseStreamHandlerRef: {
    current: undefined as ((message: IResponseMessage) => void) | undefined,
  },
  turnCompletedOnMock: vi.fn(),
  turnCompletedHandlerRef: {
    current: undefined as
      | ((event: { session_id: string; turn_id?: string; runtime?: { is_processing?: boolean } }) => void)
      | undefined,
  },
}));

vi.mock('@/renderer/pages/conversation/Messages/hooks', () => ({
  useAddOrUpdateMessage: () => addOrUpdateMessageMock,
  useMergeLiveMessage: () => addOrUpdateMessageMock,
}));

vi.mock('@/renderer/pages/conversation/utils/conversationCache', () => ({
  getConversationOrNull: vi.fn(),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    conversation: {
      responseStream: {
        on: responseStreamOnMock.mockImplementation((handler: (message: IResponseMessage) => void) => {
          responseStreamHandlerRef.current = handler;
          return vi.fn();
        }),
      },
      turnCompleted: {
        on: turnCompletedOnMock.mockImplementation((handler: TurnCompletedHandler) => {
          turnCompletedHandlerRef.current = handler;
          return vi.fn();
        }),
      },
      update: {
        invoke: conversationUpdateInvokeMock,
      },
    },
  },
}));

describe('useAionrsMessage turn clock', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetConversationTurnClockForTests();
    conversationUpdateInvokeMock.mockResolvedValue(undefined);
    responseStreamHandlerRef.current = undefined;
  });

  it('preserves the turn start timestamp when switching away and back to a running conversation', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);

    const { result, rerender } = renderHook(({ id }) => useAionrsMessage(id), {
      initialProps: { id: 'conv-1' },
    });
    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
    });
    expect(result.current.turnStartedAtMs).toBeNull();

    // User sends a message at t=100s — the send box flips waitingResponse on.
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(100_000);
    act(() => {
      result.current.setWaitingResponse(true);
    });
    expect(result.current.turnStartedAtMs).toBe(100_000);

    // Switch to another conversation while the backend keeps processing conv-1.
    vi.mocked(getConversationOrNull).mockImplementation((id: string) =>
      Promise.resolve(id === 'conv-1' ? ({ runtime: { is_processing: true } } as never) : null)
    );
    nowSpy.mockReturnValue(200_000);
    rerender({ id: 'conv-2' });
    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
      expect(result.current.running).toBe(false);
    });
    expect(result.current.turnStartedAtMs).toBeNull();

    // Switch back — hydration restores processing state with the ORIGINAL start
    // time, so the elapsed indicator does not restart from zero.
    rerender({ id: 'conv-1' });
    await waitFor(() => {
      expect(result.current.running).toBe(true);
    });
    expect(result.current.turnStartedAtMs).toBe(100_000);
    nowSpy.mockRestore();
  });

  it('keeps the persisted origin when entering a running conversation from an idle one', async () => {
    // conv-2 recorded an origin during its own send earlier in the session.
    vi.mocked(getConversationOrNull).mockImplementation((id: string) =>
      Promise.resolve(id === 'conv-2' ? ({ runtime: { is_processing: true } } as never) : null)
    );

    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(100_000);
    const first = renderHook(() => useAionrsMessage('conv-2'));
    await waitFor(() => {
      expect(first.result.current.running).toBe(true);
    });
    expect(first.result.current.turnStartedAtMs).toBe(100_000);
    first.unmount();

    // A fresh mount starts on an idle conversation, then navigates to conv-2.
    nowSpy.mockReturnValue(250_000);
    const { result, rerender } = renderHook(({ id }) => useAionrsMessage(id), {
      initialProps: { id: 'conv-1' },
    });
    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
    });
    expect(result.current.running).toBe(false);

    rerender({ id: 'conv-2' });
    await waitFor(() => {
      expect(result.current.running).toBe(true);
    });
    expect(result.current.turnStartedAtMs).toBe(100_000);
    nowSpy.mockRestore();
  });

  it('drops a stale turn start timestamp when hydration reports the conversation idle', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);

    const { result, rerender } = renderHook(({ id }) => useAionrsMessage(id), {
      initialProps: { id: 'conv-1' },
    });
    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
    });

    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(100_000);
    act(() => {
      result.current.setWaitingResponse(true);
    });
    expect(result.current.turnStartedAtMs).toBe(100_000);
    nowSpy.mockRestore();

    // Turn ends while the user is on another conversation: switching back finds
    // the backend idle, so the recorded origin must be discarded.
    rerender({ id: 'conv-2' });
    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
      expect(result.current.running).toBe(false);
    });
    rerender({ id: 'conv-1' });
    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
    });
    expect(result.current.running).toBe(false);
    expect(result.current.turnStartedAtMs).toBeNull();

    // A later turn starts from its own send time, not the stale origin.
    const nowSpy2 = vi.spyOn(Date, 'now').mockReturnValue(500_000);
    act(() => {
      result.current.setWaitingResponse(true);
    });
    expect(result.current.turnStartedAtMs).toBe(500_000);
    nowSpy2.mockRestore();
  });

  it('clears the turn start timestamp when the turn finishes', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);

    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
    });

    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(100_000);
    act(() => {
      result.current.setWaitingResponse(true);
    });
    expect(result.current.turnStartedAtMs).toBe(100_000);

    act(() => {
      responseStreamHandlerRef.current?.({
        type: 'finish',
        data: null,
        conversation_id: 'conv-1',
      } as unknown as IResponseMessage);
    });
    expect(result.current.running).toBe(false);
    expect(result.current.turnStartedAtMs).toBeNull();

    // The next turn gets a fresh origin instead of inheriting the stale one.
    nowSpy.mockReturnValue(300_000);
    act(() => {
      result.current.setWaitingResponse(true);
    });
    expect(result.current.turnStartedAtMs).toBe(300_000);
    nowSpy.mockRestore();
  });
});

describe('useAionrsMessage context usage (BUG-049)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetConversationTurnClockForTests();
    conversationUpdateInvokeMock.mockResolvedValue(undefined);
    responseStreamHandlerRef.current = undefined;
  });

  it('consumes the live acp_context_usage frame and persists the snapshot', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);
    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => expect(result.current.hasHydratedRunningState).toBe(true));

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'acp_context_usage',
        data: {
          used: 12_345,
          input_tokens: 12_000,
          output_tokens: 345,
          _meta: { input_tokens: 12_000, output_tokens: 345, cached_read_tokens: 800 },
        },
      } as IResponseMessage);
    });

    expect(result.current.tokenUsage).toEqual({
      total_tokens: 12_345,
      breakdown: { input_tokens: 12_000, output_tokens: 345, cached_read_tokens: 800 },
    });
    // No window in the frame → hollow ring, never a guessed percentage.
    expect(result.current.context_limit).toBe(0);
    await waitFor(() =>
      expect(conversationUpdateInvokeMock).toHaveBeenCalledWith({
        id: 'conv-1',
        updates: {
          extra: {
            last_token_usage: {
              total_tokens: 12_345,
              breakdown: { input_tokens: 12_000, output_tokens: 345, cached_read_tokens: 800 },
            },
          },
        },
        merge_extra: true,
      })
    );
    // The usage frame is not a chat row.
    expect(addOrUpdateMessageMock).not.toHaveBeenCalled();
  });

  it('ignores a zero or malformed usage frame so nothing paints a 0 counter', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);
    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => expect(result.current.hasHydratedRunningState).toBe(true));

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'acp_context_usage',
        data: { used: 0 },
      } as IResponseMessage);
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'acp_context_usage',
        data: null,
      } as unknown as IResponseMessage);
    });

    expect(result.current.tokenUsage).toBeNull();
    expect(conversationUpdateInvokeMock).not.toHaveBeenCalled();
  });

  it('restores the persisted usage and window when reopening the conversation', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue({
      type: 'aionrs',
      runtime: { is_processing: false },
      extra: { last_token_usage: { total_tokens: 5_000 }, last_context_limit: 1_000_000 },
    } as never);

    const { result } = renderHook(() => useAionrsMessage('conv-1'));

    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
      expect(result.current.tokenUsage).toEqual({ total_tokens: 5_000 });
    });
    expect(result.current.context_limit).toBe(1_000_000);
  });
});

describe('useAionrsMessage terminal frames (BUG-069 frontend)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetConversationTurnClockForTests();
    conversationUpdateInvokeMock.mockResolvedValue(undefined);
    responseStreamHandlerRef.current = undefined;
  });

  it('merges a live error frame into the message list as an error tip', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);
    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => expect(result.current.hasHydratedRunningState).toBe(true));

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'error',
        msg_id: 'turn-1',
        turn_id: 'turn-1',
        data: { message: 'Provider returned an empty final answer', code: 'EMPTY_FINAL' },
      } as unknown as IResponseMessage);
    });

    const merged = addOrUpdateMessageMock.mock.calls.at(-1)?.[0] as
      | { type?: string; msg_id?: string; content?: { type?: string; content?: string } }
      | undefined;
    expect(merged?.type).toBe('tips');
    expect(merged?.msg_id).toBe('turn-1');
    expect(merged?.content?.type).toBe('error');
    expect(merged?.content?.content).toBe('Provider returned an empty final answer');
    expect(result.current.running).toBe(false);
  });

  it('clears active tool running state when an error terminal arrives', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);
    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => expect(result.current.hasHydratedRunningState).toBe(true));

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'tool_group',
        msg_id: 'turn-1',
        data: [{ call_id: 'call-1', name: 'bash', status: 'Executing' }],
      } as unknown as IResponseMessage);
    });
    expect(result.current.running).toBe(true);

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'error',
        msg_id: 'turn-1',
        data: { message: 'Provider failed' },
      } as unknown as IResponseMessage);
    });
    expect(result.current.running).toBe(false);
  });

  it('does not restart running when a replace content override arrives after finish', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);
    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => expect(result.current.hasHydratedRunningState).toBe(true));

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'start',
        msg_id: 'turn-1',
      } as unknown as IResponseMessage);
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'content',
        msg_id: 'turn-1',
        data: { content: 'partial' },
      } as unknown as IResponseMessage);
    });
    expect(result.current.running).toBe(true);

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'finish',
        msg_id: 'turn-1',
        data: null,
      } as unknown as IResponseMessage);
    });
    expect(result.current.running).toBe(false);

    addOrUpdateMessageMock.mockClear();
    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'content',
        msg_id: 'turn-1',
        data: { content: 'final answer' },
        replace: true,
      } as unknown as IResponseMessage);
    });

    expect(result.current.running).toBe(false);
    expect(addOrUpdateMessageMock).toHaveBeenCalledTimes(1);
    const merged = addOrUpdateMessageMock.mock.calls.at(-1)?.[0] as
      | { type?: string; content?: { content?: string; replace?: boolean } }
      | undefined;
    expect(merged?.type).toBe('text');
    expect(merged?.content?.content).toBe('final answer');
    expect(merged?.content?.replace).toBe(true);
  });

  it('still auto-recovers running for a genuine streaming content frame after finish', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);
    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => expect(result.current.hasHydratedRunningState).toBe(true));

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'finish',
        msg_id: 'turn-1',
        data: null,
      } as unknown as IResponseMessage);
    });
    expect(result.current.running).toBe(false);

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'content',
        msg_id: 'turn-1',
        data: { content: 'late delta' },
      } as unknown as IResponseMessage);
    });
    expect(result.current.running).toBe(true);
  });
});

describe('useAionrsMessage stale running recovery (BUG-188)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetConversationTurnClockForTests();
    conversationUpdateInvokeMock.mockResolvedValue(undefined);
    responseStreamHandlerRef.current = undefined;
    turnCompletedHandlerRef.current = undefined;
  });

  it('clears stale running when turn.completed reports the runtime idle after hydration saw processing', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue({ runtime: { is_processing: true } } as never);
    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => expect(result.current.hasHydratedRunningState).toBe(true));
    expect(result.current.running).toBe(true);

    act(() => {
      turnCompletedHandlerRef.current?.({
        session_id: 'conv-1',
        turn_id: 'turn-1',
        runtime: { is_processing: false },
      });
    });

    expect(result.current.running).toBe(false);
    expect(result.current.turnStartedAtMs).toBeNull();
  });

  it('ignores turn.completed for another conversation and keeps running while processing', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue({ runtime: { is_processing: true } } as never);
    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => expect(result.current.hasHydratedRunningState).toBe(true));
    expect(result.current.running).toBe(true);

    act(() => {
      turnCompletedHandlerRef.current?.({
        session_id: 'conv-2',
        turn_id: 'turn-2',
        runtime: { is_processing: false },
      });
      turnCompletedHandlerRef.current?.({
        session_id: 'conv-1',
        turn_id: 'turn-1',
        runtime: { is_processing: true },
      });
    });

    expect(result.current.running).toBe(true);
  });

  it('clears stale running when the backend recheck reports idle (BUG-088 parity)', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue({ runtime: { is_processing: true } } as never);
    vi.useFakeTimers();

    try {
      const { result, unmount } = renderHook(() => useAionrsMessage('conv-1'));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.running).toBe(true);

      vi.mocked(getConversationOrNull).mockResolvedValue({ runtime: { is_processing: false } } as never);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
      });

      expect(result.current.running).toBe(false);
      expect(result.current.turnStartedAtMs).toBeNull();
      unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it('ignores late non-terminal frames after finish so background task settlement does not re-light running', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);
    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => expect(result.current.hasHydratedRunningState).toBe(true));

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'start',
        msg_id: 'turn-1',
      } as unknown as IResponseMessage);
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'finish',
        msg_id: 'turn-1',
        data: null,
      } as unknown as IResponseMessage);
    });
    expect(result.current.running).toBe(false);

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'tool_call',
        msg_id: 'turn-1',
        data: { call_id: 'call-1', status: 'Completed' },
      } as unknown as IResponseMessage);
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'thought',
        msg_id: 'turn-1',
        data: { subject: 'late', description: 'late thought' },
      } as unknown as IResponseMessage);
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'tool_group',
        msg_id: 'turn-1',
        data: [{ call_id: 'call-1', name: 'ExecCommand', status: 'Completed' }],
      } as unknown as IResponseMessage);
    });
    expect(result.current.running).toBe(false);
    expect(addOrUpdateMessageMock).toHaveBeenCalled();

    // A new turn's start frame clears the finished latch.
    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'start',
        msg_id: 'turn-2',
      } as unknown as IResponseMessage);
    });
    expect(result.current.running).toBe(true);
  });
});

describe('useAionrsMessage out-of-turn permission frames (P5-1238)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetConversationTurnClockForTests();
    conversationUpdateInvokeMock.mockResolvedValue(undefined);
    responseStreamHandlerRef.current = undefined;
  });

  it('merges an out-of-turn acp_permission card without starting running', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);
    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => expect(result.current.hasHydratedRunningState).toBe(true));
    expect(result.current.running).toBe(false);

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'acp_permission',
        msg_id: '',
        turn_id: '',
        data: {
          id: 'conf-1',
          call_id: 'call-1',
          title: 'Allow subagent tool',
          description: '[subagent] run bash',
          options: [{ label: 'Allow', value: 'allow' }],
        },
      } as unknown as IResponseMessage);
    });

    expect(result.current.running).toBe(false);
    expect(addOrUpdateMessageMock).toHaveBeenCalledTimes(1);
    const merged = addOrUpdateMessageMock.mock.calls.at(-1)?.[0] as
      | { type?: string; msg_id?: string; content?: { id?: string; call_id?: string } }
      | undefined;
    expect(merged?.type).toBe('permission');
    expect(merged?.msg_id).toBe('');
    expect(merged?.content?.id).toBe('conf-1');
    expect(merged?.content?.call_id).toBe('call-1');
  });

  it('keeps starting running for an in-turn acp_permission frame', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);
    const { result } = renderHook(() => useAionrsMessage('conv-1'));
    await waitFor(() => expect(result.current.hasHydratedRunningState).toBe(true));
    expect(result.current.running).toBe(false);

    act(() => {
      responseStreamHandlerRef.current?.({
        conversation_id: 'conv-1',
        type: 'acp_permission',
        msg_id: 'm1',
        turn_id: 'turn-1',
        data: { id: 'conf-2', call_id: 'call-2', title: 'Allow', options: [{ label: 'Allow', value: 'allow' }] },
      } as unknown as IResponseMessage);
    });

    expect(result.current.running).toBe(true);
    expect(addOrUpdateMessageMock).toHaveBeenCalledTimes(1);
    const merged = addOrUpdateMessageMock.mock.calls.at(-1)?.[0] as { type?: string; msg_id?: string } | undefined;
    expect(merged?.type).toBe('permission');
    expect(merged?.msg_id).toBe('m1');
  });
});
