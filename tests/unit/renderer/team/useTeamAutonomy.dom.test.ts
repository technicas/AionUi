import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendHttpError } from '@/common/adapter/httpBridge';
import type { TeamAutonomyStateResponse } from '@/common/types/team/teamTypes';

const {
  handlers,
  getAutonomyMock,
  updateAutonomyMock,
  stopAutonomyMock,
  decideLongRunningMock,
  messageErrorMock,
  makeChannel,
} = vi.hoisted(() => {
  const eventHandlers: Record<string, Array<(event: unknown) => void>> = {};
  const channel = (name: string) => ({
    on: vi.fn((handler: (event: unknown) => void) => {
      eventHandlers[name] = [...(eventHandlers[name] ?? []), handler];
      return vi.fn(() => {
        eventHandlers[name] = (eventHandlers[name] ?? []).filter((h) => h !== handler);
      });
    }),
  });
  return {
    handlers: eventHandlers,
    getAutonomyMock: vi.fn(),
    updateAutonomyMock: vi.fn(),
    stopAutonomyMock: vi.fn(),
    decideLongRunningMock: vi.fn(),
    messageErrorMock: vi.fn(),
    makeChannel: channel,
  };
});

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/renderer/hooks/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));
vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return { ...actual, Message: { ...actual.Message, error: messageErrorMock } };
});
vi.mock('@/common', () => ({
  ipcBridge: {
    team: {
      getAutonomy: { invoke: (...args: unknown[]) => getAutonomyMock(...args) },
      updateAutonomy: { invoke: (...args: unknown[]) => updateAutonomyMock(...args) },
      stopAutonomy: { invoke: (...args: unknown[]) => stopAutonomyMock(...args) },
      decideLongRunning: { invoke: (...args: unknown[]) => decideLongRunningMock(...args) },
      autonomyStateChanged: makeChannel('autonomyStateChanged'),
      autonomyContinued: makeChannel('autonomyContinued'),
      autonomyStopped: makeChannel('autonomyStopped'),
      autonomyLongRunningRequested: makeChannel('autonomyLongRunningRequested'),
      sessionStatusChanged: makeChannel('sessionStatusChanged'),
    },
    realtime: { reconnected: makeChannel('reconnected') },
  },
}));

import { useTeamAutonomy } from '@/renderer/pages/team/hooks/useTeamAutonomy';
import { deriveTeamAutonomyView } from '@/renderer/pages/team/hooks/teamAutonomyView';

const emit = (name: string, payload: unknown) => {
  for (const handler of handlers[name] ?? []) handler(payload);
};

const makeState = (overrides: Partial<TeamAutonomyStateResponse> = {}): TeamAutonomyStateResponse => ({
  team_id: 'team-1',
  enabled: true,
  paused: false,
  long_running_mode: false,
  turns_used: 0,
  no_progress_count: 0,
  budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
  updated_at: 100,
  ...overrides,
});

const DEBOUNCE_MS = 15;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const setup = async (initial = makeState()) => {
  getAutonomyMock.mockResolvedValue(initial);
  const hook = renderHook(() => useTeamAutonomy('team-1', { reconcileDebounceMs: DEBOUNCE_MS }));
  await waitFor(() => expect(hook.result.current.state).toEqual(initial));
  return hook;
};

beforeEach(() => {
  vi.clearAllMocks();
  for (const key of Object.keys(handlers)) delete handlers[key];
  messageErrorMock.mockReset();
});

