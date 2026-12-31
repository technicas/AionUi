import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamAssistant } from '@/common/types/team/teamTypes';
import { TeamTabsProvider, useTeamTabs } from '@/renderer/pages/team/hooks/TeamTabsContext';

const TEAM_ID = 'team-1';
const ORDER_KEY = `team-assistant-order-${TEAM_ID}`;

const makeAssistants = (teammateIds: string[] = ['worker-slot', 'worker2-slot']): TeamAssistant[] => [
  {
    slot_id: 'lead-slot',
    conversation_id: 'lead-conv',
    role: 'leader',
    assistant_backend: 'claude',
    assistant_name: 'Lead',
    status: 'idle',
  },
  ...teammateIds.map((id) => ({
    slot_id: id,
    conversation_id: `${id}-conv`,
    role: 'teammate' as const,
    assistant_backend: 'claude',
    assistant_name: id,
    status: 'idle' as const,
  })),
];

const makeWrapper =
  (getAssistants: () => TeamAssistant[]) =>
  ({ children }: { children: React.ReactNode }) => (
    <TeamTabsProvider
      assistants={getAssistants()}
      statusMap={new Map()}
      defaultActiveSlotId='lead-slot'
      team_id={TEAM_ID}
    >
      {children}
    </TeamTabsProvider>
  );

const slotOrder = (assistants: TeamAssistant[]): string[] => assistants.map((assistant) => assistant.slot_id);

describe('TeamTabsContext assistant reorder (P5-1802 / D1)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reorders teammates and persists the new order under team-assistant-order-<team_id>', () => {
    const { result } = renderHook(() => useTeamTabs(), { wrapper: makeWrapper(() => makeAssistants()) });
    expect(slotOrder(result.current.assistants)).toEqual(['lead-slot', 'worker-slot', 'worker2-slot']);

    act(() => result.current.reorderAssistants('worker2-slot', 'worker-slot'));

    expect(slotOrder(result.current.assistants)).toEqual(['lead-slot', 'worker2-slot', 'worker-slot']);
    expect(localStorage.getItem(ORDER_KEY)).toBe('["worker2-slot","worker-slot"]');
  });

  it('restores the stored order on a fresh mount (refresh)', () => {
    localStorage.setItem(ORDER_KEY, JSON.stringify(['worker2-slot', 'worker-slot']));

    const { result } = renderHook(() => useTeamTabs(), { wrapper: makeWrapper(() => makeAssistants()) });

    expect(slotOrder(result.current.assistants)).toEqual(['lead-slot', 'worker2-slot', 'worker-slot']);
  });

  it('keeps the local order when a poll returns a fresh assistants array in the backend order', () => {
    let assistants = makeAssistants();
    const { result, rerender } = renderHook(() => useTeamTabs(), { wrapper: makeWrapper(() => assistants) });

    act(() => result.current.reorderAssistants('worker2-slot', 'worker-slot'));
    expect(slotOrder(result.current.assistants)).toEqual(['lead-slot', 'worker2-slot', 'worker-slot']);

    // Simulate an SWR poll delivering new object references in the original backend order.
    assistants = makeAssistants();
    rerender();

    expect(slotOrder(result.current.assistants)).toEqual(['lead-slot', 'worker2-slot', 'worker-slot']);
    expect(localStorage.getItem(ORDER_KEY)).toBe('["worker2-slot","worker-slot"]');
  });

  it('appends a newly added member after the stored order', () => {
    let assistants = makeAssistants();
    const { result, rerender } = renderHook(() => useTeamTabs(), { wrapper: makeWrapper(() => assistants) });

    act(() => result.current.reorderAssistants('worker2-slot', 'worker-slot'));
    assistants = makeAssistants(['worker-slot', 'worker2-slot', 'worker3-slot']);
    rerender();

    expect(slotOrder(result.current.assistants)).toEqual(['lead-slot', 'worker2-slot', 'worker-slot', 'worker3-slot']);
    expect(localStorage.getItem(ORDER_KEY)).toBe('["worker2-slot","worker-slot","worker3-slot"]');
  });

  it('keeps the leader pinned: leader as target or source, and a self-drop, are no-ops', () => {
    const { result } = renderHook(() => useTeamTabs(), { wrapper: makeWrapper(() => makeAssistants()) });

    act(() => result.current.reorderAssistants('worker-slot', 'lead-slot'));
    expect(slotOrder(result.current.assistants)).toEqual(['lead-slot', 'worker-slot', 'worker2-slot']);

    act(() => result.current.reorderAssistants('lead-slot', 'worker-slot'));
    expect(slotOrder(result.current.assistants)).toEqual(['lead-slot', 'worker-slot', 'worker2-slot']);

    act(() => result.current.reorderAssistants('worker-slot', 'worker-slot'));
    expect(slotOrder(result.current.assistants)).toEqual(['lead-slot', 'worker-slot', 'worker2-slot']);
    expect(localStorage.getItem(ORDER_KEY)).toBe('["worker-slot","worker2-slot"]');
  });

  it('round-trips two reorders through localStorage across a remount', () => {
    const first = renderHook(() => useTeamTabs(), { wrapper: makeWrapper(() => makeAssistants()) });
    act(() => first.result.current.reorderAssistants('worker2-slot', 'worker-slot'));
    expect(localStorage.getItem(ORDER_KEY)).toBe('["worker2-slot","worker-slot"]');

    act(() => first.result.current.reorderAssistants('worker-slot', 'worker2-slot'));
    expect(slotOrder(first.result.current.assistants)).toEqual(['lead-slot', 'worker-slot', 'worker2-slot']);
    expect(localStorage.getItem(ORDER_KEY)).toBe('["worker-slot","worker2-slot"]');
    first.unmount();

    const second = renderHook(() => useTeamTabs(), { wrapper: makeWrapper(() => makeAssistants()) });
    expect(slotOrder(second.result.current.assistants)).toEqual(['lead-slot', 'worker-slot', 'worker2-slot']);
  });
});
