/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamAssistant } from '@/common/types/team/teamTypes';

type UpdatedPayload = {
  team_id: string;
  assistant_id: string;
  updated_at: number;
  members: Array<{ slot_id: string; conversation_id: string; status: 'pending_next_turn' }>;
};
type AppliedPayload = { conversation_id: string; assistant_id: string; revision: number; applied_at: number };
type FailedPayload = AppliedPayload & { error: string; kept: 'previous_rules' };

const handlers = vi.hoisted(() => ({
  updated: [] as Array<(p: UpdatedPayload) => void>,
  applied: [] as Array<(p: AppliedPayload) => void>,
  failed: [] as Array<(p: FailedPayload) => void>,
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    team: {
      assistantRulesUpdated: { on: (h: (p: UpdatedPayload) => void) => (handlers.updated.push(h), () => {}) },
    },
    conversation: {
      assistantRulesApplied: { on: (h: (p: AppliedPayload) => void) => (handlers.applied.push(h), () => {}) },
      assistantRulesRebuildFailed: {
        on: (h: (p: FailedPayload) => void) => (handlers.failed.push(h), () => {}),
      },
    },
  },
}));

import { useTeamAssistantRulesStatus } from '@/renderer/pages/team/hooks/useTeamAssistantRulesStatus';

const assistants = [
  { slot_id: 'lead-slot', conversation_id: 'lead-conv', role: 'leader' },
  { slot_id: 'worker-slot', conversation_id: 'worker-conv', role: 'teammate' },
] as unknown as TeamAssistant[];

const emitUpdated = (team_id: string, slot_id: string, conversation_id: string) =>
  act(() =>
    handlers.updated.forEach((h) =>
      h({
        team_id,
        assistant_id: 'a1',
        updated_at: 1,
        members: [{ slot_id, conversation_id, status: 'pending_next_turn' }],
      })
    )
  );
const emitApplied = (conversation_id: string) =>
  act(() => handlers.applied.forEach((h) => h({ conversation_id, assistant_id: 'a1', revision: 2, applied_at: 2 })));
const emitFailed = (conversation_id: string, error: string) =>
  act(() =>
    handlers.failed.forEach((h) =>
      h({ conversation_id, assistant_id: 'a1', revision: 2, error, kept: 'previous_rules' })
    )
  );

beforeEach(() => {
  handlers.updated.length = 0;
  handlers.applied.length = 0;
  handlers.failed.length = 0;
});

describe('useTeamAssistantRulesStatus', () => {
  it('marks members pending when the team reports a rules update', () => {
    const { result } = renderHook(() => useTeamAssistantRulesStatus('team-1', assistants));

    emitUpdated('team-1', 'worker-slot', 'worker-conv');

    expect(result.current.get('worker-slot')).toEqual({ status: 'pending' });
  });

  it('moves a member to applied when its conversation applies the rules', () => {
    const { result } = renderHook(() => useTeamAssistantRulesStatus('team-1', assistants));

    emitUpdated('team-1', 'worker-slot', 'worker-conv');
    emitApplied('worker-conv');

    expect(result.current.get('worker-slot')).toEqual({ status: 'applied' });
  });

  it('marks a member failed with the backend error', () => {
    const { result } = renderHook(() => useTeamAssistantRulesStatus('team-1', assistants));

    emitFailed('worker-conv', 'rebuild failed: EACCES');

    expect(result.current.get('worker-slot')).toEqual({ status: 'failed', error: 'rebuild failed: EACCES' });
  });

  it('ignores updates for another team and conversations outside this team', () => {
    const { result } = renderHook(() => useTeamAssistantRulesStatus('team-1', assistants));

    emitUpdated('team-2', 'worker-slot', 'worker-conv');
    emitApplied('other-conv');
    emitFailed('other-conv', 'boom');

    expect(result.current.size).toBe(0);
  });

  it('clears per-member state when the team changes', () => {
    const { result, rerender } = renderHook(({ id }: { id: string }) => useTeamAssistantRulesStatus(id, assistants), {
      initialProps: { id: 'team-1' },
    });

    emitUpdated('team-1', 'worker-slot', 'worker-conv');
    expect(result.current.size).toBe(1);

    rerender({ id: 'team-2' });
    expect(result.current.size).toBe(0);
  });
});
