import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamAssistant } from '@/common/types/team/teamTypes';

vi.mock('@/renderer/pages/team/components/AgentStatusBadge', () => ({
  default: ({ testId }: { testId: string }) => <span data-testid={testId} />,
}));

vi.mock('@/renderer/pages/team/components/TeamAgentIdentity', () => ({
  default: ({
    assistant_name,
    nameTestId,
    nameNode,
  }: {
    assistant_name: string;
    nameTestId?: string;
    nameNode?: React.ReactNode;
  }) => <span data-testid={nameTestId}>{nameNode ?? assistant_name}</span>,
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
import { TeamTabsProvider } from '@/renderer/pages/team/hooks/TeamTabsContext';

const TEAM_ID = 'team-1';
const ROW_HEIGHT = 40;

const threeAssistants = (): TeamAssistant[] => [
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
  {
    slot_id: 'worker2-slot',
    conversation_id: 'worker2-conv',
    role: 'teammate',
    assistant_backend: 'claude',
    assistant_name: 'Worker 2',
    status: 'idle',
  },
];

const renderTabs = () =>
  render(
    <TeamTabsProvider
      assistants={threeAssistants()}
      statusMap={new Map()}
      defaultActiveSlotId='lead-slot'
      team_id={TEAM_ID}
    >
      <TeamTabs warmingUp={false} />
    </TeamTabsProvider>
  );

const openManagePanel = () => {
  fireEvent.click(screen.getByTestId('team-members-launcher'));
  fireEvent.click(screen.getByTestId('team-panel-manage'));
};

const rowRect = (index: number): DOMRect =>
  ({
    x: 0,
    y: index * ROW_HEIGHT,
    left: 0,
    top: index * ROW_HEIGHT,
    right: 240,
    bottom: (index + 1) * ROW_HEIGHT,
    width: 240,
    height: ROW_HEIGHT,
    toJSON: () => ({}),
  }) as DOMRect;

/** jsdom returns all-zero rects; dnd-kit collision detection needs per-row geometry. */
const stubRowRects = () => {
  const wraps = screen.getAllByTestId(/^team-panel-row-wrap-/);
  wraps.forEach((el, index) => {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(rowRect(index));
  });
  return wraps;
};

const rowOrder = () =>
  within(screen.getByTestId('team-members-panel'))
    .getAllByTestId(/^team-panel-row-(?!wrap-)/)
    .map((el) => el.getAttribute('data-testid'));

const dragGripTo = async (grip: HTMLElement, from: { x: number; y: number }, to: { x: number; y: number }) => {
  fireEvent.pointerDown(grip, {
    button: 0,
    isPrimary: true,
    pointerId: 1,
    clientX: from.x,
    clientY: from.y,
    bubbles: true,
  });
  // First move passes the 8px distance activation constraint (activates the sensor, measures rects).
  fireEvent.pointerMove(document, { pointerId: 1, clientX: from.x, clientY: from.y - 9, bubbles: true });
  await waitFor(() => undefined);
  fireEvent.pointerMove(document, { pointerId: 1, clientX: to.x, clientY: to.y, bubbles: true });
  fireEvent.pointerUp(document, { pointerId: 1, clientX: to.x, clientY: to.y, bubbles: true });
};

describe('TeamMembersPanel pointer drag (P5-1802 / D1+D2)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(async () => {
    // dnd-kit removes its document-level click guard 50ms after a drag ends; let it run before the next test.
    await new Promise((resolve) => setTimeout(resolve, 60));
    vi.restoreAllMocks();
  });

  it('smoke: pointer drag moves worker2 above worker', async () => {
    renderTabs();
    openManagePanel();
    stubRowRects();
    const grip = screen.getByTestId('team-tab-drag-worker2-slot');
    // row 2 center: y = 2*40 + 20 = 100; row 1 center: y = 60
    await dragGripTo(grip, { x: 120, y: 100 }, { x: 120, y: 60 });
    await waitFor(() =>
      expect(rowOrder()).toEqual([
        'team-panel-row-lead-slot',
        'team-panel-row-worker2-slot',
        'team-panel-row-worker-slot',
      ])
    );
    expect(localStorage.getItem('team-assistant-order-team-1')).toBe('["worker2-slot","worker-slot"]');
  });

  it('D2: dragging onto the leader row drops the member at the top teammate position', async () => {
    renderTabs();
    openManagePanel();
    stubRowRects();
    const grip = screen.getByTestId('team-tab-drag-worker2-slot');
    // leader row center: y = 20; dragging onto it must land worker2 first among teammates (leader stays first)
    await dragGripTo(grip, { x: 120, y: 100 }, { x: 120, y: 20 });
    await waitFor(() =>
      expect(rowOrder()).toEqual([
        'team-panel-row-lead-slot',
        'team-panel-row-worker2-slot',
        'team-panel-row-worker-slot',
      ])
    );
    expect(localStorage.getItem('team-assistant-order-team-1')).toBe('["worker2-slot","worker-slot"]');
  });

  it('dropping back onto the dragged row keeps the order and the stored order unchanged', async () => {
    renderTabs();
    openManagePanel();
    stubRowRects();
    const grip = screen.getByTestId('team-tab-drag-worker-slot');
    expect(localStorage.getItem('team-assistant-order-team-1')).toBe('["worker-slot","worker2-slot"]');
    // row 1 center: y = 60; activate with a small move, then return to the same center
    await dragGripTo(grip, { x: 120, y: 60 }, { x: 120, y: 60 });
    expect(rowOrder()).toEqual([
      'team-panel-row-lead-slot',
      'team-panel-row-worker-slot',
      'team-panel-row-worker2-slot',
    ]);
    expect(localStorage.getItem('team-assistant-order-team-1')).toBe('["worker-slot","worker2-slot"]');
  });

  it('dragging to the last teammate row moves the member to the end and persists it', async () => {
    renderTabs();
    openManagePanel();
    stubRowRects();
    const grip = screen.getByTestId('team-tab-drag-worker-slot');
    // row 1 center: y = 60; row 2 center: y = 100
    await dragGripTo(grip, { x: 120, y: 60 }, { x: 120, y: 100 });
    await waitFor(() =>
      expect(rowOrder()).toEqual([
        'team-panel-row-lead-slot',
        'team-panel-row-worker2-slot',
        'team-panel-row-worker-slot',
      ])
    );
    expect(localStorage.getItem('team-assistant-order-team-1')).toBe('["worker2-slot","worker-slot"]');
  });

  it('keyboard boundaries: ArrowUp on the first and ArrowDown on the last teammate are no-ops, ArrowUp in between moves up', async () => {
    renderTabs();
    openManagePanel();
    fireEvent.keyDown(screen.getByTestId('team-tab-drag-worker-slot'), { key: 'ArrowUp' });
    expect(rowOrder()).toEqual([
      'team-panel-row-lead-slot',
      'team-panel-row-worker-slot',
      'team-panel-row-worker2-slot',
    ]);
    fireEvent.keyDown(screen.getByTestId('team-tab-drag-worker2-slot'), { key: 'ArrowDown' });
    expect(rowOrder()).toEqual([
      'team-panel-row-lead-slot',
      'team-panel-row-worker-slot',
      'team-panel-row-worker2-slot',
    ]);
    fireEvent.keyDown(screen.getByTestId('team-tab-drag-worker2-slot'), { key: 'ArrowUp' });
    await waitFor(() =>
      expect(rowOrder()).toEqual([
        'team-panel-row-lead-slot',
        'team-panel-row-worker2-slot',
        'team-panel-row-worker-slot',
      ])
    );
    expect(localStorage.getItem('team-assistant-order-team-1')).toBe('["worker2-slot","worker-slot"]');
  });
});
