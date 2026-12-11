import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TTeam, TeamAssistant } from '@/common/types/team/teamTypes';
import { useTeamSession } from '@/renderer/pages/team/hooks/useTeamSession';

const { handlers, teamGetInvokeMock, realtimeChannel } = vi.hoisted(() => {
  const registered: Record<string, unknown> = {};
  const makeChannel = (name: string) => ({
    on: vi.fn((handler: unknown) => {
      registered[name] = handler;
      return vi.fn();
    }),
  });
  return {
    handlers: registered,
    teamGetInvokeMock: vi.fn(),
    realtimeChannel: makeChannel('realtime.reconnected'),
  };
});

vi.mock('@/renderer/hooks/agent/useAcpConfigOptions', () => ({
  revalidateAcpConfigOptions: vi.fn(),
}));

vi.mock('@/renderer/pages/conversation/utils/conversationCache', () => ({
  getConversationOrNull: vi.fn(),
}));

vi.mock('@/common', () => {
  const channel = (name: string) => ({
    on: vi.fn((handler: unknown) => {
      handlers[name] = handler;
      return vi.fn();
    }),
  });
  return {
    ipcBridge: {
      cron: { removeJob: { invoke: vi.fn() } },
      team: {
        get: { invoke: teamGetInvokeMock },
        addAgent: { invoke: vi.fn() },
        renameAgent: { invoke: vi.fn() },
        removeAgent: { invoke: vi.fn() },
        agentStatusChanged: channel('agentStatusChanged'),
        agentSpawned: channel('agentSpawned'),
        agentRemoved: channel('agentRemoved'),
        agentRenamed: channel('agentRenamed'),
        agentRuntimeStatusChanged: channel('agentRuntimeStatusChanged'),
        sessionStatusChanged: channel('sessionStatusChanged'),
        taskChanged: channel('taskChanged'),
        sessionChanged: channel('sessionChanged'),
      },
      realtime: { reconnected: realtimeChannel },
    },
  };
});

describe('useTeamSession status map (P5-186)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(handlers)) delete handlers[key];
    teamGetInvokeMock.mockResolvedValue(team());
  });

  it('seeds an active badge from the REST snapshot on mount', () => {
    const currentTeam = team({ status: 'active', status_from_backend: true });
    const { result } = renderHook(() => useTeamSession(currentTeam));

    expect(result.current.statusMap.get('member-slot')?.status).toBe('active');
  });

  it('lets a realtime status event override the REST value', () => {
    // A stable snapshot reference, as SWR hands one to the page between updates.
    const currentTeam = team({ status: 'active', status_from_backend: true });
    const { result } = renderHook(() => useTeamSession(currentTeam));
    const handler = handlers.agentStatusChanged as (event: Record<string, unknown>) => void;

    act(() => {
      handler({ team_id: 'team-1', slot_id: 'member-slot', status: 'idle' });
    });
    expect(result.current.statusMap.get('member-slot')?.status).toBe('idle');

    act(() => {
      handler({ team_id: 'team-1', slot_id: 'member-slot', status: 'working' });
    });
    expect(result.current.statusMap.get('member-slot')?.status).toBe('active');
  });

  it('does not let a snapshot without a backend status overwrite a newer WS value', () => {
    const { result, rerender } = renderHook(({ currentTeam }) => useTeamSession(currentTeam), {
      initialProps: { currentTeam: team({ status: 'idle', status_from_backend: false }) },
    });
    const handler = handlers.agentStatusChanged as (event: Record<string, unknown>) => void;

    act(() => {
      handler({ team_id: 'team-1', slot_id: 'member-slot', status: 'working' });
    });
    expect(result.current.statusMap.get('member-slot')?.status).toBe('active');

    // A revalidation whose members still carry no status must not reset the dot.
    rerender({ currentTeam: team({ status: 'idle', status_from_backend: false }) });
    expect(result.current.statusMap.get('member-slot')?.status).toBe('active');
  });

  it('re-seeds from a backend status that arrives with a later snapshot', () => {
    const { result, rerender } = renderHook(({ currentTeam }) => useTeamSession(currentTeam), {
      initialProps: { currentTeam: team({ status: 'idle', status_from_backend: false }) },
    });

    rerender({ currentTeam: team({ status: 'active', status_from_backend: true }) });

    expect(result.current.statusMap.get('member-slot')?.status).toBe('active');
  });

  it('refetches the team when realtime reconnects', async () => {
    renderHook(() => useTeamSession(team()));
    const handler = handlers['realtime.reconnected'] as (() => void) | undefined;
    expect(handler).toBeTypeOf('function');

    const callsBefore = teamGetInvokeMock.mock.calls.length;
    act(() => {
      handler?.();
    });

    await waitFor(() => expect(teamGetInvokeMock.mock.calls.length).toBeGreaterThan(callsBefore));
  });
});

function team(overrides: Partial<TeamAssistant> = {}): TTeam {
  return {
    id: 'team-1',
    user_id: 'user-1',
    name: 'Status Team',
    workspace: '/tmp/team',
    workspace_mode: 'shared',
    leader_assistant_id: 'leader-assistant',
    created_at: 1,
    updated_at: 1,
    assistants: [
      {
        slot_id: 'member-slot',
        conversation_id: 'member-conv',
        role: 'teammate',
        assistant_backend: 'codex',
        assistant_name: 'Member',
        status: 'idle',
        context_reset: { supported: false, availability: 'unavailable' },
        ...overrides,
      },
    ],
  } as TTeam;
}
