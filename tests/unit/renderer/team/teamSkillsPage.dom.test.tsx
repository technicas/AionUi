/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TTeam, TeamAssistant } from '@/common/types/team/teamTypes';
import { BackendHttpError } from '@/common/adapter/httpBridge';

const LOCALES_DIR = path.resolve(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');
const flatten = (
  obj: Record<string, unknown>,
  prefix = '',
  out: Record<string, string> = {}
): Record<string, string> => {
  for (const [key, value] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value))
      flatten(value as Record<string, unknown>, full, out);
    else out[full] = String(value);
  }
  return out;
};
const readLocale = (module: string): Record<string, string> =>
  flatten(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'en-US', `${module}.json`), 'utf-8')) as Record<string, unknown>
  );
const TABLES: Record<string, Record<string, string>> = { team: readLocale('team'), common: readLocale('common') };

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const [moduleName, ...rest] = key.split('.');
      const field = rest.join('.');
      const template =
        (options?.count === 1 ? TABLES[moduleName]?.[`${field}_one`] : undefined) ??
        TABLES[moduleName]?.[field] ??
        (options?.defaultValue as string) ??
        key;
      return template.replace(/\{\{(\w+)\}\}/g, (_m, name: string) =>
        options?.[name] !== undefined ? String(options[name]) : m
      );
    },
    i18n: { language: 'en-US' },
  }),
}));

const messageMocks = vi.hoisted(() => ({ success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() }));
vi.mock('@arco-design/web-react', async () => {
  const actual = await vi.importActual<typeof import('@arco-design/web-react')>('@arco-design/web-react');
  return {
    ...actual,
    Message: Object.assign(messageMocks, { useMessage: () => [null, null] }),
    Modal: Object.assign(actual.Modal, { confirm: vi.fn() }),
  };
});

const state = vi.hoisted(() => {
  const handlers: Record<string, Array<(event: unknown) => void>> = {};
  const channel = (name: string) => ({
    on: vi.fn((handler: (event: unknown) => void) => {
      handlers[name] = [...(handlers[name] ?? []), handler];
      return vi.fn();
    }),
  });
  return {
    handlers,
    channel,
    listSkillRequests: vi.fn(),
    decideSkillRequest: vi.fn(),
    listSkills: vi.fn(),
    setAgentSkills: vi.fn(),
    removeTaskSkill: vi.fn(),
    mutateTeam: vi.fn(),
    activityProps: null as null | Record<string, unknown>,
    conversations: {} as Record<string, unknown>,
  };
});

vi.mock('@/common', () => ({
  ipcBridge: {
    team: {
      get: { invoke: vi.fn() },
      renameTeam: { invoke: vi.fn() },
      addAgent: { invoke: vi.fn() },
      removeAgent: { invoke: vi.fn() },
      attachAgent: { invoke: vi.fn(async () => undefined) },
      resetAgentContext: { invoke: vi.fn() },
      pauseSlotWork: { invoke: vi.fn() },
      getRunState: { invoke: vi.fn(async () => ({ session_generation: null, active_run: null, slot_work: [] })) },
      activeLease: { invoke: vi.fn(async () => ({ renewed_count: 2 })) },
      ensureSession: { invoke: vi.fn(async () => undefined) },
      listSkillRequests: { invoke: (...a: unknown[]) => state.listSkillRequests(...a) },
      decideSkillRequest: { invoke: (...a: unknown[]) => state.decideSkillRequest(...a) },
      listSkills: { invoke: (...a: unknown[]) => state.listSkills(...a) },
      setAgentSkills: { invoke: (...a: unknown[]) => state.setAgentSkills(...a) },
      removeTaskSkill: { invoke: (...a: unknown[]) => state.removeTaskSkill(...a) },
      skillRequestChanged: state.channel('skillRequestChanged'),
      agentSkillsChanged: state.channel('agentSkillsChanged'),
      agentStatusChanged: state.channel('agentStatusChanged'),
      agentSpawned: state.channel('agentSpawned'),
      agentRemoved: state.channel('agentRemoved'),
      agentRenamed: state.channel('agentRenamed'),
      agentRuntimeStatusChanged: state.channel('agentRuntimeStatusChanged'),
      sessionStatusChanged: state.channel('sessionStatusChanged'),
      taskChanged: state.channel('taskChanged'),
      sessionChanged: state.channel('sessionChanged'),
      runAccepted: state.channel('runAccepted'),
      runStarted: state.channel('runStarted'),
      runUpdated: state.channel('runUpdated'),
      runCompleted: state.channel('runCompleted'),
      runCancelled: state.channel('runCancelled'),
      runFailed: state.channel('runFailed'),
      childTurnStarted: state.channel('childTurnStarted'),
      childTurnSteered: state.channel('childTurnSteered'),
      childTurnCompleted: state.channel('childTurnCompleted'),
      childTurnCancelled: state.channel('childTurnCancelled'),
      slotWorkChanged: state.channel('slotWorkChanged'),
      listChanged: state.channel('listChanged'),
    },
    cron: { removeJob: { invoke: vi.fn() } },
    assistant: { list: { invoke: vi.fn(async () => []) } },
    conversation: {
      listChanged: state.channel('conversationListChanged'),
      confirmation: {
        list: { invoke: vi.fn(async () => []) },
        add: state.channel('confirmationAdd'),
        remove: state.channel('confirmationRemove'),
      },
    },
    realtime: { reconnected: state.channel('reconnected') },
  },
}));

