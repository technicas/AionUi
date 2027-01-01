import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendHttpError } from '@/common/adapter/httpBridge';
import type { ConversationGoalDto, ConversationGoalStateResponse } from '@/common/types/conversation/goalTypes';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  remove: vi.fn(),
  stop: vi.fn(),
  resume: vi.fn(),
  handlers: {} as Record<string, (payload: unknown) => void>,
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    conversationGoal: {
      get: { invoke: (...args: unknown[]) => mocks.get(...args) },
      put: { invoke: (...args: unknown[]) => mocks.put(...args) },
      remove: { invoke: (...args: unknown[]) => mocks.remove(...args) },
      stop: { invoke: (...args: unknown[]) => mocks.stop(...args) },
      resume: { invoke: (...args: unknown[]) => mocks.resume(...args) },
      stateChanged: {
        on: (cb: (payload: unknown) => void) => {
          mocks.handlers.stateChanged = cb;
          return vi.fn();
        },
      },
      continued: {
        on: (cb: (payload: unknown) => void) => {
          mocks.handlers.continued = cb;
          return vi.fn();
        },
      },
      stopped: {
        on: (cb: (payload: unknown) => void) => {
          mocks.handlers.stopped = cb;
          return vi.fn();
        },
      },
    },
    realtime: { reconnected: { on: () => vi.fn() } },
  },
}));

import { useConversationGoal } from '@/renderer/pages/conversation/goal/useConversationGoal';

const budget = { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 };
let resolveStop: (value: ConversationGoalStateResponse) => void = () => {};

const makeGoal = (overrides: Partial<ConversationGoalDto> = {}): ConversationGoalDto => ({
  conversation_id: 'conv-1',
  text: 'Ship the goal feature',
  status: 'active',
  turns_used: 1,
  no_progress_count: 0,
  budget,
  epoch: 1,
  created_at: 1000,
  updated_at: 2000,
  ...overrides,
});

const response = (goal: ConversationGoalDto | null): ConversationGoalStateResponse => ({
  conversation_id: 'conv-1',
  goal,
});

const httpError = (status: number, code: string) =>
  new BackendHttpError({ method: 'POST', path: '/api/conversations/c/goal/stop', status, body: { code, error: 'x' } });

