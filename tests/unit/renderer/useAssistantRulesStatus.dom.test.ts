/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAssistantRulesStatus } from '@/renderer/hooks/assistant/useAssistantRulesStatus';

type AppliedPayload = { conversation_id: string; assistant_id: string; revision: number; applied_at: number };
type FailedPayload = AppliedPayload & { error: string; kept: 'previous_rules' };
type UpdatedPayload = {
  team_id: string;
  assistant_id: string;
  updated_at: number;
  members: Array<{ slot_id: string; conversation_id: string; status: 'pending_next_turn' }>;
};

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  applied: [] as Array<(p: AppliedPayload) => void>,
  failed: [] as Array<(p: FailedPayload) => void>,
  updated: [] as Array<(p: UpdatedPayload) => void>,
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    conversation: {
      assistantRulesStatus: { invoke: (...args: unknown[]) => mocks.invoke(...args) },
      assistantRulesApplied: { on: (h: (p: AppliedPayload) => void) => (mocks.applied.push(h), () => {}) },
      assistantRulesRebuildFailed: { on: (h: (p: FailedPayload) => void) => (mocks.failed.push(h), () => {}) },
    },
    team: {
      assistantRulesUpdated: { on: (h: (p: UpdatedPayload) => void) => (mocks.updated.push(h), () => {}) },
    },
  },
}));

const emitApplied = (payload: AppliedPayload) => act(() => mocks.applied.forEach((h) => h(payload)));
const emitFailed = (payload: FailedPayload) => act(() => mocks.failed.forEach((h) => h(payload)));
const emitUpdated = (payload: UpdatedPayload) => act(() => mocks.updated.forEach((h) => h(payload)));

beforeEach(() => {
  mocks.invoke.mockReset();
  mocks.invoke.mockResolvedValue({ pending: false, revision: 0, applied_at: null });
  mocks.applied.length = 0;
  mocks.failed.length = 0;
  mocks.updated.length = 0;
});

describe('useAssistantRulesStatus — conversation scope', () => {
  it('reads the persisted status on first paint (pending)', async () => {
    mocks.invoke.mockResolvedValueOnce({ pending: true, revision: 4, applied_at: null });
    const { result } = renderHook(() => useAssistantRulesStatus('conv-1'));

    await waitFor(() => expect(result.current).toEqual({ status: 'pending' }));
    expect(mocks.invoke).toHaveBeenCalledWith({ conversation_id: 'conv-1' });
  });

  it('reads the persisted status on first paint (applied)', async () => {
    mocks.invoke.mockResolvedValueOnce({ pending: false, revision: 7, applied_at: 1234 });
    const { result } = renderHook(() => useAssistantRulesStatus('conv-1'));

    await waitFor(() => expect(result.current).toEqual({ status: 'applied', revision: 7, applied_at: 1234 }));
  });

  it('stays idle when the endpoint is unavailable', async () => {
    mocks.invoke.mockRejectedValueOnce(new Error('404'));
    const { result } = renderHook(() => useAssistantRulesStatus('conv-1'));

    await act(async () => {});
    expect(result.current).toEqual({ status: 'idle' });
  });

  it('moves to applied on the matching conversation event', async () => {
    const { result } = renderHook(() => useAssistantRulesStatus('conv-1'));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalled());

    emitApplied({ conversation_id: 'conv-1', assistant_id: 'a1', revision: 8, applied_at: 99 });

    expect(result.current).toEqual({ status: 'applied', revision: 8, applied_at: 99 });
  });

  it('moves to failed with the rebuild error', async () => {
    const { result } = renderHook(() => useAssistantRulesStatus('conv-1'));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalled());

    emitFailed({
      conversation_id: 'conv-1',
      assistant_id: 'a1',
      revision: 8,
      applied_at: 0,
      error: 'rebuild failed: EACCES',
      kept: 'previous_rules',
    });

    expect(result.current).toEqual({ status: 'failed', error: 'rebuild failed: EACCES', revision: 8 });
  });

  it('marks pending only when the team update names this conversation', async () => {
    const { result } = renderHook(() => useAssistantRulesStatus('conv-1'));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalled());

    emitUpdated({
      team_id: 'team-1',
      assistant_id: 'a1',
      updated_at: 1,
      members: [{ slot_id: 's2', conversation_id: 'other-conv', status: 'pending_next_turn' }],
    });
    expect(result.current).toEqual({ status: 'idle' });

    emitUpdated({
      team_id: 'team-1',
      assistant_id: 'a1',
      updated_at: 1,
      members: [{ slot_id: 's1', conversation_id: 'conv-1', status: 'pending_next_turn' }],
    });
    expect(result.current).toEqual({ status: 'pending' });
  });

  it('ignores events for another conversation', async () => {
    const { result } = renderHook(() => useAssistantRulesStatus('conv-1'));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalled());

    emitApplied({ conversation_id: 'other-conv', assistant_id: 'a1', revision: 8, applied_at: 99 });

    expect(result.current).toEqual({ status: 'idle' });
  });
});

describe('useAssistantRulesStatus — assistant scope (editor)', () => {
  it('does not fetch without a conversation and follows assistant-scoped events', async () => {
    const { result } = renderHook(() => useAssistantRulesStatus(undefined, 'a1'));
    await act(async () => {});
    expect(mocks.invoke).not.toHaveBeenCalled();

    emitUpdated({
      team_id: 'team-1',
      assistant_id: 'a1',
      updated_at: 1,
      members: [{ slot_id: 's1', conversation_id: 'conv-1', status: 'pending_next_turn' }],
    });
    expect(result.current).toEqual({ status: 'pending' });

    emitApplied({ conversation_id: 'conv-1', assistant_id: 'a1', revision: 9, applied_at: 123 });
    expect(result.current).toEqual({ status: 'applied', revision: 9, applied_at: 123 });

    emitApplied({ conversation_id: 'conv-2', assistant_id: 'other', revision: 10, applied_at: 1 });
    expect(result.current).toEqual({ status: 'applied', revision: 9, applied_at: 123 });
  });
});