vi.mock('@/renderer/hooks/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));
vi.mock('@/renderer/hooks/context/LayoutContext', () => ({ useLayoutContext: () => ({ isMobile: false }) }));
vi.mock('@/renderer/pages/conversation/Preview/context/PreviewContext', () => ({
  usePreviewContext: () => ({ closePreview: () => {}, closePreviewIfScopeChanged: () => {}, openPreview: vi.fn() }),
}));
vi.mock('@/renderer/pages/conversation/utils/conversationCache', () => ({
  getConversationOrNull: vi.fn(async (id: string) => state.conversations[id] ?? null),
}));
vi.mock('@/renderer/pages/conversation/components/ChatLayout', () => ({
  __esModule: true,
  default: ({
    children,
    tabsSlot,
    headerExtra,
  }: {
    children: React.ReactNode;
    tabsSlot?: React.ReactNode;
    headerExtra?: React.ReactNode;
  }) => (
    <div>
      <div data-testid='captured-header-extra'>{headerExtra}</div>
      <div data-testid='captured-tabs-slot'>{tabsSlot}</div>
      <div>{children}</div>
    </div>
  ),
}));
vi.mock('@renderer/pages/conversation/components/ChatSlider.tsx', () => ({ __esModule: true, default: () => <div /> }));
vi.mock('@/renderer/pages/cron', () => ({ CronJobManager: () => <div /> }));
vi.mock('@/renderer/pages/team/components/TeamChatView', () => ({ __esModule: true, default: () => <div /> }));
vi.mock('@/renderer/pages/team/activity/TeamActivityView', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    state.activityProps = props;
    const onRemove = props.onRemoveTaskSkill as ((taskId: string, skill: string) => Promise<void>) | undefined;
    return (
      <button data-testid='mock-remove-task-skill' onClick={() => void onRemove?.('tk1', 'cron')}>
        remove task skill
      </button>
    );
  },
}));
vi.mock('@/renderer/pages/team/hooks/useTeamWarmup', () => ({
  useTeamWarmup: () => ({ phase: 'ready', runtimeStatus: new Map(), retry: vi.fn() }),
}));
vi.mock('@/renderer/pages/team/hooks/useTeamViewMode', () => ({
  useTeamViewMode: () => ['board', vi.fn()],
}));
vi.mock('@/renderer/pages/team/hooks/useTeamRunView', () => ({
  useTeamRunView: () => ({
    state: { slotWorkBySlot: {}, sessionStopped: false, activeRun: undefined, childTurnsBySlot: {} },
    applyAck: vi.fn(),
    applyLocalPause: vi.fn(),
    reconcile: vi.fn(),
  }),
}));
vi.mock('@/renderer/pages/team/hooks/useTeamSession', () => ({
  useTeamSession: () => ({
    statusMap: new Map(),
    membershipMutationBusy: false,
    addAssistant: vi.fn(),
    renameAssistant: vi.fn(),
    removeAssistant: vi.fn(),
    setLeader: vi.fn(),
    mutateTeam: (...a: unknown[]) => state.mutateTeam(...a),
  }),
}));
vi.mock('@/renderer/pages/team/hooks/useTeamAssistantRulesStatus', () => ({
  useTeamAssistantRulesStatus: () => new Map(),
}));
vi.mock('@/renderer/pages/team/hooks/useTeamPendingPermissions', () => ({
  useTeamPendingPermissions: () => ({ pendingCounts: {} }),
}));

import TeamPage from '@/renderer/pages/team/TeamPage';