describe('useTeamAutonomy', () => {
  it('loads the snapshot on mount', async () => {
    await setup();
    expect(getAutonomyMock).toHaveBeenCalledWith({ team_id: 'team-1' });
  });

  it('applies matching stateChanged events and ignores other users/teams', async () => {
    const { result } = await setup();
    const next = makeState({ turns_used: 4, long_running_mode: true, updated_at: 200 });
    act(() => emit('autonomyStateChanged', { user_id: 'other-user', team_id: 'team-1', state: next }));
    expect(result.current.state).toEqual(makeState());
    act(() => emit('autonomyStateChanged', { user_id: 'user-1', team_id: 'team-2', state: next }));
    expect(result.current.state).toEqual(makeState());
    act(() => emit('autonomyStateChanged', { user_id: 'user-1', team_id: 'team-1', state: next }));
    expect(result.current.state).toEqual(next);
  });

  it('autonomy.continued patches optimistically then reconciles after the debounce', async () => {
    const { result } = await setup();
    const reconciled = makeState({
      turns_used: 2,
      long_running_mode: true,
      last_continue_at: 555,
      updated_at: 300,
    });
    getAutonomyMock.mockResolvedValue(reconciled);
    act(() =>
      emit('autonomyContinued', {
        user_id: 'user-1',
        team_id: 'team-1',
        conversation_id: 'c1',
        slot_id: 's1',
        turns_used: 2,
        max_turns: 60,
        long_running_mode: true,
        continued_at: 555,
      })
    );
    expect(result.current.state).toEqual(
      makeState({
        turns_used: 2,
        long_running_mode: true,
        last_continue_at: 555,
        budget: { max_turns: 60, max_wall_clock_hours: 4, max_no_progress: 3 },
      })
    );
    await wait(DEBOUNCE_MS * 3);
    expect(getAutonomyMock).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current.state).toEqual(reconciled));
  });

  it('stateChanged cancels a pending reconcile (stateChanged is authoritative)', async () => {
    const { result } = await setup();
    act(() =>
      emit('autonomyContinued', {
        user_id: 'user-1',
        team_id: 'team-1',
        conversation_id: 'c1',
        slot_id: 's1',
        turns_used: 5,
        max_turns: 50,
        long_running_mode: true,
        continued_at: 600,
      })
    );
    const authoritative = makeState({ turns_used: 5, long_running_mode: true, updated_at: 301 });
    act(() => emit('autonomyStateChanged', { user_id: 'user-1', team_id: 'team-1', state: authoritative }));
    await wait(DEBOUNCE_MS * 3);
    expect(getAutonomyMock).toHaveBeenCalledTimes(1);
    expect(result.current.state).toEqual(authoritative);
  });

  it('autonomy.stopped long_running_declined does not write last_stop_reason locally and keeps enabled (P3-1/P5-1600)', async () => {
    const pending = makeState({
      long_running_mode: true,
      pending_request_id: 'req-1',
      pending_long_running_request: { request_id: 'req-1', requested_at: 600 },
      updated_at: 600,
    });
    const { result } = await setup(pending);
    // Backend clears pending first (stateChanged), then emits the declined stop.
    const cleared = makeState({ long_running_mode: false, updated_at: 701 });
    act(() => emit('autonomyStateChanged', { user_id: 'user-1', team_id: 'team-1', state: cleared }));
    expect(result.current.state).toEqual(cleared);
    getAutonomyMock.mockResolvedValue(makeState({ long_running_mode: false, updated_at: 701 }));

    act(() =>
      emit('autonomyStopped', {
        user_id: 'user-1',
        team_id: 'team-1',
        reason: 'long_running_declined',
        turns_used: 0,
        max_turns: 50,
        long_running_mode: false,
        stopped_at: 701,
      })
    );
    expect(result.current.state?.last_stop_reason).toBeUndefined();
    expect(result.current.state?.paused).toBe(false);
    expect(result.current.state?.enabled).toBe(true);
    expect(deriveTeamAutonomyView(result.current.state)).toEqual({ kind: 'hidden' });
    await wait(DEBOUNCE_MS * 3);
    expect(getAutonomyMock).toHaveBeenCalledTimes(2);
  });

  it('autonomy.stopped patches user_stop as paused and disarms enabled; other reasons keep last_stop_reason (P5-1600)', async () => {
    const { result } = await setup();
    getAutonomyMock.mockResolvedValue(
      makeState({
        enabled: false,
        paused: true,
        pause_reason: 'user_stop',
        last_stop_reason: 'user_stop',
        updated_at: 400,
      })
    );
    act(() =>
      emit('autonomyStopped', {
        user_id: 'user-1',
        team_id: 'team-1',
        reason: 'user_stop',
        turns_used: 3,
        max_turns: 50,
        long_running_mode: false,
        stopped_at: 400,
      })
    );
    expect(result.current.state).toMatchObject({
      enabled: false,
      paused: true,
      pause_reason: 'user_stop',
      last_stop_reason: 'user_stop',
      turns_used: 3,
      long_running_mode: false,
    });
    await wait(DEBOUNCE_MS * 3);
    await waitFor(() => expect(result.current.state?.updated_at).toBe(400));

    act(() =>
      emit('autonomyStopped', {
        user_id: 'user-1',
        team_id: 'team-1',
        reason: 'no_progress',
        turns_used: 7,
        max_turns: 50,
        long_running_mode: true,
        stopped_at: 500,
      })
    );
    expect(result.current.state).toMatchObject({
      enabled: false,
      last_stop_reason: 'no_progress',
      turns_used: 7,
      long_running_mode: true,
    });
  });

  it('autonomy.longRunningRequested patches pending fields and reconciles', async () => {
    const { result } = await setup();
    const reconciled = makeState({
      pending_request_id: 'req-1',
      pending_long_running_request: { request_id: 'req-1', reason: 'big task', requested_at: 700 },
      updated_at: 700,
    });
    getAutonomyMock.mockResolvedValue(reconciled);
    act(() =>
      emit('autonomyLongRunningRequested', {
        user_id: 'user-1',
        team_id: 'team-1',
        conversation_id: 'c1',
        request_id: 'req-1',
        reason: 'big task',
        requested_at: 700,
      })
    );
    expect(result.current.state).toMatchObject({
      pending_request_id: 'req-1',
      pending_long_running_request: { request_id: 'req-1', reason: 'big task', requested_at: 700 },
    });
    await wait(DEBOUNCE_MS * 3);
    expect(getAutonomyMock).toHaveBeenCalledTimes(2);
  });

  it('stop success applies the returned snapshot', async () => {
    const { result } = await setup();
    const stopped = makeState({ paused: true, pause_reason: 'user_stop', last_stop_reason: 'user_stop' });
    stopAutonomyMock.mockResolvedValue(stopped);
    let ok = false;
    await act(async () => {
      ok = await result.current.stop();
    });
    expect(ok).toBe(true);
    expect(stopAutonomyMock).toHaveBeenCalledWith({ team_id: 'team-1' });
    expect(result.current.state).toEqual(stopped);
    expect(messageErrorMock).not.toHaveBeenCalled();
  });

  it('stop failure toasts, keeps state and reconciles via GET', async () => {
    const { result } = await setup();
    stopAutonomyMock.mockRejectedValue(new Error('boom'));
    getAutonomyMock.mockResolvedValue(
      makeState({ paused: true, pause_reason: 'user_stop', last_stop_reason: 'user_stop' })
    );
    let ok = true;
    await act(async () => {
      ok = await result.current.stop();
    });
    expect(ok).toBe(false);
    expect(messageErrorMock).toHaveBeenCalledWith('team.autonomy.stopFailed');
    await waitFor(() => expect(getAutonomyMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.state?.paused).toBe(true));
  });

  it('resume sends PATCH { paused: false } and applies the snapshot; failure toasts and keeps state', async () => {
    const initial = makeState({ paused: true, pause_reason: 'user_stop', last_stop_reason: 'user_stop' });
    const { result } = await setup(initial);
    const resumed = makeState({ turns_used: 0, long_running_mode: false });
    updateAutonomyMock.mockResolvedValueOnce(resumed);
    let ok = false;
    await act(async () => {
      ok = await result.current.resume();
    });
    expect(ok).toBe(true);
    expect(updateAutonomyMock).toHaveBeenCalledWith({ team_id: 'team-1', paused: false });
    expect(result.current.state).toEqual(resumed);

    updateAutonomyMock.mockRejectedValueOnce(new Error('nope'));
    await act(async () => {
      ok = await result.current.resume();
    });
    expect(ok).toBe(false);
    expect(messageErrorMock).toHaveBeenCalledWith('team.autonomy.resumeFailed');
    expect(result.current.state).toEqual(resumed);
  });

  it('enable sends PATCH { enabled: true } and applies the snapshot; failure toasts and reconciles (P5-1600)', async () => {
    const initial = makeState({ enabled: false, global_enabled: true });
    const { result } = await setup(initial);
    const enabled = makeState({ enabled: true, wall_clock_started_at: 900, updated_at: 420 });
    updateAutonomyMock.mockResolvedValueOnce(enabled);
    let ok = false;
    await act(async () => {
      ok = await result.current.enable();
    });
    expect(ok).toBe(true);
    expect(updateAutonomyMock).toHaveBeenCalledWith({ team_id: 'team-1', enabled: true });
    expect(result.current.state).toEqual(enabled);
    expect(messageErrorMock).not.toHaveBeenCalled();

    updateAutonomyMock.mockRejectedValueOnce(new Error('nope'));
    getAutonomyMock.mockResolvedValue(makeState({ enabled: false, global_enabled: true, updated_at: 430 }));
    await act(async () => {
      ok = await result.current.enable();
    });
    expect(ok).toBe(false);
    expect(messageErrorMock).toHaveBeenCalledWith('team.autonomy.enableFailed');
    await waitFor(() => expect(getAutonomyMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.state?.updated_at).toBe(430));
  });

  it('decide: ok applies the snapshot, 400 → expired + reconcile, other → error without toast', async () => {
    const { result } = await setup();
    const decided = makeState({ long_running_mode: true, updated_at: 800 });
    decideLongRunningMock.mockResolvedValueOnce(decided);
    let outcome = '';
    await act(async () => {
      outcome = await result.current.decide('req-1', true);
    });
    expect(outcome).toBe('ok');
    expect(decideLongRunningMock).toHaveBeenCalledWith({ team_id: 'team-1', request_id: 'req-1', approve: true });
    expect(result.current.state).toEqual(decided);

    decideLongRunningMock.mockRejectedValueOnce(
      new BackendHttpError({
        method: 'POST',
        path: '/api/teams/team-1/autonomy/long-running/decision',
        status: 400,
        body: {},
      })
    );
    getAutonomyMock.mockResolvedValue(decided);
    await act(async () => {
      outcome = await result.current.decide('req-1', true);
    });
    expect(outcome).toBe('expired');
    await waitFor(() => expect(getAutonomyMock).toHaveBeenCalledTimes(2));

    decideLongRunningMock.mockRejectedValueOnce(new Error('network'));
    await act(async () => {
      outcome = await result.current.decide('req-1', false);
    });
    expect(outcome).toBe('error');
    expect(messageErrorMock).not.toHaveBeenCalled();
  });

  it('refetches on realtime.reconnected and team.sessionStatusChanged ready', async () => {
    await setup();
    expect(getAutonomyMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      emit('reconnected', { timestamp: 1 });
    });
    await waitFor(() => expect(getAutonomyMock).toHaveBeenCalledTimes(2));
    await act(async () => {
      emit('sessionStatusChanged', { team_id: 'team-1', status: 'stopped' });
    });
    expect(getAutonomyMock).toHaveBeenCalledTimes(2);
    await act(async () => {
      emit('sessionStatusChanged', { team_id: 'team-1', status: 'ready' });
    });
    await waitFor(() => expect(getAutonomyMock).toHaveBeenCalledTimes(3));
  });
});
