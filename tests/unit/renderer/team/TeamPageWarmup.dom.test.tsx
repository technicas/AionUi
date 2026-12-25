import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { TChatConversation } from '@/common/config/storage';
import type { TTeam } from '@/common/types/team/teamTypes';

const {
  getConversationOrNullMock,
  acpSelectorPropsBySlot,
  restartPropsBySlot,
  ensureSessionMock,
  teamEventHandlers,
  makeTeamEventChannel,
  resetAgentContextMock,
  restartTeamMemberMock,
  revalidateConfigOptionsMock,
  messageSuccessMock,
  messageWarningMock,
  messageErrorMock,
  modalConfirmMock,
  layoutState,
  getAutonomyMock,
  stopAutonomyMock,
  updateAutonomyMock,
  decideLongRunningMock,
  chatViewDelay,
} = vi.hoisted(() => {
  const handlers: Record<string, Array<(event: unknown) => void>> = {};
  const makeChannel = (name: string) => ({
    on: vi.fn((handler: (event: unknown) => void) => {
      handlers[name] = [...(handlers[name] ?? []), handler];
      return vi.fn();
    }),
  });
  return {
    getConversationOrNullMock: vi.fn(),
    acpSelectorPropsBySlot: new Map<string, { status: string; trigger?: () => Promise<void> }>(),
    restartPropsBySlot: new Map<string, { availability: string; disabled?: boolean; disabledReason?: string }>(),
    ensureSessionMock: vi.fn(async () => undefined),
    teamEventHandlers: handlers,
    makeTeamEventChannel: makeChannel,
    resetAgentContextMock: vi.fn(),
    restartTeamMemberMock: vi.fn(),
    revalidateConfigOptionsMock: vi.fn(),
    messageSuccessMock: vi.fn(),
    messageWarningMock: vi.fn(),
    messageErrorMock: vi.fn(),
    modalConfirmMock: vi.fn(),
    layoutState: { isMobile: false },
    getAutonomyMock: vi.fn(async () => null),
    stopAutonomyMock: vi.fn(),
    updateAutonomyMock: vi.fn(),
    decideLongRunningMock: vi.fn(),
    chatViewDelay: { ms: 0 },
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? _key,
    i18n: { language: 'en' },
  }),
}));

vi.mock('@arco-design/web-react', async () => {
  const actual = await vi.importActual<typeof import('@arco-design/web-react')>('@arco-design/web-react');
  return {
    ...actual,
    Message: {
      success: messageSuccessMock,
      warning: messageWarningMock,
      error: messageErrorMock,
      info: vi.fn(),
      useMessage: () => [null, null],
    },
    Modal: Object.assign(actual.Modal, { confirm: modalConfirmMock }),
  };
});