const assistant = (slot: string, name: string, role: 'leader' | 'teammate'): TeamAssistant => ({
  slot_id: slot,
  conversation_id: `${slot}-conv`,
  role,
  assistant_backend: 'claude',
  assistant_name: name,
  status: 'idle',
  context_reset: { supported: true, availability: 'ready' },
});

const team = (): TTeam => ({
  id: 't1',
  user_id: 'user-1',
  name: 'Team',
  workspace: '',
  workspace_mode: 'shared',
  leader_assistant_id: 'lead',
  assistants: [assistant('lead', 'Lead', 'leader'), assistant('w1', 'Worker', 'teammate')],
  created_at: 1,
  updated_at: 1,
});

const renderPage = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    </SWRConfig>
  );

const emit = async (channel: string, event: unknown) => {
  await act(async () => {
    for (const handler of state.handlers[channel] ?? []) handler(event);
  });
};

beforeEach(() => {
  Object.values(state.handlers).forEach((list) => list.splice(0));
  messageMocks.success.mockClear();
  messageMocks.info.mockClear();
  messageMocks.error.mockClear();
  state.activityProps = null;
  state.listSkillRequests.mockReset().mockResolvedValue({
    requests: [
      {
        id: 'r1',
        team_id: 't1',
        requester_slot_id: 'w1',
        skills: ['cron'],
        status: 'pending',
        created_at: 1,
      },
    ],
    pending_count: 1,
  });
  state.decideSkillRequest.mockReset();
  state.listSkills.mockReset().mockResolvedValue({ skills: [{ name: 'cron', description: 'Run cron jobs' }] });
  state.setAgentSkills.mockReset().mockResolvedValue([{ name: 'pdf', source: 'assistant_default' }]);
  state.removeTaskSkill.mockReset().mockResolvedValue({
    id: 'tk1',
    team_id: 't1',
    subject: 's',
    status: 'pending',
    blocked_by: [],
    blocks: [],
    created_at: 1,
    updated_at: 1,
  });
  state.mutateTeam.mockReset().mockResolvedValue(undefined);
  state.conversations = {
    'lead-conv': { id: 'lead-conv', extra: { workspace: '/w', skills: ['pdf'] } },
    'w1-conv': {
      id: 'w1-conv',
      extra: { workspace: '/w', skills: ['cron', 'pdf'], team_assigned_skills: ['cron'] },
    },
  };
  localStorage.clear();
});

afterEach(() => cleanup());

