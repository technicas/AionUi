import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamAssistant } from '@/common/types/team/teamTypes';

vi.mock('@/renderer/pages/team/components/AgentStatusBadge', () => ({
  default: ({ testId }: { testId: string }) => <span data-testid={testId} />,
}));

vi.mock('@/renderer/pages/team/components/TeamAgentIdentity', () => ({
  default: ({ assistant_name, nameTestId }: { assistant_name: string; nameTestId?: string }) => (
    <span data-testid={nameTestId}>{assistant_name}</span>
  ),
}));

vi.mock('@/renderer/pages/team/components/memberPicker/TeamAddMemberPopover', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import TeamTabs from '@/renderer/pages/team/components/TeamTabs';
import type { AssistantRulesStatus } from '@/renderer/pages/team/hooks/useTeamAssistantRulesStatus';
import { TeamTabsProvider } from '@/renderer/pages/team/hooks/TeamTabsContext';

const renameAssistantMock = vi.fn();
const setLeaderMock = vi.fn().mockResolvedValue(undefined);

const assistants: TeamAssistant[] = [
  {
    slot_id: 'lead-slot',
    conversation_id: 'lead-conv',
    role: 'leader',
    assistant_backend: 'claude',
    assistant_name: 'Lead',
    status: 'idle',
  },
  {
    slot_id: 'worker-slot',
    conversation_id: 'worker-conv',
    role: 'teammate',
    assistant_backend: 'claude',
    assistant_name: 'Worker',
    status: 'idle',
  },
];

const renderTabs = (
  warmingUp: boolean,
  rulesStatusBySlot?: Map<string, AssistantRulesStatus>,
  statusMap = new Map(),
  extra?: {
    pendingCounts?: Map<string, number>;
    onTabClick?: (slot_id: string) => void;
    onPendingClick?: (slot_id: string) => void;
    membershipMutationBusy?: boolean;
  }
) =>
  render(
    <TeamTabsProvider
      assistants={assistants}
      statusMap={statusMap}
      defaultActiveSlotId='lead-slot'
      team_id='team-1'
      renameAssistant={renameAssistantMock}
      setLeader={setLeaderMock}
      membershipMutationBusy={extra?.membershipMutationBusy}
    >
      <TeamTabs
        warmingUp={warmingUp}
        rulesStatusBySlot={rulesStatusBySlot}
        pendingCounts={extra?.pendingCounts}
        onTabClick={extra?.onTabClick}
        onPendingClick={extra?.onPendingClick}
      />
    </TeamTabsProvider>
  );

describe('TeamTabs', () => {
  beforeEach(() => {
    renameAssistantMock.mockReset();
    setLeaderMock.mockReset().mockResolvedValue(undefined);
    localStorage.clear();
  });

  it('does not allow tab rename while the team is still warming up', () => {
    renderTabs(true);

    fireEvent.doubleClick(screen.getByTestId('team-tab-worker-slot'));

    expect(screen.queryByTestId('team-tab-edit-worker-slot')).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue('Worker')).not.toBeInTheDocument();
    expect(renameAssistantMock).not.toHaveBeenCalled();
  });

  it('allows member ops once warmup has ended (ready or failed)', () => {
    renderTabs(false);

    // hover reveals the rename affordance and double-click enters edit mode
    fireEvent.mouseEnter(screen.getByTestId('team-tab-worker-slot'));
    fireEvent.doubleClick(screen.getByTestId('team-tab-worker-slot'));

    expect(screen.getByDisplayValue('Worker')).toBeInTheDocument();
  });

  it('reveals a drag handle on teammate hover but never on the leader', () => {
    renderTabs(false);

    fireEvent.mouseEnter(screen.getByTestId('team-tab-worker-slot'));
    expect(screen.getByTestId('team-tab-drag-worker-slot')).toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByTestId('team-tab-lead-slot'));
    expect(screen.queryByTestId('team-tab-drag-lead-slot')).not.toBeInTheDocument();
  });

  it('shows a rules badge per member state and highlights failures', () => {
    renderTabs(
      false,
      new Map<string, AssistantRulesStatus>([
        ['worker-slot', { status: 'failed', error: 'EACCES' }],
        ['lead-slot', { status: 'pending' }],
      ])
    );

    const failed = screen.getByTestId('team-tab-rules-worker-slot');
    expect(failed.getAttribute('style')).toContain('--danger');
    expect(failed.getAttribute('title')).toContain('EACCES');

    const pending = screen.getByTestId('team-tab-rules-lead-slot');
    expect(pending.getAttribute('style')).toContain('--text-tertiary');
  });

  it('does not switch tabs when the drag handle is clicked', () => {
    renderTabs(false);

    // Active tab starts as the leader
    expect(screen.getByTestId('team-tab-lead-slot')).toHaveAttribute('data-active', 'true');

    fireEvent.mouseEnter(screen.getByTestId('team-tab-worker-slot'));
    fireEvent.click(screen.getByTestId('team-tab-drag-worker-slot'));

    expect(screen.getByTestId('team-tab-lead-slot')).toHaveAttribute('data-active', 'true');
    expect(screen.getByTestId('team-tab-worker-slot')).toHaveAttribute('data-active', 'false');
  });

  describe('pending permission badge (#4357)', () => {
    it('opens the member chat from the badge without triggering the normal tab switch', () => {
      const onTabClick = vi.fn();
      const onPendingClick = vi.fn();
      renderTabs(false, undefined, new Map(), {
        pendingCounts: new Map([['worker-slot', 2]]),
        onTabClick,
        onPendingClick,
      });

      const badge = screen.getByTestId('team-tab-pending-worker-slot');
      expect(badge).toHaveAttribute('title', '2 · Pending permission request — click to open this chat');

      fireEvent.click(badge);

      expect(onPendingClick).toHaveBeenCalledWith('worker-slot');
      expect(onPendingClick).toHaveBeenCalledTimes(1);
      expect(onTabClick).not.toHaveBeenCalled();
    });

    it('renders no badge when the member has no pending confirmation', () => {
      renderTabs(false, undefined, new Map(), { pendingCounts: new Map([['worker-slot', 0]]) });

      expect(screen.queryByTestId('team-tab-pending-worker-slot')).not.toBeInTheDocument();
    });
  });

  describe('promote to leader (#4269)', () => {
    it('shows the action on teammates only, never on the leader pill', () => {
      renderTabs(false);

      fireEvent.mouseEnter(screen.getByTestId('team-tab-worker-slot'));
      expect(screen.getByTestId('team-tab-set-leader-worker-slot')).toBeInTheDocument();

      fireEvent.mouseEnter(screen.getByTestId('team-tab-lead-slot'));
      expect(screen.queryByTestId('team-tab-set-leader-lead-slot')).not.toBeInTheDocument();
      expect(screen.getByTestId('team-tab-lead-slot')).toHaveAttribute('title', 'Current leader');
    });

    it('disables the action with a reason while a member is working', () => {
      const statusMap = new Map([['worker-slot', { slot_id: 'worker-slot', status: 'active' as const }]]);
      renderTabs(false, undefined, statusMap);

      const tab = screen.getByTestId('team-tab-worker-slot');
      fireEvent.mouseEnter(tab);
      const button = screen.getByTestId('team-tab-set-leader-worker-slot');

      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAttribute('title', 'Team is running; try again when it is idle');

      fireEvent.click(button);
      expect(setLeaderMock).not.toHaveBeenCalled();
    });

    it('calls the promote handler once when the team is idle', () => {
      renderTabs(false);

      fireEvent.mouseEnter(screen.getByTestId('team-tab-worker-slot'));
      fireEvent.click(screen.getByTestId('team-tab-set-leader-worker-slot'));

      expect(setLeaderMock).toHaveBeenCalledTimes(1);
      expect(setLeaderMock).toHaveBeenCalledWith('worker-slot');
    });

    it('disables the action while a membership mutation is busy', () => {
      renderTabs(false, undefined, new Map(), { membershipMutationBusy: true });

      fireEvent.mouseEnter(screen.getByTestId('team-tab-worker-slot'));
      const button = screen.getByTestId('team-tab-set-leader-worker-slot');

      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAttribute('title', 'Team is running; try again when it is idle');
      fireEvent.click(button);
      expect(setLeaderMock).not.toHaveBeenCalled();
    });

    it('uses a starting-up reason instead of running-busy while warming up', () => {
      renderTabs(true);

      fireEvent.mouseEnter(screen.getByTestId('team-tab-worker-slot'));
      const button = screen.getByTestId('team-tab-set-leader-worker-slot');

      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAttribute('title', 'Wait for the team to finish starting');
      fireEvent.click(button);
      expect(setLeaderMock).not.toHaveBeenCalled();
    });

    it('ignores double clicks while the set-leader request is still pending', async () => {
      let resolveLeader: (() => void) | undefined;
      setLeaderMock.mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveLeader = resolve;
          })
      );
      renderTabs(false);

      fireEvent.mouseEnter(screen.getByTestId('team-tab-worker-slot'));
      const button = screen.getByTestId('team-tab-set-leader-worker-slot');
      fireEvent.click(button);
      fireEvent.click(button);

      expect(setLeaderMock).toHaveBeenCalledTimes(1);
      expect(button).toHaveAttribute('aria-disabled', 'true');

      await act(async () => {
        resolveLeader?.();
      });
      expect(button).not.toHaveAttribute('aria-disabled');
    });

    it('supports keyboard activation on the crown button', async () => {
      renderTabs(false);

      fireEvent.mouseEnter(screen.getByTestId('team-tab-worker-slot'));
      const button = screen.getByTestId('team-tab-set-leader-worker-slot');
      expect(button).toHaveAttribute('role', 'button');
      expect(button).toHaveAttribute('tabindex', '0');

      await act(async () => {
        fireEvent.keyDown(button, { key: 'Enter' });
      });
      await act(async () => {
        fireEvent.keyDown(button, { key: ' ' });
      });

      expect(setLeaderMock).toHaveBeenCalledTimes(2);
      expect(setLeaderMock).toHaveBeenNthCalledWith(1, 'worker-slot');
    });
  });
});