vi.mock('@/renderer/hooks/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));
vi.mock('@/renderer/hooks/context/LayoutContext', () => ({ useLayoutContext: () => layoutState }));

vi.mock('@/common', () => ({
  ipcBridge: {
    team: {
      get: { invoke: vi.fn() },
      renameTeam: { invoke: vi.fn() },
      addAgent: { invoke: vi.fn() },
      removeAgent: { invoke: vi.fn() },
      attachAgent: { invoke: vi.fn(async () => undefined) },
      resetAgentContext: { invoke: (...args: unknown[]) => resetAgentContextMock(...args) },
      pauseSlotWork: { invoke: vi.fn() },
      getRunState: { invoke: vi.fn(async () => ({ session_generation: null, active_run: null, slot_work: [] })) },
      activeLease: { invoke: vi.fn(async () => ({ renewed_count: 2 })) },
      ensureSession: { invoke: (...args: unknown[]) => ensureSessionMock(...args) },
      agentStatusChanged: makeTeamEventChannel('agentStatusChanged'),
      agentSpawned: makeTeamEventChannel('agentSpawned'),
      agentRemoved: makeTeamEventChannel('agentRemoved'),
      agentRenamed: makeTeamEventChannel('agentRenamed'),
      agentRuntimeStatusChanged: makeTeamEventChannel('agentRuntimeStatusChanged'),
      sessionStatusChanged: makeTeamEventChannel('sessionStatusChanged'),
      taskChanged: makeTeamEventChannel('taskChanged'),
      sessionChanged: makeTeamEventChannel('sessionChanged'),
      runAccepted: makeTeamEventChannel('runAccepted'),
      runStarted: makeTeamEventChannel('runStarted'),
      runUpdated: makeTeamEventChannel('runUpdated'),
      runCompleted: makeTeamEventChannel('runCompleted'),
      runCancelled: makeTeamEventChannel('runCancelled'),
      runFailed: makeTeamEventChannel('runFailed'),
      childTurnStarted: makeTeamEventChannel('childTurnStarted'),
      childTurnSteered: makeTeamEventChannel('childTurnSteered'),
      childTurnCompleted: makeTeamEventChannel('childTurnCompleted'),
      childTurnCancelled: makeTeamEventChannel('childTurnCancelled'),
      slotWorkChanged: makeTeamEventChannel('slotWorkChanged'),
      listChanged: makeTeamEventChannel('listChanged'),
      listActivity: { invoke: vi.fn(async () => ({ items: [], has_more: false })) },
      listTasks: { invoke: vi.fn(async () => []) },
      mailboxChanged: makeTeamEventChannel('mailboxChanged'),
      getAutonomy: { invoke: (...args: unknown[]) => getAutonomyMock(...args) },
      stopAutonomy: { invoke: (...args: unknown[]) => stopAutonomyMock(...args) },
      updateAutonomy: { invoke: (...args: unknown[]) => updateAutonomyMock(...args) },
      decideLongRunning: { invoke: (...args: unknown[]) => decideLongRunningMock(...args) },
      autonomyStateChanged: makeTeamEventChannel('autonomyStateChanged'),
      autonomyContinued: makeTeamEventChannel('autonomyContinued'),
      autonomyStopped: makeTeamEventChannel('autonomyStopped'),
      autonomyLongRunningRequested: makeTeamEventChannel('autonomyLongRunningRequested'),
    },
    cron: { removeJob: { invoke: vi.fn() } },
    assistant: { list: { invoke: vi.fn(async () => []) } },
    conversation: {
      update: { invoke: vi.fn(async () => undefined) },
      // TeamPage subscribes to conversation.listChanged on mount to refetch the
      // leader's dispatch conversation; stub it so the passive effect can run.
      listChanged: makeTeamEventChannel('conversationListChanged'),
      confirmation: {
        list: { invoke: vi.fn(async () => []) },
        add: makeTeamEventChannel('confirmationAdd'),
        remove: makeTeamEventChannel('confirmationRemove'),
      },
    },
    realtime: { reconnected: makeTeamEventChannel('reconnected') },
  },
}));

vi.mock('@/renderer/pages/conversation/utils/conversationCache', () => ({
  getConversationOrNull: (...args: unknown[]) => getConversationOrNullMock(...args),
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
      <div data-testid='team-header-slot'>{headerExtra}</div>
      <div data-testid='team-tabs-slot'>{tabsSlot}</div>
      <div data-testid='team-chat-layout'>{children}</div>
    </div>
  ),
}));

// Probe: capture the warmup prop each slot's AcpModelSelector receives, keyed by conversation_id.
vi.mock('@/renderer/components/agent/AcpModelSelector', () => ({
  __esModule: true,
  default: (props: { conversation_id: string; warmup?: { status: string; trigger?: () => Promise<void> } }) => {
    if (props.warmup) acpSelectorPropsBySlot.set(props.conversation_id, props.warmup);
    return <div data-testid={`acp-model-selector-${props.conversation_id}`} />;
  },
}));

vi.mock('@/renderer/components/agent/AcpRuntimeRestartButton', () => ({
  __esModule: true,
  useAcpRuntimeRestart: () => ({ restart: restartTeamMemberMock, restarting: false }),
  default: (props: { conversation_id: string; availability: string; disabled?: boolean; disabledReason?: string }) => {
    restartPropsBySlot.set(props.conversation_id, {
      availability: props.availability,
      disabled: props.disabled,
      disabledReason: props.disabledReason,
    });
    return <div data-testid={`runtime-restart-${props.conversation_id}`} />;
  },
}));

vi.mock('@/renderer/hooks/agent/useAcpConfigOptions', async () => {
  const actual = await vi.importActual<typeof import('@/renderer/hooks/agent/useAcpConfigOptions')>(
    '@/renderer/hooks/agent/useAcpConfigOptions'
  );
  return { ...actual, revalidateAcpConfigOptions: revalidateConfigOptionsMock };
});

vi.mock('@/renderer/pages/conversation/platforms/aionrs/AionrsModelSelector', () => ({
  __esModule: true,
  default: () => <div data-testid='mock-aionrs-model-selector' />,
}));

vi.mock('@/renderer/pages/team/components/TeamChatView', async () => {
  const React = await import('react');
  return {
    __esModule: true,
    default: ({
      conversation: c,
      longRunConfirm,
    }: {
      conversation: TChatConversation;
      longRunConfirm?: React.ReactNode;
    }) => {
      const delay = chatViewDelay.ms;
      const [ready, setReady] = React.useState(delay <= 0);
      React.useEffect(() => {
        if (!longRunConfirm || delay <= 0) {
          setReady(true);
          return;
        }
        const timer = setTimeout(() => setReady(true), delay);
        return () => clearTimeout(timer);
      }, [longRunConfirm, delay]);
      return (
        <div data-testid={`team-chat-view-${c.id}`}>
          {longRunConfirm && ready ? <div data-testid={`team-chat-view-confirm-${c.id}`}>{longRunConfirm}</div> : null}
        </div>
      );
    },
  };
});