describe('TeamPage skills wiring (REQ-036)', () => {
  it('renders the header skills chip + pending requests entry from real member skills and pending list', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId('team-skill-requests-btn')).toBeInTheDocument());
    expect(screen.getByTestId('team-skill-requests-btn').textContent).toContain('1');
  });

  it('shows the active member skills chip and updates it from team.agentSkillsChanged', async () => {
    renderPage();
    // Active slot defaults to the leader (skills: ['pdf'] only — no team skill).
    await waitFor(() => expect(screen.getByTestId('member-skills-chip')).toBeInTheDocument());
    expect(screen.getByTestId('member-skills-chip').getAttribute('aria-label')).toBe('View skills of Lead (1)');

    await emit('agentSkillsChanged', {
      team_id: 't1',
      slot_id: 'lead',
      conversation_id: 'lead-conv',
      skills: ['cron', 'again', 'pdf'],
      assigned_skills: ['cron', 'again'],
      actor_kind: 'user',
    });
    await waitFor(() =>
      expect(screen.getByTestId('member-skills-chip').getAttribute('aria-label')).toBe(
        'View skills of Lead (3, 2 team-assigned)'
      )
    );
  });

  it('passes task-skill removal + catalog props to TeamActivityView and invokes removeTaskSkill', async () => {
    renderPage();
    await waitFor(() => expect(state.activityProps).not.toBeNull());
    expect(state.activityProps?.canManageSkills).toBe(true);
    await waitFor(() =>
      expect(state.activityProps?.skillCatalog).toEqual([{ name: 'cron', description: 'Run cron jobs' }])
    );
    fireEvent.click(screen.getByTestId('mock-remove-task-skill'));
    await waitFor(() =>
      expect(state.removeTaskSkill).toHaveBeenCalledWith({ team_id: 't1', task_id: 'tk1', skill: 'cron' })
    );
  });

  it('removes a member team skill through setAgentSkills and updates the chip from the response', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId('member-skills-chip')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('team-tab-w1'));
    await waitFor(() =>
      expect(screen.getByTestId('member-skills-chip').getAttribute('aria-label')).toBe(
        'View skills of Worker (2, 1 team-assigned)'
      )
    );
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    fireEvent.click(screen.getByTestId('member-skill-remove-cron'));
    await waitFor(() => expect(document.querySelector('.arco-popconfirm')).not.toBeNull());
    const buttons = [...document.querySelectorAll('.arco-popconfirm button')] as HTMLButtonElement[];
    const ok = buttons.find((b) => b.className.includes('arco-btn-primary')) ?? buttons[buttons.length - 1];
    fireEvent.click(ok);
    await waitFor(() =>
      expect(state.setAgentSkills).toHaveBeenCalledWith({ team_id: 't1', slot_id: 'w1', remove: ['cron'] })
    );
    await waitFor(() =>
      expect(screen.getByTestId('member-skills-chip').getAttribute('aria-label')).toBe('View skills of Worker (1)')
    );
    expect(messageMocks.success).toHaveBeenCalledWith('Removed team skill cron; it takes effect next turn');
    expect(state.mutateTeam).toHaveBeenCalled();
  });

  it('assigns a skill to the active member from the skills chip modal and sends only add', async () => {
    state.listSkills.mockResolvedValue({
      skills: [
        { name: 'cron', description: 'Run cron jobs' },
        { name: 'again', description: 'Do it again' },
      ],
    });
    state.setAgentSkills.mockResolvedValue([
      { name: 'again', source: 'team' },
      { name: 'cron', source: 'team' },
      { name: 'pdf', source: 'assistant_default' },
    ]);
    renderPage();
    await waitFor(() => expect(screen.getByTestId('member-skills-chip')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('team-tab-w1'));
    await waitFor(() =>
      expect(screen.getByTestId('member-skills-chip').getAttribute('aria-label')).toBe(
        'View skills of Worker (2, 1 team-assigned)'
      )
    );
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    fireEvent.click(screen.getByTestId('member-skills-add'));

    await screen.findByTestId('member-skill-assign-modal');
    expect(screen.getByText('Add skills to Worker')).toBeInTheDocument();
    const option = await screen.findByTestId('member-skill-assign-option-again');
    fireEvent.click(option.querySelector('input[type="checkbox"]') as HTMLInputElement);
    await act(async () => {
      fireEvent.click(screen.getByTestId('member-skill-assign-confirm'));
    });

    await waitFor(() => expect(state.setAgentSkills).toHaveBeenCalledTimes(1));
    const body = state.setAgentSkills.mock.calls[0][0] as Record<string, unknown>;
    expect(body).toEqual({ team_id: 't1', slot_id: 'w1', add: ['again'] });
    expect('remove' in body).toBe(false);
    await waitFor(() =>
      expect(screen.getByTestId('member-skills-chip').getAttribute('aria-label')).toBe(
        'View skills of Worker (3, 2 team-assigned)'
      )
    );
    await waitFor(() => expect(screen.queryByTestId('member-skill-assign-modal')).toBeNull());
    expect(state.mutateTeam).toHaveBeenCalled();
    expect(messageMocks.success).toHaveBeenCalledWith('Added 1 skill; it takes effect next turn');
  });

  it('keeps the assignment modal open with a retry when the request fails, then closes on retry success', async () => {
    state.listSkills.mockResolvedValue({ skills: [{ name: 'again', description: 'Do it again' }] });
    state.setAgentSkills
      .mockRejectedValueOnce(
        new BackendHttpError({
          method: 'POST',
          path: '/api/teams/t1/agent-skills',
          status: 500,
          body: { code: 'INTERNAL', error: 'boom' },
        })
      )
      .mockResolvedValueOnce([
        { name: 'again', source: 'team' },
        { name: 'cron', source: 'team' },
        { name: 'pdf', source: 'assistant_default' },
      ]);
    renderPage();
    await waitFor(() => expect(screen.getByTestId('member-skills-chip')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('team-tab-w1'));
    await waitFor(() =>
      expect(screen.getByTestId('member-skills-chip').getAttribute('aria-label')).toBe(
        'View skills of Worker (2, 1 team-assigned)'
      )
    );
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    fireEvent.click(screen.getByTestId('member-skills-add'));
    await screen.findByTestId('member-skill-assign-modal');
    fireEvent.click(
      (await screen.findByTestId('member-skill-assign-option-again')).querySelector(
        'input[type="checkbox"]'
      ) as HTMLInputElement
    );
    await act(async () => {
      fireEvent.click(screen.getByTestId('member-skill-assign-confirm'));
    });
    expect(await screen.findByTestId('member-skill-assign-error')).toHaveTextContent(
      'Failed to add skills. Please retry.'
    );
    expect(screen.getByTestId('member-skill-assign-modal')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId('member-skill-assign-retry'));
    });
    await waitFor(() => expect(state.setAgentSkills).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId('member-skill-assign-modal')).toBeNull());
  });

  it('revalidates the skill catalog when a stale assignment error refreshes the team list (P5-1802)', async () => {
    state.listSkills.mockResolvedValue({
      skills: [
        { name: 'cron', description: 'Run cron jobs' },
        { name: 'again', description: 'Do it again' },
      ],
    });
    state.setAgentSkills.mockRejectedValueOnce(
      new BackendHttpError({
        method: 'POST',
        path: '/api/teams/t1/agent-skills',
        status: 409,
        body: { code: 'CONFLICT', error: 'member changed' },
      })
    );
    renderPage();
    await waitFor(() => expect(screen.getByTestId('member-skills-chip')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('team-tab-w1'));
    await waitFor(() =>
      expect(screen.getByTestId('member-skills-chip').getAttribute('aria-label')).toBe(
        'View skills of Worker (2, 1 team-assigned)'
      )
    );
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    fireEvent.click(screen.getByTestId('member-skills-add'));
    await screen.findByTestId('member-skill-assign-modal');
    const option = await screen.findByTestId('member-skill-assign-option-again');
    const callsBefore = state.listSkills.mock.calls.length;
    expect(callsBefore).toBeGreaterThan(0);
    fireEvent.click(option.querySelector('input[type="checkbox"]') as HTMLInputElement);
    await act(async () => {
      fireEvent.click(screen.getByTestId('member-skill-assign-confirm'));
    });
    await waitFor(() => expect(screen.queryByTestId('member-skill-assign-modal')).toBeNull());
    await waitFor(() => expect(state.mutateTeam).toHaveBeenCalled());
    // P5-1802: the stale refresh must also revalidate the catalog (team-skills/{teamId}).
    await waitFor(() => expect(state.listSkills.mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('keeps the assignment modal open when the member skill snapshot disappears (P5-1802)', async () => {
    // w1 skills come only from the assistant snapshot, not from the conversation snapshot.
    state.conversations['w1-conv'] = { id: 'w1-conv', extra: { workspace: '/w' } };
    state.listSkills.mockResolvedValue({
      skills: [
        { name: 'cron', description: 'Run cron jobs' },
        { name: 'again', description: 'Do it again' },
      ],
    });
    const teamWithW1Skills = (withSkills: boolean): TTeam => ({
      ...team(),
      assistants: [
        assistant('lead', 'Lead', 'leader'),
        {
          ...assistant('w1', 'Worker', 'teammate'),
          ...(withSkills
            ? {
                skills: [
                  { name: 'cron', source: 'team' as const },
                  { name: 'pdf', source: 'assistant_default' as const },
                ],
              }
            : {}),
        },
      ],
    });
    const swrValue = { provider: () => new Map(), dedupingInterval: 0 };
    const renderView = (withSkills: boolean) =>
      render(
        <SWRConfig value={swrValue}>
          <MemoryRouter>
            <TeamPage team={teamWithW1Skills(withSkills)} />
          </MemoryRouter>
        </SWRConfig>
      );
    const view = renderView(true);
    await waitFor(() => expect(screen.getByTestId('member-skills-chip')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('team-tab-w1'));
    await waitFor(() =>
      expect(screen.getByTestId('member-skills-chip').getAttribute('aria-label')).toBe(
        'View skills of Worker (2, 1 team-assigned)'
      )
    );
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    fireEvent.click(screen.getByTestId('member-skills-add'));
    await screen.findByTestId('member-skill-assign-modal');
    await screen.findByTestId('member-skill-assign-option-again');

    // Team refresh drops the member's skill snapshot: the slot leaves skillsBySlot…
    view.rerender(
      <SWRConfig value={swrValue}>
        <MemoryRouter>
          <TeamPage team={teamWithW1Skills(false)} />
        </MemoryRouter>
      </SWRConfig>
    );

    // …yet the already-open modal stays (memberSkills=undefined → every catalog entry offered).
    expect(screen.getByTestId('member-skill-assign-modal')).toBeInTheDocument();
    expect(await screen.findByTestId('member-skill-assign-option-cron')).toBeInTheDocument();
    expect(screen.getByTestId('member-skill-assign-option-again')).toBeInTheDocument();
  });
});
