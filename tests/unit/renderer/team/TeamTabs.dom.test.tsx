import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamAssistant, TeamMemberSkill } from '@/common/types/team/teamTypes';

vi.mock('@/renderer/pages/team/components/AgentStatusBadge', () => ({
  default: ({ testId }: { testId: string }) => <span data-testid={testId} />,
}));

vi.mock('@/renderer/pages/team/components/TeamAgentIdentity', () => ({
  default: ({
    assistant_name,
    nameTestId,
    nameNode,
    avatarOverlay,
  }: {
    assistant_name: string;
    nameTestId?: string;
    nameNode?: React.ReactNode;
    avatarOverlay?: React.ReactNode;
  }) => (
    <>
      <span data-testid={nameTestId}>{nameNode ?? assistant_name}</span>
      {avatarOverlay}
    </>
  ),
}));

vi.mock('@/renderer/pages/team/components/memberPicker/TeamAddMemberPopover', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

function makeIcon(name: string) {
  return (props: { size?: number }) => <span data-testid={`icon-${name}`} data-size={String(props?.size ?? '')} />;
}

vi.mock('@icon-park/react', () => ({
  CheckOne: makeIcon('check'),
  CloseSmall: makeIcon('close'),
  Crown: makeIcon('crown'),
  Drag: makeIcon('drag'),
  Edit: makeIcon('edit'),
  FileText: makeIcon('file-text'),
  Lightning: makeIcon('lightning'),
  Peoples: makeIcon('peoples'),
  Plus: makeIcon('plus'),
}));

import TeamTabs from '@/renderer/pages/team/components/TeamTabs';
import type { ContentWidth } from '@/renderer/hooks/config/useContentWidth';
import { TeamTabsProvider } from '@/renderer/pages/team/hooks/TeamTabsContext';

const renameAssistantMock = vi.fn().mockResolvedValue(undefined);
const removeAssistantMock = vi.fn();
const setLeaderMock = vi.fn().mockResolvedValue(undefined);
const addAssistantMock = vi.fn().mockResolvedValue({ slot_id: 'new-slot' });

const baseAssistants = (): TeamAssistant[] => [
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

const threeAssistants = (): TeamAssistant[] => [
  ...baseAssistants(),
  {
    slot_id: 'worker2-slot',
    conversation_id: 'worker2-conv',
    role: 'teammate',
    assistant_backend: 'claude',
    assistant_name: 'Worker 2',
    status: 'idle',
  },
];

const renderTabs = (
  warmingUp: boolean,
  statusMap = new Map(),
  extra?: {
    pendingCounts?: Map<string, number>;
    onTabClick?: (slot_id: string) => void;
    onPendingClick?: (slot_id: string) => void;
    membershipMutationBusy?: boolean;
    assistants?: TeamAssistant[];
    failedSlotIds?: Set<string>;
    skillsBySlot?: Map<string, TeamMemberSkill[]>;
    contentWidth?: ContentWidth;
    onEditRules?: (slot_id: string) => void;
  }
) =>
  render(
    <TeamTabsProvider
      assistants={extra?.assistants ?? baseAssistants()}
      statusMap={statusMap}
      defaultActiveSlotId='lead-slot'
      team_id='team-1'
      renameAssistant={renameAssistantMock}
      removeAssistant={removeAssistantMock}
      addAssistant={addAssistantMock}
      setLeader={setLeaderMock}
      membershipMutationBusy={extra?.membershipMutationBusy}
    >
      <TeamTabs
        warmingUp={warmingUp}
        pendingCounts={extra?.pendingCounts}
        onTabClick={extra?.onTabClick}
        onPendingClick={extra?.onPendingClick}
        failedSlotIds={extra?.failedSlotIds}
        skillsBySlot={extra?.skillsBySlot}
        contentWidth={extra?.contentWidth}
        onEditRules={extra?.onEditRules}
      />
    </TeamTabsProvider>
  );

const openMenu = (slotId: string) => {
  fireEvent.contextMenu(screen.getByTestId(`team-tab-${slotId}`), { clientX: 120, clientY: 60 });
  return screen.getByTestId('team-member-menu');
};

const openPanel = () => {
  const launcher = screen.getByTestId('team-members-launcher');
  fireEvent.click(launcher);
  return screen.getByTestId('team-members-panel');
};

const setLayout = (
  container: HTMLElement,
  metrics: { scrollWidth: number; clientWidth: number; clientHeight: number }
) => {
  Object.defineProperty(container, 'scrollWidth', { configurable: true, value: metrics.scrollWidth });
  Object.defineProperty(container, 'clientWidth', { configurable: true, value: metrics.clientWidth });
  Object.defineProperty(container, 'clientHeight', { configurable: true, value: metrics.clientHeight });
  container.scrollLeft = 0;
};

describe('TeamTabs (BUG-170 / P5-901)', () => {
  beforeEach(() => {
    renameAssistantMock.mockReset().mockResolvedValue(undefined);
    removeAssistantMock.mockReset();
    setLeaderMock.mockReset().mockResolvedValue(undefined);
    addAssistantMock.mockReset().mockResolvedValue({ slot_id: 'new-slot' });
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders the member list as a tablist with roving tabindex and no inline hover controls', () => {
    renderTabs(false);
    const tablist = screen.getByRole('tablist');
    expect(tablist).toBeInTheDocument();
    const leadTab = screen.getByTestId('team-tab-lead-slot');
    const workerTab = screen.getByTestId('team-tab-worker-slot');
    expect(leadTab).toHaveAttribute('role', 'tab');
    expect(leadTab).toHaveAttribute('aria-selected', 'true');
    expect(leadTab).toHaveAttribute('tabindex', '0');
    expect(workerTab).toHaveAttribute('tabindex', '-1');

    const nodesBefore = workerTab.innerHTML;
    const childCountBefore = workerTab.childElementCount;
    fireEvent.mouseEnter(workerTab);
    expect(workerTab.innerHTML).toBe(nodesBefore);
    expect(workerTab.childElementCount).toBe(childCountBefore);
    expect(workerTab).not.toHaveAttribute('style', expect.stringContaining('width'));
    expect(screen.queryByTestId('team-tab-drag-worker-slot')).not.toBeInTheDocument();
    expect(screen.queryByTestId('team-tab-edit-worker-slot')).not.toBeInTheDocument();
    expect(screen.queryByTestId('team-tab-remove-worker-slot')).not.toBeInTheDocument();
    fireEvent.mouseLeave(workerTab);
    expect(workerTab.innerHTML).toBe(nodesBefore);
  });

  it('does not allow tab rename while the team is still warming up', () => {
    renderTabs(true);
    fireEvent.doubleClick(screen.getByTestId('team-tab-worker-slot'));
    expect(screen.queryByTestId('team-tab-edit-worker-slot')).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue('Worker')).not.toBeInTheDocument();
    expect(renameAssistantMock).not.toHaveBeenCalled();
  });

  it('locks the pill width while renaming via double-click and commits with Enter', async () => {
    renderTabs(false);
    const pill = screen.getByTestId('team-tab-worker-slot');
    vi.spyOn(pill, 'getBoundingClientRect').mockReturnValue({
      width: 149,
      height: 34,
      left: 100,
      right: 249,
      top: 0,
      bottom: 34,
      x: 100,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);

    fireEvent.doubleClick(pill);
    expect(pill).toHaveAttribute('data-editing', 'true');
    expect(pill.style.width).toBe('149px');
    const input = screen.getByTestId('team-tab-rename-input-worker-slot') as HTMLInputElement;
    expect(input.value).toBe('Worker');
    fireEvent.change(input, { target: { value: 'Renamed Worker' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(renameAssistantMock).toHaveBeenCalledWith('worker-slot', 'Renamed Worker');
    await waitFor(() => expect(screen.getByTestId('team-tab-worker-slot')).toHaveAttribute('data-editing', 'false'));
    expect(screen.getByTestId('team-tab-worker-slot').style.width).toBe('');
  });

  it('cancels rename with Escape without calling rename', () => {
    renderTabs(false);
    fireEvent.doubleClick(screen.getByTestId('team-tab-worker-slot'));
    const input = screen.getByTestId('team-tab-rename-input-worker-slot');
    fireEvent.change(input, { target: { value: 'Nope' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(renameAssistantMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('team-tab-rename-input-worker-slot')).not.toBeInTheDocument();
  });

  describe('rule status dots removed (P5-1857)', () => {
    it('renders no rule-status dot on tabs while keeping the avatar status badge and pending indicator', () => {
      renderTabs(false, new Map(), { pendingCounts: new Map([['worker-slot', 1]]) });
      expect(document.querySelectorAll('[data-testid^="team-tab-rules-"]')).toHaveLength(0);
      expect(screen.getByTestId('team-tab-status-lead-slot')).toBeInTheDocument();
      expect(screen.getByTestId('team-tab-status-worker-slot')).toBeInTheDocument();
      expect(screen.getByTestId('team-tab-pending-worker-slot')).toBeInTheDocument();
    });

    it('renders no live rule-status dot in the members panel while keeping the persisted rules badge and other indicators', () => {
      const assistants = baseAssistants().map((assistant) =>
        assistant.slot_id === 'worker-slot' ? { ...assistant, member_rules: 'Only review pull requests' } : assistant
      );
      renderTabs(false, new Map(), {
        assistants,
        pendingCounts: new Map([['worker-slot', 1]]),
        skillsBySlot: new Map<string, TeamMemberSkill[]>([['worker-slot', [{ name: 'cron', source: 'team' }]]]),
      });
      openPanel();
      const panel = screen.getByTestId('team-members-panel');
      expect(screen.queryByTestId('team-panel-rules-worker-slot')).not.toBeInTheDocument();
      expect(screen.queryByTestId('team-panel-rules-lead-slot')).not.toBeInTheDocument();
      const rulePrefixed = Array.from(panel.querySelectorAll('[data-testid^="team-panel-rules-"]')).map((el) =>
        el.getAttribute('data-testid')
      );
      expect(rulePrefixed).toEqual(['team-panel-rules-configured-worker-slot']);
      expect(screen.getByTestId('team-panel-rules-configured-worker-slot')).toBeInTheDocument();
      expect(screen.getByTestId('team-panel-status-lead-slot')).toBeInTheDocument();
      expect(screen.getByTestId('team-panel-status-worker-slot')).toBeInTheDocument();
      expect(screen.getByTestId('team-panel-skills-worker-slot')).toBeInTheDocument();
      expect(within(panel).getByText('‼️')).toBeInTheDocument();
    });
  });

  describe('pending permission badge (#4357)', () => {
    it('opens the member chat from the badge without triggering the normal tab switch', () => {
      const onTabClick = vi.fn();
      const onPendingClick = vi.fn();
      renderTabs(false, new Map(), {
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
      renderTabs(false, new Map(), { pendingCounts: new Map([['worker-slot', 0]]) });
      expect(screen.queryByTestId('team-tab-pending-worker-slot')).not.toBeInTheDocument();
    });
  });

  describe('fixed right cluster', () => {
    it('renders [manage][add] as icon-only 28px buttons outside the tablist', () => {
      renderTabs(false);
      const tablist = screen.getByRole('tablist');
      const launcher = screen.getByTestId('team-members-launcher');
      const add = screen.getByTestId('team-tab-add-member');
      expect(tablist.contains(launcher)).toBe(false);
      expect(tablist.contains(add)).toBe(false);
      expect(launcher.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(launcher.textContent).toBe('');
      expect(add.textContent).toBe('');
      expect(launcher).toHaveAttribute('aria-label', 'Manage members');
      expect(add).toHaveAttribute('aria-label', 'Add member');
      expect(launcher).toHaveAttribute('aria-haspopup', 'dialog');
      expect(launcher).toHaveAttribute('aria-controls', 'members-panel');
      expect(launcher).toHaveAttribute('aria-expanded', 'false');
      expect(launcher).not.toBeDisabled();
      expect(add).not.toBeDisabled();
      expect(screen.queryByText(/^\+\d+$/)).not.toBeInTheDocument();
      expect(document.querySelector('[data-testid="team-tab-overflow-chip"]')).toBeNull();
    });

    it('keeps the manage button enabled but disables add with a reason during warmup', () => {
      renderTabs(true);
      const launcher = screen.getByTestId('team-members-launcher');
      const add = screen.getByTestId('team-tab-add-member');
      expect(launcher).not.toBeDisabled();
      expect(add).toBeDisabled();
      expect(add).toHaveAttribute('aria-label', 'Add member');
      expect(add).toHaveAttribute('title', 'Wait for the team to finish starting');
      fireEvent.click(launcher);
      expect(screen.getByTestId('team-members-panel')).toBeInTheDocument();
      expect(screen.getByTestId('team-panel-manage')).toBeDisabled();
    });

    it('keeps add enabled while a member is working (busy)', () => {
      const statusMap = new Map([['worker-slot', { slot_id: 'worker-slot', status: 'active' as const }]]);
      renderTabs(false, statusMap);
      expect(screen.getByTestId('team-tab-add-member')).not.toBeDisabled();
      expect(screen.getByTestId('team-members-launcher')).not.toBeDisabled();
    });
  });

  describe('persisted member rules badge (P5-1609)', () => {
    it('marks members with saved rules in the context menu without depending on live rules status', () => {
      const assistants = baseAssistants().map((assistant) =>
        assistant.slot_id === 'worker-slot' ? { ...assistant, member_rules: 'Only review pull requests' } : assistant
      );
      renderTabs(false, new Map(), { assistants });
      openMenu('worker-slot');
      const badge = screen.getByTestId('team-tab-edit-rules-worker-slot-configured');
      expect(badge).toHaveAttribute('title', 'Member rules set');
      expect(badge).toHaveAttribute('aria-label', 'Member rules set');
      // P5-1613: the badge uses the FileText icon (same as the edit-rules item), never a check mark.
      expect(within(badge).getByTestId('icon-file-text')).toBeInTheDocument();
      expect(within(badge).queryByTestId('icon-check')).not.toBeInTheDocument();
      // The badge is not a menu item, so keyboard navigation order is unchanged.
      expect(within(screen.getByTestId('team-member-menu')).getAllByRole('menuitem')).toHaveLength(5);
      fireEvent.keyDown(screen.getByTestId('team-member-menu'), { key: 'Escape' });

      fireEvent.contextMenu(screen.getByTestId('team-tab-lead-slot'), { clientX: 80, clientY: 40 });
      expect(screen.queryByTestId('team-tab-edit-rules-lead-slot-configured')).not.toBeInTheDocument();
    });

    it('treats blank member_rules as unset in the context menu', () => {
      const assistants = baseAssistants().map((assistant) => ({
        ...assistant,
        member_rules: '   ',
      }));
      renderTabs(false, new Map(), { assistants });
      openMenu('worker-slot');
      expect(screen.queryByTestId('team-tab-edit-rules-worker-slot-configured')).not.toBeInTheDocument();
    });

    it('shows the persisted badge on panel rows for saved rules only', () => {
      const assistants = threeAssistants().map((assistant) => {
        if (assistant.slot_id === 'worker-slot') return { ...assistant, member_rules: 'Only review pull requests' };
        if (assistant.slot_id === 'lead-slot') return { ...assistant, member_rules: '   ' };
        return assistant;
      });
      // No live rules status is passed: the persisted badge must not rely on in-memory status.
      renderTabs(false, new Map(), { assistants });
      openPanel();
      const configured = screen.getByTestId('team-panel-rules-configured-worker-slot');
      expect(configured).toHaveAttribute('title', 'Member rules set');
      expect(configured).toHaveAttribute('aria-label', 'Member rules set');
      expect(configured).toHaveTextContent('');
      expect(within(configured).getByTestId('icon-file-text')).toBeInTheDocument();
      expect(within(configured).queryByTestId('icon-check')).not.toBeInTheDocument();
      expect(screen.queryByTestId('team-panel-rules-configured-lead-slot')).not.toBeInTheDocument();
      expect(screen.queryByTestId('team-panel-rules-configured-worker2-slot')).not.toBeInTheDocument();
      expect(screen.queryByTestId('team-panel-rules-worker-slot')).not.toBeInTheDocument();

      // The persisted badge stays visible in manage mode too.
      fireEvent.click(screen.getByTestId('team-panel-manage'));
      expect(screen.getByTestId('team-panel-rules-configured-worker-slot')).toBeInTheDocument();
    });

    it('uses a non-check icon for the configured badge so it does not collide with the active-row check (P5-1613)', () => {
      const assistants = baseAssistants().map((assistant) =>
        assistant.slot_id === 'lead-slot' ? { ...assistant, member_rules: 'Lead rules' } : assistant
      );
      renderTabs(false, new Map(), { assistants });
      openPanel();
      const configured = screen.getByTestId('team-panel-rules-configured-lead-slot');
      expect(within(configured).getByTestId('icon-file-text')).toBeInTheDocument();
      expect(within(configured).queryByTestId('icon-check')).not.toBeInTheDocument();
      const row = configured.closest('[data-testid="team-panel-row-wrap-lead-slot"]') as HTMLElement | null;
      expect(row).not.toBeNull();
      // lead-slot is the active tab → its row keeps exactly one check icon (the active-row check).
      expect(within(row as HTMLElement).getAllByTestId('icon-check')).toHaveLength(1);
    });
  });

  describe('member context menu', () => {
    it('opens on right-click with all-members first and leaders have no leader/remove items', async () => {
      renderTabs(false);
      const menu = openMenu('worker-slot');
      const items = within(menu).getAllByRole('menuitem');
      expect(items.map((item) => item.getAttribute('data-testid'))).toEqual([
        'team-tab-all-members-worker-slot',
        'team-tab-edit-worker-slot',
        'team-tab-edit-rules-worker-slot',
        'team-tab-set-leader-worker-slot',
        'team-tab-remove-worker-slot',
      ]);
      expect(items[0]).toHaveFocus();

      fireEvent.keyDown(menu, { key: 'Escape' });
      expect(screen.queryByTestId('team-member-menu')).not.toBeInTheDocument();
      await waitFor(() => expect(screen.getByTestId('team-tab-worker-slot')).toHaveFocus());

      fireEvent.contextMenu(screen.getByTestId('team-tab-lead-slot'), { clientX: 80, clientY: 40 });
      const leadItems = within(screen.getByTestId('team-member-menu')).getAllByRole('menuitem');
      expect(leadItems.map((item) => item.getAttribute('data-testid'))).toEqual([
        'team-tab-all-members-lead-slot',
        'team-tab-edit-lead-slot',
        'team-tab-edit-rules-lead-slot',
      ]);
    });

    it('supports keyboard menu open (Shift+F10 / ContextMenu) and arrow navigation', () => {
      renderTabs(false);
      const pill = screen.getByTestId('team-tab-worker-slot');
      fireEvent.keyDown(pill, { key: 'F10', shiftKey: true });
      const menu = screen.getByTestId('team-member-menu');
      const items = within(menu).getAllByRole('menuitem');
      expect(items[0]).toHaveFocus();
      fireEvent.keyDown(menu, { key: 'ArrowDown' });
      expect(items[1]).toHaveFocus();
      fireEvent.keyDown(menu, { key: 'End' });
      expect(items[items.length - 1]).toHaveFocus();
      fireEvent.keyDown(menu, { key: 'Home' });
      expect(items[0]).toHaveFocus();
      fireEvent.keyDown(menu, { key: 'Escape' });

      fireEvent.keyDown(pill, { key: 'ContextMenu' });
      expect(screen.getByTestId('team-member-menu')).toBeInTheDocument();
    });

    it('runs menu actions: rename, set leader, remove, and all-members opens the panel', () => {
      renderTabs(false);
      openMenu('worker-slot');
      fireEvent.click(screen.getByTestId('team-tab-edit-worker-slot'));
      expect(screen.getByTestId('team-tab-rename-input-worker-slot')).toBeInTheDocument();
      fireEvent.keyDown(screen.getByTestId('team-tab-rename-input-worker-slot'), { key: 'Escape' });

      openMenu('worker-slot');
      fireEvent.click(screen.getByTestId('team-tab-set-leader-worker-slot'));
      expect(setLeaderMock).toHaveBeenCalledWith('worker-slot');
      expect(screen.queryByTestId('team-member-menu')).not.toBeInTheDocument();

      openMenu('worker-slot');
      fireEvent.click(screen.getByTestId('team-tab-remove-worker-slot'));
      expect(removeAssistantMock).toHaveBeenCalledWith('worker-slot');

      openMenu('worker-slot');
      fireEvent.click(screen.getByTestId('team-tab-all-members-worker-slot'));
      expect(screen.queryByTestId('team-member-menu')).not.toBeInTheDocument();
      expect(screen.getByTestId('team-members-panel')).toBeInTheDocument();
      expect(screen.getByTestId('team-members-launcher')).toHaveAttribute('aria-expanded', 'true');
    });

    it('opens the member rules editor from the menu when the member has an assistant bound', () => {
      const onEditRules = vi.fn();
      const assistants = baseAssistants().map((assistant) => ({
        ...assistant,
        assistant_id: `asst-${assistant.slot_id}`,
      }));
      renderTabs(false, new Map(), { assistants, onEditRules });
      openMenu('worker-slot');
      const item = screen.getByTestId('team-tab-edit-rules-worker-slot');
      expect(item).not.toHaveAttribute('aria-disabled');
      fireEvent.click(item);
      expect(onEditRules).toHaveBeenCalledWith('worker-slot');
      expect(screen.queryByTestId('team-member-menu')).not.toBeInTheDocument();
    });

    it('disables the member rules item with a reason when the member has no assistant bound', () => {
      const onEditRules = vi.fn();
      renderTabs(false, new Map(), { onEditRules });
      openMenu('worker-slot');
      const item = screen.getByTestId('team-tab-edit-rules-worker-slot');
      expect(item).toHaveAttribute('aria-disabled', 'true');
      expect(item).toHaveAttribute('title', 'This member has no assistant bound, so its rules cannot be edited.');
      fireEvent.click(item);
      expect(onEditRules).not.toHaveBeenCalled();
    });

    it('disables set leader with a reason while a member is working', () => {
      const statusMap = new Map([['worker-slot', { slot_id: 'worker-slot', status: 'active' as const }]]);
      renderTabs(false, statusMap);
      openMenu('worker-slot');
      const button = screen.getByTestId('team-tab-set-leader-worker-slot');
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAttribute('title', 'Team is running; try again when it is idle');
      fireEvent.click(button);
      expect(setLeaderMock).not.toHaveBeenCalled();
    });

    it('disables set leader while a membership mutation is busy', () => {
      renderTabs(false, new Map(), { membershipMutationBusy: true });
      openMenu('worker-slot');
      const button = screen.getByTestId('team-tab-set-leader-worker-slot');
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAttribute('title', 'Team is running; try again when it is idle');
      fireEvent.click(button);
      expect(setLeaderMock).not.toHaveBeenCalled();
    });

    it('uses the starting-up reason and disables member ops during warmup', () => {
      renderTabs(true);
      openMenu('worker-slot');
      const setLeader = screen.getByTestId('team-tab-set-leader-worker-slot');
      expect(setLeader).toHaveAttribute('aria-disabled', 'true');
      expect(setLeader).toHaveAttribute('title', 'Wait for the team to finish starting');
      const edit = screen.getByTestId('team-tab-edit-worker-slot');
      expect(edit).toHaveAttribute('aria-disabled', 'true');
      expect(edit).toHaveAttribute('title', 'Wait for the team to finish starting');
      const remove = screen.getByTestId('team-tab-remove-worker-slot');
      expect(remove).toHaveAttribute('aria-disabled', 'true');
      expect(remove).toHaveAttribute('title', 'Wait for the team to finish starting');
      fireEvent.click(setLeader);
      fireEvent.click(remove);
      expect(setLeaderMock).not.toHaveBeenCalled();
      expect(removeAssistantMock).not.toHaveBeenCalled();
      // "All members" stays enabled even in warmup.
      expect(screen.getByTestId('team-tab-all-members-worker-slot')).not.toHaveAttribute('aria-disabled');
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
      openMenu('worker-slot');
      const button = screen.getByTestId('team-tab-set-leader-worker-slot');
      fireEvent.click(button);
      openMenu('worker-slot');
      fireEvent.click(screen.getByTestId('team-tab-set-leader-worker-slot'));
      expect(setLeaderMock).toHaveBeenCalledTimes(1);

      await act(async () => {
        resolveLeader?.();
      });
    });

    it('supports keyboard activation on the crown menu item', async () => {
      renderTabs(false);
      openMenu('worker-slot');
      const items = within(screen.getByTestId('team-member-menu')).getAllByRole('menuitem');
      const crown = screen.getByTestId('team-tab-set-leader-worker-slot');
      crown.focus();
      expect(items).toContain(crown);
      await act(async () => {
        fireEvent.keyDown(crown.parentElement as HTMLElement, { key: 'Enter' });
      });
      expect(setLeaderMock).toHaveBeenCalledWith('worker-slot');
    });

    it('opens on long press and suppresses the following click switch', () => {
      vi.useFakeTimers();
      renderTabs(false);
      const pill = screen.getByTestId('team-tab-worker-slot');
      fireEvent.pointerDown(pill, { pointerType: 'touch', button: 0, clientX: 50, clientY: 50 });
      act(() => {
        vi.advanceTimersByTime(530);
      });
      expect(screen.getByTestId('team-member-menu')).toBeInTheDocument();
      fireEvent.pointerUp(pill, { pointerType: 'touch', button: 0, clientX: 50, clientY: 50 });
      fireEvent.click(pill);
      expect(pill).toHaveAttribute('data-active', 'false');
      act(() => {
        vi.advanceTimersByTime(950);
      });
      fireEvent.click(pill);
      expect(pill).toHaveAttribute('data-active', 'true');
    });

    it('cancels long press when the pointer moves', () => {
      vi.useFakeTimers();
      renderTabs(false);
      const pill = screen.getByTestId('team-tab-worker-slot');
      fireEvent.pointerDown(pill, { pointerType: 'touch', clientX: 50, clientY: 50 });
      fireEvent.pointerMove(pill, { pointerType: 'touch', clientX: 80, clientY: 50 });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(screen.queryByTestId('team-member-menu')).not.toBeInTheDocument();
    });

    it('closes the menu on outside pointer down', () => {
      renderTabs(false);
      openMenu('worker-slot');
      fireEvent.pointerDown(document.body);
      expect(screen.queryByTestId('team-member-menu')).not.toBeInTheDocument();
    });
  });

  describe('tablist keyboard navigation', () => {
    it('switches tabs with ArrowRight/ArrowLeft/Home/End and keeps the active tab focused', async () => {
      renderTabs(false);
      const lead = screen.getByTestId('team-tab-lead-slot');
      const worker = screen.getByTestId('team-tab-worker-slot');
      lead.focus();
      fireEvent.keyDown(lead, { key: 'ArrowRight' });
      await waitFor(() => expect(worker).toHaveAttribute('data-active', 'true'));
      await waitFor(() => expect(worker).toHaveFocus());
      fireEvent.keyDown(worker, { key: 'Home' });
      await waitFor(() => expect(lead).toHaveAttribute('data-active', 'true'));
      expect(lead).toHaveAttribute('tabindex', '0');
      expect(worker).toHaveAttribute('tabindex', '-1');
    });

    it('reverses ArrowLeft/ArrowRight in RTL', async () => {
      const original = window.getComputedStyle.bind(window);
      vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element, pseudo?: string | null) => {
        const style = original(el, pseudo);
        if ((el as HTMLElement).getAttribute('role') === 'tablist') {
          return new Proxy(style, {
            get(target, prop) {
              if (prop === 'direction') return 'rtl';
              return Reflect.get(target, prop);
            },
          });
        }
        return style;
      });
      renderTabs(false);
      const lead = screen.getByTestId('team-tab-lead-slot');
      const worker = screen.getByTestId('team-tab-worker-slot');
      lead.focus();
      fireEvent.keyDown(lead, { key: 'ArrowRight' });
      // RTL: ArrowRight wraps to the last tab (worker).
      await waitFor(() => expect(worker).toHaveAttribute('data-active', 'true'));
      fireEvent.keyDown(worker, { key: 'ArrowLeft' });
      await waitFor(() => expect(lead).toHaveAttribute('data-active', 'true'));
    });
  });

  describe('all-members panel', () => {
    it('opens from the launcher, lists all members with leader first and selects a row', async () => {
      const onTabClick = vi.fn();
      renderTabs(false, new Map(), { assistants: threeAssistants(), onTabClick });
      const launcher = screen.getByTestId('team-members-launcher');
      const panel = openPanel();
      expect(panel).toHaveAttribute('role', 'dialog');
      expect(panel).toHaveAttribute('aria-modal', 'false');
      expect(launcher).toHaveAttribute('aria-expanded', 'true');
      const rows = within(panel).getAllByTestId(/^team-panel-row-(?!wrap-)/);
      expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
        'team-panel-row-lead-slot',
        'team-panel-row-worker-slot',
        'team-panel-row-worker2-slot',
      ]);
      expect(rows[0]).toHaveAttribute('aria-current', 'true');
      await waitFor(() => expect(screen.getByTestId('team-panel-row-lead-slot')).toHaveFocus());

      fireEvent.click(screen.getByTestId('team-panel-row-worker2-slot'));
      await waitFor(() => expect(screen.queryByTestId('team-members-panel')).not.toBeInTheDocument());
      expect(onTabClick).toHaveBeenCalledWith('worker2-slot');
      await waitFor(() => expect(screen.getByTestId('team-tab-worker2-slot')).toHaveAttribute('data-active', 'true'));
      expect(launcher).toHaveAttribute('aria-expanded', 'false');
    });

    it('returns focus to the launcher on Escape and toggles closed on launcher click', async () => {
      renderTabs(false);
      const launcher = screen.getByTestId('team-members-launcher');
      openPanel();
      const panel = screen.getByTestId('team-members-panel');
      fireEvent.keyDown(panel, { key: 'Escape' });
      await waitFor(() => expect(screen.queryByTestId('team-members-panel')).not.toBeInTheDocument());
      await waitFor(() => expect(launcher).toHaveFocus());

      fireEvent.click(launcher);
      expect(screen.getByTestId('team-members-panel')).toBeInTheDocument();
      fireEvent.click(launcher);
      await waitFor(() => expect(screen.queryByTestId('team-members-panel')).not.toBeInTheDocument());
      await waitFor(() => expect(launcher).toHaveFocus());
    });

    it('closes the panel on outside click', async () => {
      renderTabs(false);
      openPanel();
      fireEvent.pointerDown(document.body);
      await waitFor(() => expect(screen.queryByTestId('team-members-panel')).not.toBeInTheDocument());
    });

    it('enters manage mode with grips for non-leaders and row actions', () => {
      renderTabs(false, new Map(), { assistants: threeAssistants() });
      openPanel();
      const manage = screen.getByTestId('team-panel-manage');
      expect(manage).toHaveAttribute('aria-pressed', 'false');
      fireEvent.click(manage);
      expect(manage).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByTestId('team-tab-drag-worker-slot')).toBeInTheDocument();
      expect(screen.getByTestId('team-tab-drag-worker2-slot')).toBeInTheDocument();
      expect(screen.queryByTestId('team-tab-drag-lead-slot')).not.toBeInTheDocument();
      expect(within(screen.getByTestId('team-members-panel')).getAllByTestId(/^team-tab-edit-/)).toHaveLength(3);
      expect(within(screen.getByTestId('team-members-panel')).getAllByTestId(/^team-tab-remove-/)).toHaveLength(2);
      expect(within(screen.getByTestId('team-members-panel')).getAllByTestId(/^team-tab-set-leader-/)).toHaveLength(2);
    });

    it('renames a row inline and syncs the pill name', async () => {
      renderTabs(false);
      openPanel();
      fireEvent.click(screen.getByTestId('team-panel-manage'));
      fireEvent.click(screen.getByTestId('team-tab-edit-worker-slot'));
      const input = screen.getByTestId('team-panel-rename-input-worker-slot') as HTMLInputElement;
      fireEvent.change(input, { target: { value: 'Renamed Worker' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      await waitFor(() => expect(renameAssistantMock).toHaveBeenCalledWith('worker-slot', 'Renamed Worker'));
      await waitFor(() => expect(screen.getByTestId('team-tab-name-worker-slot')).toHaveTextContent('Renamed Worker'));
    });

    it('cancels row rename with Escape', () => {
      renderTabs(false);
      openPanel();
      fireEvent.click(screen.getByTestId('team-panel-manage'));
      fireEvent.click(screen.getByTestId('team-tab-edit-worker-slot'));
      const input = screen.getByTestId('team-panel-rename-input-worker-slot');
      fireEvent.change(input, { target: { value: 'Nope' } });
      fireEvent.keyDown(input, { key: 'Escape' });
      expect(screen.queryByTestId('team-panel-rename-input-worker-slot')).not.toBeInTheDocument();
      expect(renameAssistantMock).not.toHaveBeenCalled();
    });

    it('promotes and removes from the panel using existing handlers', () => {
      renderTabs(false);
      openPanel();
      fireEvent.click(screen.getByTestId('team-panel-manage'));
      fireEvent.click(screen.getByTestId('team-tab-set-leader-worker-slot'));
      expect(setLeaderMock).toHaveBeenCalledWith('worker-slot');
      fireEvent.click(screen.getByTestId('team-tab-remove-worker-slot'));
      expect(removeAssistantMock).toHaveBeenCalledWith('worker-slot');
    });

    it('opens the member rules editor from the panel manage actions', () => {
      const onEditRules = vi.fn();
      const assistants = threeAssistants().map((assistant) => ({
        ...assistant,
        assistant_id: `asst-${assistant.slot_id}`,
      }));
      renderTabs(false, new Map(), { assistants, onEditRules });
      openPanel();
      fireEvent.click(screen.getByTestId('team-panel-manage'));
      const button = screen.getByTestId('team-panel-edit-rules-worker-slot');
      expect(button).not.toBeDisabled();
      fireEvent.click(button);
      expect(onEditRules).toHaveBeenCalledWith('worker-slot');
    });

    it('disables set-leader with a reason while working and all member ops in warmup', () => {
      const statusMap = new Map([['worker-slot', { slot_id: 'worker-slot', status: 'active' as const }]]);
      const { unmount } = renderTabs(false, statusMap);
      openPanel();
      fireEvent.click(screen.getByTestId('team-panel-manage'));
      const setLeader = screen.getByTestId('team-tab-set-leader-worker-slot');
      expect(setLeader).toHaveAttribute('aria-disabled', 'true');
      expect(setLeader).toHaveAttribute('title', 'Team is running; try again when it is idle');
      unmount();

      renderTabs(true);
      openPanel();
      expect(screen.getByTestId('team-panel-manage')).toBeDisabled();
      expect(screen.getByTestId('team-panel-manage')).toHaveAttribute('title', 'Wait for the team to finish starting');
    });

    it('reorders with keyboard on a grip and Escape returns focus to the manage button', async () => {
      renderTabs(false, new Map(), { assistants: threeAssistants() });
      openPanel();
      fireEvent.click(screen.getByTestId('team-panel-manage'));
      const grip = screen.getByTestId('team-tab-drag-worker-slot');
      grip.focus();
      fireEvent.keyDown(grip, { key: 'ArrowDown' });
      await waitFor(() => {
        const rows = within(screen.getByTestId('team-members-panel')).getAllByTestId(/^team-panel-row-(?!wrap-)/);
        expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
          'team-panel-row-lead-slot',
          'team-panel-row-worker2-slot',
          'team-panel-row-worker-slot',
        ]);
      });
      fireEvent.keyDown(screen.getByTestId('team-members-panel'), { key: 'Escape' });
      await waitFor(() => expect(screen.getByTestId('team-panel-manage')).toHaveFocus());
      expect(screen.getByTestId('team-panel-manage')).toHaveAttribute('aria-pressed', 'false');
      fireEvent.keyDown(screen.getByTestId('team-members-panel'), { key: 'Escape' });
      await waitFor(() => expect(screen.queryByTestId('team-members-panel')).not.toBeInTheDocument());
    });
  });

  describe('wheel converts vertical scroll to horizontal', () => {
    it('scrolls horizontally in LTR and lets the page take over at the end', () => {
      renderTabs(false);
      const tablist = screen.getByRole('tablist');
      setLayout(tablist, { scrollWidth: 1000, clientWidth: 400, clientHeight: 300 });

      const down = new WheelEvent('wheel', { deltaY: 120, deltaX: 0, bubbles: true, cancelable: true });
      tablist.dispatchEvent(down);
      expect(down.defaultPrevented).toBe(true);
      expect(tablist.scrollLeft).toBe(120);

      tablist.scrollLeft = 600;
      const atEnd = new WheelEvent('wheel', { deltaY: 120, deltaX: 0, bubbles: true, cancelable: true });
      tablist.dispatchEvent(atEnd);
      expect(atEnd.defaultPrevented).toBe(false);
      expect(tablist.scrollLeft).toBe(600);

      const up = new WheelEvent('wheel', { deltaY: -100, deltaX: 0, bubbles: true, cancelable: true });
      tablist.dispatchEvent(up);
      expect(up.defaultPrevented).toBe(true);
      expect(tablist.scrollLeft).toBe(500);
    });

    it('does not intercept native horizontal gestures or non-overflowing lists', () => {
      renderTabs(false);
      const tablist = screen.getByRole('tablist');
      setLayout(tablist, { scrollWidth: 1000, clientWidth: 400, clientHeight: 300 });
      const horizontal = new WheelEvent('wheel', { deltaY: 10, deltaX: 80, bubbles: true, cancelable: true });
      tablist.dispatchEvent(horizontal);
      expect(horizontal.defaultPrevented).toBe(false);
      expect(tablist.scrollLeft).toBe(0);

      setLayout(tablist, { scrollWidth: 400, clientWidth: 400, clientHeight: 300 });
      const noOverflow = new WheelEvent('wheel', { deltaY: 120, deltaX: 0, bubbles: true, cancelable: true });
      tablist.dispatchEvent(noOverflow);
      expect(noOverflow.defaultPrevented).toBe(false);
    });

    it('scrolls negatively in RTL and hands off at the RTL end', () => {
      const original = window.getComputedStyle.bind(window);
      vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element, pseudo?: string | null) => {
        const style = original(el, pseudo);
        if ((el as HTMLElement).getAttribute('role') === 'tablist') {
          return new Proxy(style, {
            get(target, prop) {
              if (prop === 'direction') return 'rtl';
              return Reflect.get(target, prop);
            },
          });
        }
        return style;
      });
      renderTabs(false);
      const tablist = screen.getByRole('tablist');
      setLayout(tablist, { scrollWidth: 1000, clientWidth: 400, clientHeight: 300 });

      const down = new WheelEvent('wheel', { deltaY: 120, deltaX: 0, bubbles: true, cancelable: true });
      tablist.dispatchEvent(down);
      expect(down.defaultPrevented).toBe(true);
      expect(tablist.scrollLeft).toBe(-120);

      tablist.scrollLeft = -600;
      const atEnd = new WheelEvent('wheel', { deltaY: 120, deltaX: 0, bubbles: true, cancelable: true });
      tablist.dispatchEvent(atEnd);
      expect(atEnd.defaultPrevented).toBe(false);
      expect(tablist.scrollLeft).toBe(-600);
    });
  });

  describe('content width alignment (P5-1435)', () => {
    it('aligns the inner row to the measure when contentWidth is passed', () => {
      renderTabs(false, new Map(), { contentWidth: 'medium' });
      const innerRow = screen.getByTestId('team-tab-bar').firstElementChild as HTMLElement;
      expect(innerRow.style.maxWidth).toBe('960px');
      expect(innerRow.style.marginInline).toBe('auto');
      expect(innerRow.style.width).toBe('100%');
    });

    it('leaves the inner row unconstrained when contentWidth is absent', () => {
      renderTabs(false);
      const innerRow = screen.getByTestId('team-tab-bar').firstElementChild as HTMLElement;
      expect(innerRow.style.maxWidth).toBe('');
      expect(innerRow.style.marginInline).toBe('');
    });

    it('never caps the inner row for the full width tier', () => {
      renderTabs(false, new Map(), { contentWidth: 'full' });
      const innerRow = screen.getByTestId('team-tab-bar').firstElementChild as HTMLElement;
      expect(innerRow.style.maxWidth).toBe('');
      expect(innerRow.style.marginInline).toBe('auto');
    });
  });
});
