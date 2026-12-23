import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TeamAutonomyStateResponse } from '@/common/types/team/teamTypes';
import type { TeamLongRunDecisionResult } from '@/renderer/pages/team/hooks/useTeamAutonomy';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import { useTeamLongRunConfirm } from '@/renderer/pages/team/hooks/useTeamLongRunConfirm';

const budget = { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 };

const pendingState = (overrides: Partial<TeamAutonomyStateResponse> = {}): TeamAutonomyStateResponse => ({
  team_id: 'team-1',
  enabled: true,
  paused: false,
  long_running_mode: true,
  turns_used: 0,
  no_progress_count: 0,
  budget,
  pending_request_id: 'req-1',
  pending_long_running_request: { request_id: 'req-1', reason: 'long', requested_at: 1234 },
  updated_at: 1234,
  ...overrides,
});

const clearedState = (overrides: Partial<TeamAutonomyStateResponse> = {}): TeamAutonomyStateResponse => ({
  team_id: 'team-1',
  enabled: true,
  paused: false,
  long_running_mode: false,
  turns_used: 0,
  no_progress_count: 0,
  budget,
  updated_at: 2000,
  ...overrides,
});

const setup = (
  decide: (id: string, approve: boolean) => Promise<TeamLongRunDecisionResult>,
  initial: TeamAutonomyStateResponse | null = pendingState()
) => {
  const decideMock = vi.fn(decide);
  const hook = renderHook(
    ({ state, sessionStopped }: { state: TeamAutonomyStateResponse | null; sessionStopped: boolean }) =>
      useTeamLongRunConfirm({ team_id: 'team-1', state, sessionStopped, decide: decideMock }),
    { initialProps: { state: initial, sessionStopped: false } }
  );
  return { hook, decideMock };
};

describe('useTeamLongRunConfirm', () => {
  it('is null without a pending request and creates a pending card with the budget snapshot', () => {
    const { hook } = setup(async () => 'ok', clearedState());
    expect(hook.result.current.card).toBeNull();
    hook.rerender({ state: pendingState(), sessionStopped: false });
    expect(hook.result.current.card).toEqual({
      requestId: 'req-1',
      reason: 'long',
      requestedAt: 1234,
      budget,
      status: 'pending',
      submitting: null,
      error: false,
    });
  });

  it('approve: shows submitting, stays pending while the decision is in flight, resolves to approved', async () => {
    let resolveDecide: (result: TeamLongRunDecisionResult) => void = () => {};
    const { hook, decideMock } = setup(
      () =>
        new Promise<TeamLongRunDecisionResult>((resolve) => {
          resolveDecide = resolve;
        })
    );
    act(() => hook.result.current.onDecision(true));
    expect(decideMock).toHaveBeenCalledWith('req-1', true);
    expect(hook.result.current.card?.submitting).toBe('approve');

    // The response snapshot clears pending while the promise is still unwinding:
    // no premature "expired".
    hook.rerender({ state: clearedState(), sessionStopped: false });
    expect(hook.result.current.card?.status).toBe('pending');
    expect(hook.result.current.card?.submitting).toBe('approve');

    await act(async () => {
      resolveDecide('ok');
    });
    await waitFor(() => expect(hook.result.current.card?.status).toBe('approved'));
    expect(hook.result.current.card?.submitting).toBeNull();
  });

  it('reject: resolves to rejected in local memory even after the pending field clears', async () => {
    const { hook } = setup(async () => 'ok');
    act(() => hook.result.current.onDecision(false));
    await waitFor(() => expect(hook.result.current.card?.status).toBe('rejected'));
    expect(hook.result.current.card?.submitting).toBeNull();
  });

  it('pending cleared without a local decision → expired', () => {
    const { hook } = setup(async () => 'ok');
    expect(hook.result.current.card?.status).toBe('pending');
    hook.rerender({ state: clearedState(), sessionStopped: false });
    expect(hook.result.current.card?.status).toBe('expired');
  });

  it('sessionStopped marks a pending card expired and shows expired for a pending snapshot', () => {
    const { hook } = setup(async () => 'ok');
    hook.rerender({ state: pendingState(), sessionStopped: true });
    expect(hook.result.current.card?.status).toBe('expired');

    const fresh = setup(async () => 'ok', pendingState());
    fresh.hook.rerender({ state: pendingState(), sessionStopped: true });
    expect(fresh.hook.result.current.card?.status).toBe('expired');
  });

  it('400 (expired) result transitions the card to expired', async () => {
    const { hook } = setup(async () => 'expired');
    act(() => hook.result.current.onDecision(true));
    await waitFor(() => expect(hook.result.current.card?.status).toBe('expired'));
  });

  it('error result keeps pending + error=true; retry replays the last decision', async () => {
    const results: TeamLongRunDecisionResult[] = ['error', 'ok'];
    const { hook, decideMock } = setup(async () => results.shift() ?? 'ok');
    act(() => hook.result.current.onDecision(true));
    await waitFor(() => expect(hook.result.current.card?.error).toBe(true));
    expect(hook.result.current.card?.status).toBe('pending');
    expect(hook.result.current.card?.submitting).toBeNull();

    act(() => hook.result.current.onRetry());
    await waitFor(() => expect(hook.result.current.card?.status).toBe('approved'));
    expect(decideMock).toHaveBeenNthCalledWith(1, 'req-1', true);
    expect(decideMock).toHaveBeenNthCalledWith(2, 'req-1', true);
  });

  it('ignores a second decision while one is in flight', async () => {
    let resolveDecide: (result: TeamLongRunDecisionResult) => void = () => {};
    const { hook, decideMock } = setup(
      () =>
        new Promise<TeamLongRunDecisionResult>((resolve) => {
          resolveDecide = resolve;
        })
    );
    act(() => hook.result.current.onDecision(true));
    act(() => hook.result.current.onDecision(false));
    expect(decideMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveDecide('ok');
    });
  });

  it('captures the budget snapshot from the snapshot at request time (later settings changes do not alter the card)', () => {
    const { hook } = setup(async () => 'ok');
    hook.rerender({
      state: pendingState({ budget: { max_turns: 99, max_wall_clock_hours: 9, max_no_progress: 9 } }),
      sessionStopped: false,
    });
    expect(hook.result.current.card?.budget).toEqual(budget);
  });
});