// Isolate TeamPage from the workspace sider: the real ChatSlider subtree pulls
// in its own ipcBridge.conversation.* subscriptions. Mocking it keeps the test
// focused on warmup wiring instead of ChatSlider internals.
vi.mock('@renderer/pages/conversation/components/ChatSlider.tsx', () => ({
  __esModule: true,
  default: ({ conversation: c }: { conversation: TChatConversation }) => (
    <div data-testid={`team-chat-slider-${c.id}`} />
  ),
}));

vi.mock('@/renderer/pages/cron', () => ({
  CronJobManager: () => <div data-testid='mock-cron' />,
}));

vi.mock('@/renderer/pages/conversation/Preview/context/PreviewContext', () => ({
  usePreviewContext: () => ({ closePreview: () => {}, closePreviewIfScopeChanged: () => {} }),
}));

import { ipcBridge } from '@/common';
import { configService } from '@/common/config/configService';
import TeamPage from '@/renderer/pages/team/TeamPage';

/** True when any ancestor between `el` (inclusive) and `stop` (exclusive) carries an inline max-width cap. */
const hasCappedAncestor = (el: HTMLElement | null, stop: HTMLElement): boolean => {
  for (let node = el; node && node !== stop; node = node.parentElement) {
    if (node.style.maxWidth) return true;
  }
  return false;
};

