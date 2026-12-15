import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TTeam } from '@/common/types/team/teamTypes';
import {
  TEAM_LIST_IDLE_POLL_MS,
  TEAM_LIST_WORKING_POLL_MS,
  teamHasWorkingMember,
  teamListPollInterval,
  useAdaptiveTeamListPolling,
} from '@/renderer/pages/team/hooks/teamListPolling';

const team = (statuses: Array<'idle' | 'active'>): TTeam =>
  ({
    id: 'team-1',
    user_id: 'user-1',
    name: 'Team',
    workspace: '/tmp/team',
    workspace_mode: 'shared',
    leader_assistant_id: 'slot-1',
    created_at: 1,
    updated_at: 1,
    assistants: statuses.map((status, index) => ({
      slot_id: `slot-${index}`,
      conversation_id: `conv-${index}`,
      role: 'teammate',
      assistant_backend: 'claude',
      assistant_name: `Member ${index}`,
      status,
    })),
  }) as TTeam;

describe('team list polling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('recognises a working member in the snapshot', () => {
    expect(teamHasWorkingMember(team(['idle', 'active']))).toBe(true);
    expect(teamHasWorkingMember(team(['idle']))).toBe(false);
    expect(teamListPollInterval(true)).toBe(TEAM_LIST_WORKING_POLL_MS);
    expect(teamListPollInterval(false)).toBe(TEAM_LIST_IDLE_POLL_MS);
  });

  it('polls at the idle cadence and speeds up while a member works', async () => {
    const mutate = vi.fn(async () => undefined);
    const { rerender } = renderHook(
      ({ working }: { working: boolean }) => useAdaptiveTeamListPolling(working, mutate),
      {
        initialProps: { working: false },
      }
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(TEAM_LIST_IDLE_POLL_MS - 1);
    });
    expect(mutate).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(mutate).toHaveBeenCalledTimes(1);

    rerender({ working: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TEAM_LIST_WORKING_POLL_MS);
    });
    expect(mutate).toHaveBeenCalledTimes(2);
  });

  it('skips polling while hidden and refreshes immediately when visible', async () => {
    let hidden = false;
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => hidden,
    });
    const mutate = vi.fn(async () => undefined);
    renderHook(() => useAdaptiveTeamListPolling(false, mutate));

    hidden = true;
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TEAM_LIST_IDLE_POLL_MS * 2);
    });
    expect(mutate).not.toHaveBeenCalled();

    hidden = false;
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(mutate).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(TEAM_LIST_IDLE_POLL_MS);
    });
    expect(mutate).toHaveBeenCalledTimes(2);
  });
});
