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
import type { TTeam, TeamAssistant } from '@/common/types/team/teamTypes';

const mocks = vi.hoisted(() => {
  const mutateTeam = vi.fn().mockResolvedValue(undefined);
  const setAgentRoleInvoke = vi.fn();
  const updateAgentRulesInvoke = vi.fn();
  const handlers: Record<string, (event: unknown) => void> = {};
  const emitter = (name: string) => ({
    on: (handler: (event: unknown) => void) => {
      handlers[name] = handler;
      return () => {};
    },
  });
  return {
    mutateTeam,
    setAgentRoleInvoke,
    updateAgentRulesInvoke,
    handlers,
    ipcBridge: {
      team: {
        get: { invoke: vi.fn() },
        setAgentRole: { invoke: setAgentRoleInvoke },
        updateAgentRules: { invoke: updateAgentRulesInvoke },
        agentStatusChanged: emitter('agentStatusChanged'),
        agentSpawned: emitter('agentSpawned'),
        agentRemoved: emitter('agentRemoved'),
        agentRenamed: emitter('agentRenamed'),
        agentRuntimeStatusChanged: emitter('agentRuntimeStatusChanged'),
        sessionStatusChanged: emitter('sessionStatusChanged'),
        taskChanged: emitter('taskChanged'),
        sessionChanged: emitter('sessionChanged'),
        assistantRulesUpdated: emitter('assistantRulesUpdated'),
      },
      realtime: { reconnected: emitter('reconnected') },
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

const assistant = (overrides: Partial<TeamAssistant> = {}): TeamAssistant =>
  ({
    slot_id: 'worker',
    conversation_id: 'conv-worker',
    role: 'teammate',
    assistant_backend: 'claude',
    assistant_name: 'Worker',
    status: 'idle',
    context_reset: { supported: true, availability: 'ready' },
    ...overrides,
  }) as TeamAssistant;

const cachedTeam = (): TTeam =>
  ({
    id: 'team-1',
    user_id: 'user-1',
    name: 'Team',
    workspace: '/tmp/team',
    workspace_mode: 'shared',
    leader_assistant_id: 'lead',
    created_at: 1,
    updated_at: 1,
    assistants: [
      assistant({ slot_id: 'lead', conversation_id: 'conv-lead', role: 'leader', assistant_name: 'Lead' }),
      assistant(),
    ],
  }) as TTeam;

type MutateUpdater = (current: TTeam) => TTeam;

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

describe('useTeamSession agentSpawned cache upsert (P5-1550)', () => {
  beforeEach(() => {
    mocks.mutateTeam.mockClear();
    mocks.setAgentRoleInvoke.mockReset();
    for (const key of Object.keys(mocks.handlers)) delete mocks.handlers[key];
  });

  const emitSpawned = (payload: unknown) => {
    act(() => {
      mocks.handlers.agentSpawned?.(payload);
    });
  };

  it('upserts spawned assistants into the SWR cache and refetches only for new slots', () => {
    renderHook(() => useTeamSession(team, 'ready'));
    const spawned = assistant({ role: 'leader', assistant_name: 'Worker (lead)' });

    emitSpawned({ team_id: 'team-1', assistant: spawned });

    expect(mocks.mutateTeam).toHaveBeenCalledTimes(1);
    const [updater, options] = mocks.mutateTeam.mock.calls[0] as [MutateUpdater, { revalidate: boolean }];
    expect(options).toEqual({ revalidate: false });
    const before = cachedTeam();
    const after = updater(before);
    expect(after.assistants).toHaveLength(2);
    expect(after.assistants[1]).toMatchObject(spawned);
    expect(after.assistants[0]).toBe(before.assistants[0]);

    // An unknown slot is appended instead of replacing anyone, then refetched once for enrichment.
    const extra = assistant({ slot_id: 'new-slot', conversation_id: 'conv-new', assistant_name: 'New' });
    emitSpawned({ team_id: 'team-1', assistant: extra });
    expect(mocks.mutateTeam).toHaveBeenCalledTimes(3);
    const [appendUpdater, appendOptions] = mocks.mutateTeam.mock.calls[1] as [MutateUpdater, { revalidate: boolean }];
    expect(appendOptions).toEqual({ revalidate: false });
    const appended = appendUpdater({ ...before, assistants: [before.assistants[0]] });
    expect(appended.assistants.map((item) => item.slot_id)).toEqual(['lead', 'new-slot']);
    expect(appended.assistants[1]).toMatchObject(extra);
    expect(mocks.mutateTeam.mock.calls[2]).toEqual([]);
  });

  it('keeps the enriched context_reset/icon when a raw event updates an existing slot (P5-1551 P2-1)', () => {
    renderHook(() => useTeamSession(team, 'ready'));
    const enrichedWorker = assistant({
      icon: '/api/assets/logos/claude.svg',
      context_reset: { supported: true, availability: 'ready' },
      pending_confirmations: 2,
      status: 'active',
      status_from_backend: true,
      skills: [{ name: 'team-skill', source: 'team' }],
    });
    const enrichedTeam = {
      ...cachedTeam(),
      assistants: [cachedTeam().assistants[0], enrichedWorker],
    } as TTeam;

    emitSpawned({
      team_id: 'team-1',
      assistant: {
        slot_id: 'worker',
        conversation_id: 'conv-worker',
        role: 'lead',
        assistant_backend: 'claude',
        name: 'Worker Raw',
        backend: 'claude',
        model: '',
        pending_confirmations: 0,
        context_reset: { supported: false, availability: 'unsupported' },
      },
    });

    const [updater, options] = mocks.mutateTeam.mock.calls[0] as [MutateUpdater, { revalidate: boolean }];
    expect(options).toEqual({ revalidate: false });
    const after = updater(enrichedTeam);
    const updated = after.assistants.find((item) => item.slot_id === 'worker')!;
    expect(updated).toMatchObject({
      slot_id: 'worker',
      role: 'leader',
      assistant_name: 'Worker Raw',
      icon: '/api/assets/logos/claude.svg',
      context_reset: { supported: true, availability: 'ready' },
      pending_confirmations: 2,
      status: 'active',
      status_from_backend: true,
      skills: [{ name: 'team-skill', source: 'team' }],
    });
    // The existing slot is known, so no extra refetch is scheduled.
    expect(mocks.mutateTeam).toHaveBeenCalledTimes(1);
  });

  it('refetches once after appending a brand-new spawned slot (enrichment) and not again for repeats', () => {
    renderHook(() => useTeamSession(team, 'ready'));
    const fresh = {
      slot_id: 'new-slot',
      conversation_id: 'conv-new',
      role: 'teammate',
      assistant_backend: 'claude',
      name: 'New Member',
      backend: 'claude',
      model: '',
      context_reset: { supported: false, availability: 'unsupported' },
    };

    emitSpawned({ team_id: 'team-1', assistant: fresh });
    expect(mocks.mutateTeam).toHaveBeenCalledTimes(2);
    const patchCalls = mocks.mutateTeam.mock.calls.filter(
      (args) => (args[1] as { revalidate?: boolean } | undefined)?.revalidate === false
    );
    const refetchCalls = mocks.mutateTeam.mock.calls.filter(
      (args) => (args[1] as { revalidate?: boolean } | undefined)?.revalidate !== false
    );
    expect(patchCalls).toHaveLength(1);
    expect(refetchCalls).toEqual([[]]);
    const [updater] = patchCalls[0] as [MutateUpdater];
    expect(updater(cachedTeam()).assistants.map((item) => item.slot_id)).toEqual(['lead', 'worker', 'new-slot']);

    // Repeating the frame for the same new slot is now a known slot: patch only.
    emitSpawned({ team_id: 'team-1', assistant: fresh });
    expect(mocks.mutateTeam).toHaveBeenCalledTimes(3);
    expect(mocks.mutateTeam.mock.calls[2]).not.toEqual([]);
  });

  it('maps the raw backend agentSpawned shape (role "lead", omitted status) before caching', () => {
    renderHook(() => useTeamSession(team, 'ready'));
    emitSpawned({
      team_id: 'team-1',
      assistant: {
        slot_id: 'worker',
        conversation_id: 'conv-worker',
        role: 'lead',
        assistant_backend: 'claude',
        name: 'Worker Raw',
        backend: 'claude',
        model: '',
        context_reset: { supported: false, availability: 'unsupported' },
      },
    });
    const [updater] = mocks.mutateTeam.mock.calls[0] as [MutateUpdater];
    const after = updater(cachedTeam());
    expect(after.assistants[1]).toMatchObject({
      slot_id: 'worker',
      role: 'leader',
      assistant_name: 'Worker Raw',
      status_from_backend: false,
    });
    // The omitted status keeps the previously known badge status.
    expect(after.assistants[1].status).toBe('idle');
  });

  it('leader swap patches both rows via events and refetches only once from setLeader', async () => {
    mocks.setAgentRoleInvoke.mockResolvedValue(undefined);
    const { result } = renderHook(() => useTeamSession(team, 'ready'));
    const promoted = assistant({ slot_id: 'worker', role: 'leader' });
    const demoted = assistant({
      slot_id: 'lead',
      conversation_id: 'conv-lead',
      role: 'teammate',
      assistant_name: 'Lead',
    });

    emitSpawned({ team_id: 'team-1', assistant: promoted });
    emitSpawned({ team_id: 'team-1', assistant: demoted });
    const refetchesBeforeSwap = mocks.mutateTeam.mock.calls.filter(
      (args) => (args[1] as { revalidate?: boolean } | undefined)?.revalidate !== false
    );
    expect(refetchesBeforeSwap).toEqual([]);
    await act(async () => {
      await result.current.setLeader('worker');
    });

    const patchCalls = mocks.mutateTeam.mock.calls.filter(
      (args) => (args[1] as { revalidate?: boolean } | undefined)?.revalidate === false
    );
    const refetchCalls = mocks.mutateTeam.mock.calls.filter(
      (args) => (args[1] as { revalidate?: boolean } | undefined)?.revalidate !== false
    );
    expect(patchCalls).toHaveLength(2);
    expect(refetchCalls).toHaveLength(1);
    expect(refetchCalls[0]).toEqual([]);

    let current = cachedTeam();
    for (const [updater] of patchCalls) current = (updater as MutateUpdater)(current);
    expect(current.assistants.find((item) => item.slot_id === 'worker')?.role).toBe('leader');
    expect(current.assistants.find((item) => item.slot_id === 'lead')?.role).toBe('teammate');
  });

  it('falls back to a refetch for malformed agentSpawned payloads and ignores other teams', () => {
    renderHook(() => useTeamSession(team, 'ready'));

    emitSpawned({ team_id: 'team-other', assistant: assistant() });
    expect(mocks.mutateTeam).not.toHaveBeenCalled();

    emitSpawned({ team_id: 'team-1' });
    emitSpawned({ team_id: 'team-1', assistant: { slot_id: 'worker' } });

    expect(mocks.mutateTeam).toHaveBeenCalledTimes(2);
    for (const call of mocks.mutateTeam.mock.calls) {
      expect(call).toEqual([]);
    }
  });
});

describe('useTeamSession member rules (P5-1572)', () => {
  beforeEach(() => {
    mocks.mutateTeam.mockClear();
    mocks.updateAgentRulesInvoke.mockReset();
    for (const key of Object.keys(mocks.handlers)) delete mocks.handlers[key];
  });

  it('updateAssistantRules sends the rules PATCH and refetches the team once', async () => {
    mocks.updateAgentRulesInvoke.mockResolvedValue(undefined);
    const { result } = renderHook(() => useTeamSession(team, 'ready'));

    await act(async () => {
      await result.current.updateAssistantRules('worker', 'Only review pull requests');
    });

    expect(mocks.updateAgentRulesInvoke).toHaveBeenCalledTimes(1);
    expect(mocks.updateAgentRulesInvoke).toHaveBeenCalledWith({
      team_id: 'team-1',
      slot_id: 'worker',
      rules: 'Only review pull requests',
    });
    expect(mocks.mutateTeam).toHaveBeenCalledTimes(1);
    expect(mocks.mutateTeam.mock.calls[0]).toEqual([]);
  });

  it('updateAssistantRules rejects without refetching when the backend call fails', async () => {
    mocks.updateAgentRulesInvoke.mockRejectedValue(new Error('member has no assistant bound'));
    const { result } = renderHook(() => useTeamSession(team, 'ready'));

    await act(async () => {
      await expect(result.current.updateAssistantRules('worker', 'Rule X')).rejects.toThrow(
        'member has no assistant bound'
      );
    });

    expect(mocks.mutateTeam).not.toHaveBeenCalled();
  });

  it('refetches the team when assistantRulesUpdated arrives for this team only', () => {
    renderHook(() => useTeamSession(team, 'ready'));

    act(() => {
      mocks.handlers.assistantRulesUpdated?.({
        team_id: 'team-other',
        assistant_id: 'asst-1',
        updated_at: 1,
        members: [{ slot_id: 'worker', conversation_id: 'conv-worker', status: 'pending_next_turn' }],
      });
    });
    expect(mocks.mutateTeam).not.toHaveBeenCalled();

    act(() => {
      mocks.handlers.assistantRulesUpdated?.({
        team_id: 'team-1',
        assistant_id: 'asst-1',
        updated_at: 2,
        members: [{ slot_id: 'worker', conversation_id: 'conv-worker', status: 'pending_next_turn' }],
      });
    });
    expect(mocks.mutateTeam).toHaveBeenCalledTimes(1);
    expect(mocks.mutateTeam.mock.calls[0]).toEqual([]);
  });
});