describe('TeamPage teammate warmup wiring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    acpSelectorPropsBySlot.clear();
    restartPropsBySlot.clear();
    ensureSessionMock.mockReset();
    resetAgentContextMock.mockReset();
    restartTeamMemberMock.mockReset().mockResolvedValue(undefined);
    revalidateConfigOptionsMock.mockReset().mockResolvedValue(undefined);
    messageErrorMock.mockReset();
    modalConfirmMock.mockReset();
    layoutState.isMobile = false;
    getAutonomyMock.mockReset().mockResolvedValue(null);
    stopAutonomyMock.mockReset();
    updateAutonomyMock.mockReset();
    decideLongRunningMock.mockReset();
    chatViewDelay.ms = 0;
    for (const key of Object.keys(teamEventHandlers)) delete teamEventHandlers[key];
    getConversationOrNullMock.mockImplementation(async (id: string) => conversation({ id, name: id }));
    localStorage.clear();
    // Restore the default width tier; single-chat width cases override it.
    configService.setLocal('chat.contentWidth', 'medium');
  });

  it('withholds the trigger while the team is warming (isWarmingUp)', async () => {
    ensureSessionMock.mockReturnValue(new Promise<void>(() => {})); // never resolves -> stays 'warming'

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );

    await screen.findByTestId('acp-model-selector-member-conv');
    await waitFor(() => expect(acpSelectorPropsBySlot.get('member-conv')?.status).toBe('dormant'));
    expect(acpSelectorPropsBySlot.get('member-conv')?.trigger).toBeUndefined();
    expect(screen.getByRole('button', { name: 'team.agentActions.label' })).toBeInTheDocument();
  });

  it('wires the trigger to attachAgent once warming finishes, and reflects runtime status', async () => {
    ensureSessionMock.mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );

    await screen.findByTestId('acp-model-selector-member-conv');
    await waitFor(() => expect(acpSelectorPropsBySlot.get('member-conv')?.trigger).toBeInstanceOf(Function));

    await act(async () => {
      await acpSelectorPropsBySlot.get('member-conv')!.trigger!();
    });
    expect(ipcBridge.team.attachAgent.invoke).toHaveBeenCalledWith({ team_id: 'team-1', slot_id: 'member-slot' });

    act(() => {
      for (const handler of teamEventHandlers.agentRuntimeStatusChanged ?? []) {
        handler({ team_id: 'team-1', slot_id: 'member-slot', conversation_id: 'member-conv', status: 'pending' });
      }
    });
    await waitFor(() => expect(acpSelectorPropsBySlot.get('member-conv')?.status).toBe('pending'));
    expect(screen.getByRole('button', { name: 'team.agentActions.label' })).toBeInTheDocument();

    act(() => {
      for (const handler of teamEventHandlers.agentRuntimeStatusChanged ?? []) {
        handler({ team_id: 'team-1', slot_id: 'member-slot', conversation_id: 'member-conv', status: 'ready' });
      }
    });
    await waitFor(() => expect(acpSelectorPropsBySlot.get('member-conv')?.status).toBe('ready'));

    act(() => {
      for (const handler of teamEventHandlers.agentRuntimeStatusChanged ?? []) {
        handler({ team_id: 'team-1', slot_id: 'member-slot', conversation_id: 'member-conv', status: 'failed' });
      }
    });
    await waitFor(() => expect(acpSelectorPropsBySlot.get('member-conv')?.status).toBe('failed'));
  });

  it('falls back to the server capability when the ready runtime event was missed', async () => {
    const user = userEvent.setup();
    ensureSessionMock.mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );

    await waitFor(() => expect(acpSelectorPropsBySlot.get('member-conv')?.status).toBe('ready'));
    expect(restartPropsBySlot.get('leader-conv')).toMatchObject({ availability: 'ready', disabled: false });

    await user.click(screen.getByRole('button', { name: 'team.agentActions.label' }));
    const contextResetTitle = await screen.findByText('team.agentActions.contextReset.title');
    expect(contextResetTitle.closest('[role="menuitem"]')).not.toHaveClass('arco-dropdown-menu-disabled');
  });

  it('keeps the leader reconnect visible but disabled after idle cleanup', async () => {
    ensureSessionMock.mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    await waitFor(() => expect(restartPropsBySlot.get('leader-conv')?.availability).toBe('ready'));

    act(() => {
      for (const handler of teamEventHandlers.sessionStatusChanged ?? []) {
        handler({ team_id: 'team-1', status: 'stopped' });
      }
    });

    await waitFor(() => {
      expect(restartPropsBySlot.get('leader-conv')).toMatchObject({
        availability: 'initializing',
        disabled: true,
        disabledReason: 'team.agentActions.disabled.sessionStopped',
      });
    });
  });

  it('shows the session-stopped reason for teammate actions after idle cleanup', async () => {
    const user = userEvent.setup();
    ensureSessionMock.mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    await waitFor(() => expect(acpSelectorPropsBySlot.get('member-conv')?.status).toBe('ready'));

    act(() => {
      for (const handler of teamEventHandlers.sessionStatusChanged ?? []) {
        handler({ team_id: 'team-1', status: 'stopped' });
      }
    });
    await user.click(screen.getByRole('button', { name: 'team.agentActions.label' }));

    const contextResetTitle = await screen.findByText('team.agentActions.contextReset.title');
    expect(screen.getAllByText('team.agentActions.disabled.sessionStopped').length).toBeGreaterThan(0);
    expect(contextResetTitle.closest('[role="menuitem"]')).toHaveClass('arco-dropdown-menu-disabled');
  });

  it('re-enables the leader reconnect after the idle-cleaned session recovers', async () => {
    ensureSessionMock.mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    await waitFor(() => expect(restartPropsBySlot.get('leader-conv')?.availability).toBe('ready'));

    act(() => {
      for (const handler of teamEventHandlers.sessionStatusChanged ?? []) {
        handler({ team_id: 'team-1', status: 'stopped' });
      }
    });
    await waitFor(() => expect(restartPropsBySlot.get('leader-conv')?.disabled).toBe(true));

    act(() => {
      for (const handler of teamEventHandlers.sessionStatusChanged ?? []) {
        handler({ team_id: 'team-1', status: 'starting' });
        handler({ team_id: 'team-1', status: 'ready' });
      }
    });

    await waitFor(() => {
      expect(restartPropsBySlot.get('leader-conv')).toMatchObject({ availability: 'ready', disabled: false });
    });
  });

  it('targets the selected teammate through the dedicated context-reset action', async () => {
    const user = userEvent.setup();
    ensureSessionMock.mockResolvedValue(undefined);
    resetAgentContextMock.mockResolvedValue({
      reset_status: 'completed',
      runtime_status: 'ready',
      preserved_unread_count: 2,
    });

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    await screen.findByTestId('acp-model-selector-member-conv');
    act(() => {
      for (const handler of teamEventHandlers.agentRuntimeStatusChanged ?? []) {
        handler({ team_id: 'team-1', slot_id: 'member-slot', conversation_id: 'member-conv', status: 'ready' });
      }
    });
    await waitFor(() => expect(acpSelectorPropsBySlot.get('member-conv')?.status).toBe('ready'));

    expect(screen.getByTestId('runtime-restart-leader-conv')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'team.agentActions.label' })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'team.agentActions.label' }));
    const contextResetTitle = await screen.findByText('team.agentActions.contextReset.title');
    await waitFor(() => expect(getComputedStyle(contextResetTitle).pointerEvents).not.toBe('none'));
    await user.click(contextResetTitle);
    expect(modalConfirmMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'team.agentActions.contextReset.confirmTitle',
        content: 'team.agentActions.contextReset.confirmContent',
        okText: 'team.agentActions.contextReset.confirm',
      })
    );
    const onOk = modalConfirmMock.mock.calls.at(-1)?.[0]?.onOk as (() => Promise<void>) | undefined;
    expect(onOk).toBeTypeOf('function');
    await act(async () => onOk?.());

    await waitFor(() => {
      expect(resetAgentContextMock).toHaveBeenCalledWith({ team_id: 'team-1', slot_id: 'member-slot' });
    });
    expect(messageSuccessMock).toHaveBeenCalledWith('team.agentActions.contextReset.success');
    expect(revalidateConfigOptionsMock).toHaveBeenCalledWith('member-conv');
  });

  it('reports completed reset with failed restart as localized partial success', async () => {
    const user = userEvent.setup();
    ensureSessionMock.mockResolvedValue(undefined);
    resetAgentContextMock.mockResolvedValue({
      reset_status: 'completed',
      runtime_status: 'failed',
      preserved_unread_count: 0,
    });

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    await screen.findByTestId('acp-model-selector-member-conv');
    act(() => {
      for (const handler of teamEventHandlers.agentRuntimeStatusChanged ?? []) {
        handler({ team_id: 'team-1', slot_id: 'member-slot', conversation_id: 'member-conv', status: 'ready' });
      }
    });

    await user.click(screen.getByRole('button', { name: 'team.agentActions.label' }));
    const contextResetTitle = await screen.findByText('team.agentActions.contextReset.title');
    await waitFor(() => expect(getComputedStyle(contextResetTitle).pointerEvents).not.toBe('none'));
    await user.click(contextResetTitle);
    const onOk = modalConfirmMock.mock.calls.at(-1)?.[0]?.onOk as (() => Promise<void>) | undefined;
    await act(async () => onOk?.());

    expect(messageWarningMock).toHaveBeenCalledWith('team.agentActions.contextReset.partialSuccess');
    expect(messageSuccessMock).not.toHaveBeenCalledWith('team.agentActions.contextReset.success');
    expect(messageErrorMock).not.toHaveBeenCalled();
  });

  it('keeps unsupported teammate context reset visible with a localized disabled reason', async () => {
    const user = userEvent.setup();
    ensureSessionMock.mockResolvedValue(undefined);
    const unsupportedTeam = team();
    unsupportedTeam.assistants[1].context_reset = { supported: false, availability: 'unsupported' };

    render(
      <MemoryRouter>
        <TeamPage team={unsupportedTeam} />
      </MemoryRouter>
    );
    await screen.findByTestId('acp-model-selector-member-conv');
    await user.click(screen.getByRole('button', { name: 'team.agentActions.label' }));

    const contextResetTitle = await screen.findByText('team.agentActions.contextReset.title');
    expect(screen.getAllByText('team.agentActions.disabled.unsupported').length).toBeGreaterThan(0);
    expect(getComputedStyle(contextResetTitle).pointerEvents).toBe('none');
    expect(modalConfirmMock).not.toHaveBeenCalled();
  });

  it('uses the same teammate action menu on mobile', async () => {
    layoutState.isMobile = true;
    ensureSessionMock.mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );

    expect(await screen.findByRole('button', { name: 'team.agentActions.label' })).toBeInTheDocument();
    expect(screen.getByTestId('runtime-restart-leader-conv')).toBeInTheDocument();
    expect(screen.queryByTestId('acp-model-selector-member-conv')).not.toBeInTheDocument();
  });

  it('renders one TeamAutonomyStatus in headerExtra, stops to the off state and enables again through the update endpoint (P5-1600)', async () => {
    const user = userEvent.setup();
    ensureSessionMock.mockResolvedValue(undefined);
    localStorage.setItem('team.autonomy.optInNoticeSeen.team-1', '1');
    const running = {
      team_id: 'team-1',
      enabled: true,
      global_enabled: true,
      paused: false,
      long_running_mode: true,
      turns_used: 2,
      no_progress_count: 0,
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
      updated_at: 10,
    };
    getAutonomyMock.mockResolvedValueOnce(running);
    stopAutonomyMock.mockResolvedValueOnce({
      ...running,
      enabled: false,
      paused: true,
      pause_reason: 'user_stop',
      last_stop_reason: 'user_stop',
      long_running_mode: false,
      updated_at: 11,
    });
    updateAutonomyMock.mockResolvedValueOnce({
      ...running,
      enabled: true,
      paused: false,
      pause_reason: undefined,
      last_stop_reason: undefined,
      long_running_mode: false,
      updated_at: 12,
    });

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );

    const status = await screen.findByTestId('team-autonomy-status');
    expect(screen.getAllByTestId('team-autonomy-status')).toHaveLength(1);
    expect(status).toHaveTextContent('team.autonomy.running');
    expect(status.parentElement?.firstElementChild).toBe(status);
    const viewToggle = screen.queryByTestId('team-view-toggle');
    if (viewToggle) {
      expect(status.compareDocumentPosition(viewToggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }

    await user.click(screen.getByTestId('team-autonomy-trigger'));
    await user.click(await screen.findByTestId('team-autonomy-popover-stop'));
    await waitFor(() => expect(stopAutonomyMock).toHaveBeenCalledWith({ team_id: 'team-1' }));
    // P5-1600: a stop disarms the opt-in → the off entry keeps the stop reason and enables again.
    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'off'));
    // The test header has no .chat-layout-header, so the pill is icon density (aria-label only).
    expect(screen.getByTestId('team-autonomy-trigger')).toHaveAttribute('aria-label', 'team.autonomy.stoppedGeneric');
    await user.click(await screen.findByTestId('team-autonomy-popover-enable'));
    await waitFor(() => expect(updateAutonomyMock).toHaveBeenCalledWith({ team_id: 'team-1', enabled: true }));
    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'running'));
  });

  it('hides the autonomy status when no snapshot is active', async () => {
    ensureSessionMock.mockResolvedValue(undefined);
    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    expect(await screen.findByTestId('team-chat-view-leader-conv')).toBeInTheDocument();
    expect(screen.queryByTestId('team-autonomy-status')).toBeNull();
  });

  it('renders the pending confirm card in the Leader conversation, approves there and hands focus to the status root', async () => {
    const user = userEvent.setup();
    ensureSessionMock.mockResolvedValue(undefined);
    const pending = pendingAutonomy();
    getAutonomyMock.mockResolvedValueOnce(pending);
    decideLongRunningMock.mockResolvedValueOnce({
      ...pending,
      pending_request_id: undefined,
      pending_long_running_request: undefined,
      updated_at: 21,
    });

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'pending'));
    expect(screen.getByTestId('team-autonomy-trigger')).toHaveAttribute(
      'aria-label',
      'team.longRunConfirm.waitingConfirm'
    );
    // Title bar pending is read-only; the conversation card is the only decision surface.
    expect(screen.queryByTestId('team-autonomy-approve')).toBeNull();
    expect(screen.queryByTestId('team-long-run-confirm-slot')).toBeNull();
    expect(screen.getByTestId('team-chat-view-confirm-leader-conv')).toBeInTheDocument();
    expect(screen.queryByTestId('team-chat-view-confirm-member-conv')).not.toBeInTheDocument();
    expect(screen.getByTestId('team-long-run-confirm-budget')).toHaveTextContent('50');

    await user.click(screen.getByTestId('team-long-run-confirm-approve'));
    await waitFor(() =>
      expect(decideLongRunningMock).toHaveBeenCalledWith({ team_id: 'team-1', request_id: 'req-1', approve: true })
    );
    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'running'));
    expect(screen.queryByTestId('team-long-run-confirm-card')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveFocus());
  });

  it('rejects from the conversation card, unmounts it and keeps the rejected receipt in the title bar', async () => {
    const user = userEvent.setup();
    ensureSessionMock.mockResolvedValue(undefined);
    const pending = pendingAutonomy();
    getAutonomyMock.mockResolvedValueOnce(pending);
    decideLongRunningMock.mockResolvedValueOnce({
      ...pending,
      long_running_mode: false,
      paused: false,
      last_stop_reason: 'long_running_declined',
      pending_request_id: undefined,
      pending_long_running_request: undefined,
      updated_at: 21,
    });

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('team-long-run-confirm-reject')).toBeInTheDocument());
    await user.click(screen.getByTestId('team-long-run-confirm-reject'));
    await waitFor(() =>
      expect(decideLongRunningMock).toHaveBeenCalledWith({ team_id: 'team-1', request_id: 'req-1', approve: false })
    );
    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'rejected'));
    expect(screen.queryByTestId('team-long-run-confirm-card')).toBeNull();
    expect(messageSuccessMock).not.toHaveBeenCalled();
    expect(messageWarningMock).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveFocus());
  });

  it('hands focus to the status root when a pending request expires externally', async () => {
    ensureSessionMock.mockResolvedValue(undefined);
    getAutonomyMock.mockResolvedValueOnce(pendingAutonomy());

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('team-long-run-confirm-approve')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'pending'));

    act(() => {
      for (const handler of teamEventHandlers.autonomyStateChanged ?? []) {
        handler({
          user_id: 'user-1',
          team_id: 'team-1',
          state: {
            ...pendingAutonomy(),
            long_running_mode: false,
            paused: false,
            pending_request_id: undefined,
            pending_long_running_request: undefined,
            updated_at: 21,
          },
        });
      }
    });

    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'expired'));
    expect(screen.queryByTestId('team-long-run-confirm-card')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveFocus());
  });

  it('reviews from the popover: switches to the Leader tab and focuses the conversation approve button', async () => {
    const user = userEvent.setup();
    ensureSessionMock.mockResolvedValue(undefined);
    localStorage.setItem('team-view-mode-team-1', 'single');
    localStorage.setItem('team-active-slot-team-1', 'member-slot');
    getAutonomyMock.mockResolvedValueOnce(pendingAutonomy());

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'pending'));
    expect(screen.getByTestId('team-chat-view-member-conv')).toBeInTheDocument();
    expect(screen.queryByTestId('team-chat-view-leader-conv')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('team-autonomy-trigger'));
    const popover = await screen.findByTestId('team-autonomy-popover');
    expect(popover).toHaveAttribute('role', 'dialog');
    expect(screen.getByTestId('team-autonomy-details-budget')).toHaveTextContent('50');
    expect(screen.queryByTestId('team-autonomy-popover-approve')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-popover-reject')).toBeNull();

    await user.click(screen.getByTestId('team-autonomy-popover-review'));
    await waitFor(() => expect(screen.getByTestId('team-chat-view-leader-conv')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId('team-long-run-confirm-approve')).toHaveFocus());
    expect(screen.queryByTestId('team-autonomy-popover')).toBeNull();
  });
  it('reviews to a Leader confirm card that mounts late within the polling window', async () => {
    const user = userEvent.setup();
    ensureSessionMock.mockResolvedValue(undefined);
    chatViewDelay.ms = 80;
    localStorage.setItem('team-view-mode-team-1', 'single');
    localStorage.setItem('team-active-slot-team-1', 'member-slot');
    getAutonomyMock.mockResolvedValueOnce(pendingAutonomy());

    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'pending'));
    expect(screen.queryByTestId('team-long-run-confirm-approve')).toBeNull();

    await user.click(screen.getByTestId('team-autonomy-trigger'));
    await user.click(await screen.findByTestId('team-autonomy-popover-review'));
    await waitFor(() => expect(screen.getByTestId('team-long-run-confirm-approve')).toHaveFocus(), { timeout: 2000 });
    expect(screen.queryByTestId('team-long-run-confirm-slot')).toBeNull();
  });

  it('limits only the single-chat view to the content measure and leaves the parallel view full width (P5-1593)', async () => {
    ensureSessionMock.mockResolvedValue(undefined);
    // Parallel view (default): no measure wrapper, columns fill the stage, tabs row is uncapped.
    const first = render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    const parallelStage = await screen.findByTestId('team-content-stage');
    const parallelScroller = parallelStage.querySelector('.overflow-x-auto') as HTMLElement | null;
    expect(parallelScroller).not.toBeNull();
    expect(screen.queryByTestId('team-content-measure')).toBeNull();
    expect(parallelStage).toHaveAttribute('data-width-mode', 'full');
    expect(hasCappedAncestor(parallelScroller, parallelStage)).toBe(false);
    const parallelTabsRow = screen.getByTestId('team-tab-bar').firstElementChild as HTMLElement;
    expect(parallelTabsRow.style.maxWidth).toBe('');
    expect(parallelTabsRow.style.marginInline).toBe('');
    first.unmount();

    // Single-chat view: keeps the measure at the stored tier (medium default) and aligns the tabs row.
    localStorage.setItem('team-view-mode-team-1', 'single');
    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    await screen.findByTestId('team-content-measure');
    expect(screen.getAllByTestId('team-content-measure')).toHaveLength(1);
    expect(screen.getByTestId('team-content-stage')).toHaveAttribute('data-width-mode', 'medium');
    const singleMeasure = screen.getByTestId('team-content-measure');
    expect(singleMeasure).toHaveAttribute('data-width-mode', 'medium');
    expect(singleMeasure).toHaveAttribute('data-max-width', '960');
    expect(singleMeasure.style.maxWidth).toBe('960px');
    expect(screen.getByTestId('team-chat-view-leader-conv')).toBeInTheDocument();
    const singleTabsRow = screen.getByTestId('team-tab-bar').firstElementChild as HTMLElement;
    expect(singleTabsRow.style.maxWidth).toBe('960px');
    expect(singleTabsRow.style.marginInline).toBe('auto');
  });

  it('applies the stored narrow tier to the single-chat view only (P5-1593)', async () => {
    ensureSessionMock.mockResolvedValue(undefined);
    configService.setLocal('chat.contentWidth', 'narrow');
    localStorage.setItem('team-view-mode-team-1', 'single');
    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    const measure = await screen.findByTestId('team-content-measure');
    expect(measure).toHaveAttribute('data-width-mode', 'narrow');
    expect(measure).toHaveAttribute('data-max-width', '720');
    expect(measure.style.maxWidth).toBe('720px');
    expect(screen.getByTestId('team-content-stage')).toHaveAttribute('data-width-mode', 'narrow');
    expect((screen.getByTestId('team-tab-bar').firstElementChild as HTMLElement).style.maxWidth).toBe('720px');
  });

  it('renders the board view full width regardless of the stored tier (P5-1593)', async () => {
    ensureSessionMock.mockResolvedValue(undefined);
    // Even the narrow tier must not cap the board view.
    configService.setLocal('chat.contentWidth', 'narrow');
    localStorage.setItem('team-view-mode-team-1', 'board');
    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    expect(await screen.findByTestId('team-activity-view')).toBeInTheDocument();
    expect(await screen.findByTestId('activity-board')).toBeInTheDocument();
    expect(screen.queryByTestId('team-content-measure')).toBeNull();
    const stage = screen.getByTestId('team-content-stage');
    expect(stage).toHaveAttribute('data-width-mode', 'full');
    expect(stage).toContainElement(screen.getByTestId('team-activity-view'));
    // The board sits directly inside the stage: no wrapper applies a max-width cap.
    expect(screen.getByTestId('team-activity-view').parentElement).toBe(stage);
    expect(hasCappedAncestor(screen.getByTestId('team-activity-view'), stage)).toBe(false);
    const boardTabsRow = screen.getByTestId('team-tab-bar').firstElementChild as HTMLElement;
    expect(boardTabsRow.style.maxWidth).toBe('');
    expect(boardTabsRow.style.marginInline).toBe('');
  });

  it('forces full width on mobile in the single-chat view regardless of the stored tier (P5-1593)', async () => {
    layoutState.isMobile = true;
    ensureSessionMock.mockResolvedValue(undefined);
    configService.setLocal('chat.contentWidth', 'narrow');
    localStorage.setItem('team-view-mode-team-1', 'single');
    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    await screen.findByTestId('team-content-measure');
    expect(screen.getByTestId('team-content-stage')).toHaveAttribute('data-width-mode', 'full');
    expect(screen.getByTestId('team-content-measure')).toHaveAttribute('data-width-mode', 'full');
    expect(screen.getByTestId('team-content-measure')).toHaveAttribute('data-max-width', 'none');
    expect((screen.getByTestId('team-tab-bar').firstElementChild as HTMLElement).style.maxWidth).toBe('');
  });

  it('keeps the parallel scroll arrows inside the full-width stage (P5-1593)', async () => {
    ensureSessionMock.mockResolvedValue(undefined);
    render(
      <MemoryRouter>
        <TeamPage team={team()} />
      </MemoryRouter>
    );
    const stage = await screen.findByTestId('team-content-stage');
    expect(screen.queryByTestId('team-content-measure')).toBeNull();
    const scroller = stage.querySelector('.overflow-x-auto') as HTMLElement | null;
    expect(scroller).not.toBeNull();
    Object.defineProperty(scroller, 'scrollWidth', { configurable: true, value: 2400 });
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 960 });
    scroller!.scrollLeft = 100;
    fireEvent.scroll(scroller!);

    await waitFor(() => expect(stage.querySelector('.start-0')).not.toBeNull());
    const startArrow = stage.querySelector('.start-0') as HTMLElement | null;
    const endArrow = stage.querySelector('.end-0') as HTMLElement | null;
    expect(startArrow).not.toBeNull();
    expect(endArrow).not.toBeNull();
    expect(startArrow!.closest('[data-testid="team-content-stage"]')).toBe(stage);
    expect(endArrow!.closest('[data-testid="team-content-stage"]')).toBe(stage);
    expect(startArrow!.closest('.overflow-x-auto')).toBeNull();
    expect(endArrow!.closest('.overflow-x-auto')).toBeNull();
    expect(hasCappedAncestor(scroller, stage)).toBe(false);
  });
});

