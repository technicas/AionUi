/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * #4269：`setLeader` 只调一次 role 接口，成功后才 mutate 团队快照；409 直接抛出、
 * 不触发 mutate（因此 Leader tab 保持原样，没有乐观更新）。
 *
 * #4269: setLeader calls the role endpoint once and only mutates after success; a 409
 * rejects without mutating, so the leader tab stays as it was (no optimistic update).
 */

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TTeam } from '@/common/types/team/teamTypes';

const mocks = vi.hoisted(() => {
  const mutateTeam = vi.fn().mockResolvedValue(undefined);
  const setAgentRoleInvoke = vi.fn();
  const emitter = () => ({ on: () => () => {} });
  return {
    mutateTeam,
    setAgentRoleInvoke,
    ipcBridge: {
      team: {
        get: { invoke: vi.fn() },
        setAgentRole: { invoke: setAgentRoleInvoke },
        agentStatusChanged: emitter(),
        agentSpawned: emitter(),
        agentRemoved: emitter(),
        agentRenamed: emitter(),
        agentRuntimeStatusChanged: emitter(),
        sessionStatusChanged: emitter(),
        taskChanged: emitter(),
        sessionChanged: emitter(),
      },
      realtime: { reconnected: emitter() },
    },
  };
});

vi.mock('@/common', () => ({ ipcBridge: mocks.ipcBridge }));
vi.mock('swr', () => ({ default: () => ({ mutate: mocks.mutateTeam }) }));
vi.mock('@/renderer/hooks/agent/useAcpConfigOptions', () => ({ revalidateAcpConfigOptions: vi.fn() }));
vi.mock('@/renderer/pages/team/utils/removeTeamAssistantWithCronCleanup', () => ({
  removeTeamAssistantWithCronCleanup: vi.fn(),
}));

import { useTeamSession } from '@/renderer/pages/team/hooks/useTeamSession';
import { classifyLeaderSwapError, isLeaderSwapConflict } from '@/renderer/pages/team/hooks/teamLeaderErrors';
import { BackendHttpError } from '@/common/adapter/httpBridge';

const team = {
  id: 'team-1',
  name: 'Team',
  assistants: [
    { slot_id: 'lead', role: 'leader', status: 'idle', assistant_name: 'Lead', assistant_backend: 'claude' },
    { slot_id: 'worker', role: 'teammate', status: 'idle', assistant_name: 'Worker', assistant_backend: 'claude' },
  ],
} as unknown as TTeam;

const errorResponse = (status: number, code: string) =>
  new BackendHttpError({
    method: 'PATCH',
    path: '/api/teams/team-1/agents/worker/role',
    status,
    body: { success: false, error: code, code },
  });

const conflict = () => errorResponse(409, 'TEAM_RUN_ACTIVE');

describe('useTeamSession.setLeader (#4269)', () => {
  beforeEach(() => {
    mocks.mutateTeam.mockClear();
    mocks.setAgentRoleInvoke.mockReset();
  });

  it('calls the role endpoint once and refetches the team after success', async () => {
    mocks.setAgentRoleInvoke.mockResolvedValue(undefined);
    const { result } = renderHook(() => useTeamSession(team, 'ready'));

    await act(async () => {
      await result.current.setLeader('worker');
    });

    expect(mocks.setAgentRoleInvoke).toHaveBeenCalledTimes(1);
    expect(mocks.setAgentRoleInvoke).toHaveBeenCalledWith({ team_id: 'team-1', slot_id: 'worker', role: 'leader' });
    expect(mocks.mutateTeam).toHaveBeenCalledTimes(1);
  });

  it('deduplicates concurrent setLeader calls while a request is in flight', async () => {
    let resolveRequest: (() => void) | undefined;
    mocks.setAgentRoleInvoke.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveRequest = resolve;
        })
    );
    const { result } = renderHook(() => useTeamSession(team, 'ready'));

    let first: Promise<void>;
    let second: Promise<void>;
    act(() => {
      first = result.current.setLeader('worker');
      second = result.current.setLeader('worker');
    });
    expect(mocks.setAgentRoleInvoke).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRequest?.();
      await Promise.all([first!, second!]);
    });
    expect(mocks.mutateTeam).toHaveBeenCalledTimes(1);
  });

  it('does not refetch (and therefore keeps the old leader) when the backend rejects with 409', async () => {
    mocks.setAgentRoleInvoke.mockRejectedValue(conflict());
    const { result } = renderHook(() => useTeamSession(team, 'ready'));

    await act(async () => {
      await expect(result.current.setLeader('worker')).rejects.toBeInstanceOf(BackendHttpError);
    });

    expect(mocks.mutateTeam).not.toHaveBeenCalled();
  });

  it('classifies conflict responses as the busy case', () => {
    expect(isLeaderSwapConflict(conflict())).toBe(true);
    expect(isLeaderSwapConflict(new Error('network'))).toBe(false);
  });

  it('classifies the backend error codes used by #4269', () => {
    // Backend (AionCore ae1bb7f7): 409 TEAM_MEMBER_BUSY / TEAM_MEMBER_REMOVING.
    expect(classifyLeaderSwapError(errorResponse(409, 'TEAM_MEMBER_BUSY'))).toBe('busy');
    expect(classifyLeaderSwapError(errorResponse(409, 'TEAM_MEMBER_REMOVING'))).toBe('busy');
    // 400 TEAM_ALREADY_LEADER gets its own message instead of the generic failure.
    expect(classifyLeaderSwapError(errorResponse(400, 'TEAM_ALREADY_LEADER'))).toBe('alreadyLeader');
    expect(classifyLeaderSwapError(errorResponse(404, 'NOT_FOUND'))).toBe('failed');
    expect(classifyLeaderSwapError(new Error('network'))).toBe('failed');
  });

  it('does not refetch when the member is already the leader', async () => {
    mocks.setAgentRoleInvoke.mockRejectedValue(errorResponse(400, 'TEAM_ALREADY_LEADER'));
    const { result } = renderHook(() => useTeamSession(team, 'ready'));

    await act(async () => {
      await expect(result.current.setLeader('worker')).rejects.toMatchObject({ code: 'TEAM_ALREADY_LEADER' });
    });

    expect(mocks.mutateTeam).not.toHaveBeenCalled();
  });

  it('does not refetch when the member is busy or being removed', async () => {
    mocks.setAgentRoleInvoke.mockRejectedValue(errorResponse(409, 'TEAM_MEMBER_BUSY'));
    const { result } = renderHook(() => useTeamSession(team, 'ready'));

    await act(async () => {
      await expect(result.current.setLeader('worker')).rejects.toMatchObject({ status: 409 });
    });

    expect(mocks.mutateTeam).not.toHaveBeenCalled();
  });
});