describe('useConversationGoal', () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.put.mockReset();
    mocks.remove.mockReset();
    mocks.stop.mockReset();
    mocks.resume.mockReset();
    mocks.handlers = {};
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('skips the initial GET when unsupported', () => {
    const { result } = renderHook(() => useConversationGoal('conv-1', { supported: false }));
    expect(mocks.get).not.toHaveBeenCalled();
    expect(result.current.supported).toBe(false);
    expect(result.current.loading).toBe(false);
    expect(result.current.goal).toBeNull();
  });

  it('loads the initial goal snapshot and exposes empty when goal is null', async () => {
    mocks.get.mockResolvedValueOnce(response(makeGoal()));
    const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.goal).toEqual(makeGoal());
    expect(result.current.error).toBe(false);
    expect(result.current.supported).toBe(true);
  });

  it('hides unsupported conversations when the backend returns GOAL_UNSUPPORTED_CONVERSATION', async () => {
    mocks.get.mockRejectedValueOnce(httpError(409, 'GOAL_UNSUPPORTED_CONVERSATION'));
    const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
    await waitFor(() => expect(result.current.supported).toBe(false));
    expect(result.current.goal).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it('fails silently on initial GET errors and retries once on window focus', async () => {
    mocks.get.mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce(response(makeGoal()));
    const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.loading).toBe(false);
    expect(result.current.goal).toBeNull();

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() => expect(result.current.goal).toEqual(makeGoal()));
    expect(result.current.error).toBe(false);
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });

  it('applies goal.stateChanged for this conversation and ignores others', async () => {
    mocks.get.mockResolvedValueOnce(response(null));
    const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      mocks.handlers.stateChanged?.({ conversation_id: 'other', goal: makeGoal() });
    });
    expect(result.current.goal).toBeNull();

    act(() => {
      mocks.handlers.stateChanged?.({ conversation_id: 'conv-1', goal: makeGoal({ status: 'paused' }) });
    });
    expect(result.current.goal?.status).toBe('paused');

    act(() => {
      mocks.handlers.stateChanged?.({ conversation_id: 'conv-1', goal: null });
    });
    expect(result.current.goal).toBeNull();
  });

  it('goal.continued bumps turns_used monotonically for the current conversation', async () => {
    mocks.get.mockResolvedValueOnce(response(makeGoal({ turns_used: 2 })));
    const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
    await waitFor(() => expect(result.current.goal?.turns_used).toBe(2));

    act(() => {
      mocks.handlers.continued?.({
        conversation_id: 'conv-1',
        turn_id: null,
        turns_used: 3,
        max_turns: 50,
        origin: 'auto_continue',
        continued_at: 2000,
      });
    });
    expect(result.current.goal?.turns_used).toBe(3);

    act(() => {
      mocks.handlers.continued?.({
        conversation_id: 'conv-1',
        turns_used: 1,
        max_turns: 50,
        origin: 'auto_continue',
        continued_at: 2000,
      });
    });
    expect(result.current.goal?.turns_used).toBe(3);

    act(() => {
      mocks.handlers.continued?.({
        conversation_id: 'conv-2',
        turns_used: 9,
        max_turns: 50,
        origin: 'auto_continue',
        continued_at: 2000,
      });
    });
    expect(result.current.goal?.turns_used).toBe(3);
  });

  it('goal.stopped triggers one fallback GET after the reconcile delay when still open', async () => {
    mocks.get
      .mockResolvedValueOnce(response(makeGoal({ status: 'active' })))
      .mockResolvedValueOnce(response(makeGoal({ status: 'stopped', last_stop_reason: 'user_stop' })));
    const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true, stoppedReconcileMs: 20 }));
    await waitFor(() => expect(result.current.goal?.status).toBe('active'));

    act(() => {
      mocks.handlers.stopped?.({
        conversation_id: 'conv-1',
        reason: 'user_stop',
        turns_used: 1,
        max_turns: 50,
        stopped_at: 3000,
      });
    });
    expect(mocks.get).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.goal?.status).toBe('stopped'));
  });

  it('goal.stopped does not reconcile when stateChanged already moved the goal to a terminal state', async () => {
    mocks.get.mockResolvedValueOnce(response(makeGoal({ status: 'active' })));
    renderHook(() => useConversationGoal('conv-1', { supported: true, stoppedReconcileMs: 20 }));
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(1));
    act(() => {
      mocks.handlers.stateChanged?.({
        conversation_id: 'conv-1',
        goal: makeGoal({ status: 'completed', last_stop_reason: 'goal_complete' }),
      });
      mocks.handlers.stopped?.({
        conversation_id: 'conv-1',
        reason: 'goal_complete',
        turns_used: 3,
        max_turns: 50,
        stopped_at: 3000,
      });
    });
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(mocks.get).toHaveBeenCalledTimes(1);
  });

  it('createOrUpdate trims input, applies the response and maps errors', async () => {
    mocks.get.mockResolvedValueOnce(response(null));
    mocks.put.mockResolvedValueOnce(response(makeGoal({ text: 'New goal' })));
    const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.createOrUpdate>> | undefined;
    await act(async () => {
      outcome = await result.current.createOrUpdate({ text: '  New goal  ', done_criteria: '   ' });
    });
    expect(outcome?.ok).toBe(true);
    expect(mocks.put).toHaveBeenCalledWith({ conversation_id: 'conv-1', text: 'New goal' });
    expect(result.current.goal?.text).toBe('New goal');

    mocks.put.mockRejectedValueOnce(httpError(400, 'GOAL_INVALID_INPUT'));
    await act(async () => {
      outcome = await result.current.createOrUpdate({ text: 'x' });
    });
    expect(outcome).toMatchObject({ ok: false, kind: 'invalid-input' });
  });

  it('stop/resume apply server responses; delete clears the goal', async () => {
    mocks.get.mockResolvedValueOnce(response(makeGoal({ status: 'active' })));
    mocks.stop.mockResolvedValueOnce(response(makeGoal({ status: 'paused', pause_reason: 'user_stop' })));
    mocks.resume.mockResolvedValueOnce(response(makeGoal({ status: 'active', epoch: 2 })));
    mocks.remove.mockResolvedValueOnce({ deleted: true });
    const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
    await waitFor(() => expect(result.current.goal?.status).toBe('active'));

    await act(async () => {
      const res = await result.current.stop();
      expect(res.ok).toBe(true);
    });
    expect(result.current.goal?.status).toBe('paused');

    await act(async () => {
      const res = await result.current.resume();
      expect(res.ok).toBe(true);
    });
    expect(result.current.goal?.status).toBe('active');
    expect(result.current.goal?.epoch).toBe(2);

    await act(async () => {
      const res = await result.current.remove();
      expect(res.ok).toBe(true);
    });
    expect(result.current.goal).toBeNull();
  });

  it('maps mutation errors and handles not-found / invalid-state', async () => {
    mocks.get.mockResolvedValueOnce(response(makeGoal({ status: 'active' })));
    const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
    await waitFor(() => expect(result.current.goal?.status).toBe('active'));

    mocks.stop.mockRejectedValueOnce(httpError(404, 'GOAL_NOT_FOUND'));
    let outcome: Awaited<ReturnType<typeof result.current.stop>> | undefined;
    await act(async () => {
      outcome = await result.current.stop();
    });
    expect(outcome).toMatchObject({ ok: false, kind: 'not-found' });
    expect(result.current.goal).toBeNull();

    mocks.get.mockResolvedValueOnce(response(makeGoal({ status: 'paused' })));
    const second = renderHook(() => useConversationGoal('conv-1', { supported: true }));
    await waitFor(() => expect(second.result.current.goal?.status).toBe('paused'));
    mocks.get.mockClear();
    mocks.resume.mockRejectedValueOnce(httpError(409, 'GOAL_INVALID_STATE'));
    await act(async () => {
      outcome = await second.result.current.resume();
    });
    expect(outcome).toMatchObject({ ok: false, kind: 'invalid-state' });
    await waitFor(() => expect(mocks.get).toHaveBeenCalled());
  });

  it('enforces single-flight mutations', async () => {
    mocks.get.mockResolvedValueOnce(response(makeGoal({ status: 'active' })));
    resolveStop = () => {};
    mocks.stop.mockImplementationOnce(
      () =>
        new Promise<ConversationGoalStateResponse>((resolve) => {
          resolveStop = resolve;
        })
    );
    const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
    await waitFor(() => expect(result.current.goal?.status).toBe('active'));

    let first: Promise<unknown> | undefined;
    let secondOutcome: Awaited<ReturnType<typeof result.current.stop>> | undefined;
    act(() => {
      first = result.current.stop();
    });
    await act(async () => {
      secondOutcome = await result.current.stop();
    });
    expect(secondOutcome).toMatchObject({ ok: false, kind: 'busy' });
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveStop(response(makeGoal({ status: 'paused' })));
      await first;
    });
    expect(result.current.goal?.status).toBe('paused');
  });

  describe('epoch guard (P5-1829)', () => {
    it('ignores goal.continued from an older epoch', async () => {
      mocks.get.mockResolvedValueOnce(response(makeGoal({ epoch: 2, turns_used: 2 })));
      const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
      await waitFor(() => expect(result.current.goal?.turns_used).toBe(2));

      act(() => {
        mocks.handlers.continued?.({
          conversation_id: 'conv-1',
          epoch: 1,
          turn_id: null,
          turns_used: 5,
          max_turns: 50,
          origin: 'auto_continue',
          continued_at: 3000,
        });
      });

      expect(result.current.goal?.turns_used).toBe(2);
      expect(result.current.goal?.epoch).toBe(2);
    });

    it('applies goal.continued from the displayed epoch', async () => {
      mocks.get.mockResolvedValueOnce(response(makeGoal({ epoch: 2, turns_used: 2 })));
      const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
      await waitFor(() => expect(result.current.goal?.turns_used).toBe(2));

      act(() => {
        mocks.handlers.continued?.({
          conversation_id: 'conv-1',
          epoch: 2,
          turn_id: null,
          turns_used: 3,
          max_turns: 50,
          origin: 'auto_continue',
          continued_at: 3000,
        });
      });

      expect(result.current.goal?.turns_used).toBe(3);
    });

    it('treats goal.continued with epoch 0 (pre-epoch frame) as legacy', async () => {
      mocks.get.mockResolvedValueOnce(response(makeGoal({ epoch: 2, turns_used: 2 })));
      const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
      await waitFor(() => expect(result.current.goal?.turns_used).toBe(2));

      act(() => {
        mocks.handlers.continued?.({
          conversation_id: 'conv-1',
          epoch: 0,
          turn_id: null,
          turns_used: 4,
          max_turns: 50,
          origin: 'auto_continue',
          continued_at: 3000,
        });
      });

      expect(result.current.goal?.turns_used).toBe(4);
    });

    it('ignores goal.continued from an epoch other than the displayed one (newer too)', async () => {
      mocks.get.mockResolvedValueOnce(response(makeGoal({ epoch: 2, turns_used: 2 })));
      const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true }));
      await waitFor(() => expect(result.current.goal?.turns_used).toBe(2));

      act(() => {
        mocks.handlers.continued?.({
          conversation_id: 'conv-1',
          epoch: 3,
          turn_id: null,
          turns_used: 4,
          max_turns: 50,
          origin: 'auto_continue',
          continued_at: 3000,
        });
      });

      expect(result.current.goal?.turns_used).toBe(2);
      expect(result.current.goal?.epoch).toBe(2);
    });

    it('ignores goal.stopped from an older epoch without scheduling a reconcile GET', async () => {
      mocks.get.mockResolvedValueOnce(response(makeGoal({ epoch: 2, status: 'active', turns_used: 2 })));
      const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true, stoppedReconcileMs: 20 }));
      await waitFor(() => expect(result.current.goal?.status).toBe('active'));

      act(() => {
        mocks.handlers.stopped?.({
          conversation_id: 'conv-1',
          epoch: 1,
          reason: 'user_stop',
          turns_used: 5,
          max_turns: 50,
          stopped_at: 3000,
        });
      });
      await new Promise((resolve) => setTimeout(resolve, 60));

      expect(mocks.get).toHaveBeenCalledTimes(1);
      expect(result.current.goal?.status).toBe('active');
    });

    it('reconciles goal.stopped from the displayed epoch', async () => {
      mocks.get
        .mockResolvedValueOnce(response(makeGoal({ epoch: 2, status: 'active' })))
        .mockResolvedValueOnce(response(makeGoal({ epoch: 2, status: 'stopped', last_stop_reason: 'user_stop' })));
      const { result } = renderHook(() => useConversationGoal('conv-1', { supported: true, stoppedReconcileMs: 20 }));
      await waitFor(() => expect(result.current.goal?.status).toBe('active'));

      act(() => {
        mocks.handlers.stopped?.({
          conversation_id: 'conv-1',
          epoch: 2,
          reason: 'user_stop',
          turns_used: 3,
          max_turns: 50,
          stopped_at: 3000,
        });
      });

      await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(result.current.goal?.status).toBe('stopped'));
    });
  });
});