function pendingAutonomy() {
  return {
    team_id: 'team-1',
    enabled: true,
    paused: false,
    long_running_mode: true,
    turns_used: 0,
    no_progress_count: 0,
    budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    pending_request_id: 'req-1',
    pending_long_running_request: { request_id: 'req-1', reason: 'long task', requested_at: 900 },
    updated_at: 20,
  };
}

function conversation(overrides?: Partial<TChatConversation>): TChatConversation {
  return {
    id: 'conv-1',
    type: 'acp',
    name: 'Team conversation',
    created_at: 1,
    updated_at: 1,
    extra: {},
    ...overrides,
  } as TChatConversation;
}

function team(): TTeam {
  return {
    id: 'team-1',
    user_id: 'user-1',
    name: 'Warmup Team',
    workspace: '/tmp/team',
    workspace_mode: 'shared',
    leader_assistant_id: 'leader-assistant',
    created_at: 1,
    updated_at: 1,
    assistants: [
      {
        slot_id: 'leader-slot',
        conversation_id: 'leader-conv',
        role: 'leader',
        assistant_backend: 'codex',
        assistant_name: 'Leader',
        status: 'idle',
        context_reset: { supported: false, availability: 'leader_not_targetable' },
      },
      {
        slot_id: 'member-slot',
        conversation_id: 'member-conv',
        role: 'teammate',
        assistant_backend: 'codex',
        assistant_name: 'Member',
        status: 'idle',
        context_reset: { supported: true, availability: 'ready' },
      },
    ],
  };
}
