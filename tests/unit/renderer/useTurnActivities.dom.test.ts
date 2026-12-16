/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TurnActivity, TurnActivityStreamPayload } from '@/common/chat/turnActivity';

const listeners = new Set<(payload: TurnActivityStreamPayload) => void>();
const listInvoke = vi.fn();
const getInvoke = vi.fn();

vi.mock('@/common', () => ({
  ipcBridge: {
    conversation: {
      turnActivityStream: {
        on: (callback: (payload: TurnActivityStreamPayload) => void) => {
          listeners.add(callback);
          return () => listeners.delete(callback);
        },
      },
      listTurnActivities: { invoke: (...args: unknown[]) => listInvoke(...args) },
      getTurnActivity: { invoke: (...args: unknown[]) => getInvoke(...args) },
    },
  },
}));

import {
  resetTurnActivityCacheForTests,
  useTurnActivities,
} from '@/renderer/pages/conversation/Messages/hooks/useTurnActivities';

const makeActivity = (overrides: Partial<TurnActivity> = {}): TurnActivity => ({
  conversation_id: 'conv-1',
  turn_id: 'turn-1',
  started_at_ms: 1000,
  status: 'running',
  revision: 1,
  header: { title_kind: 'Working', step_count: 0 },
  blocks: [{ id: 'think:1', seq: 1, kind: 'thinking', status: 'running' }],
  ...overrides,
});

const makePayload = (overrides: Partial<TurnActivityStreamPayload> = {}): TurnActivityStreamPayload => ({
  conversation_id: 'conv-1',
  turn_id: 'turn-1',
  kind: 'snapshot',
  activity: makeActivity(),
  ...overrides,
});

const emit = (payload: TurnActivityStreamPayload) => {
  act(() => {
    for (const listener of listeners) listener(payload);
  });
};

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

beforeEach(() => {
  listeners.clear();
  listInvoke.mockReset();
  listInvoke.mockResolvedValue({ items: [], has_more: false });
  getInvoke.mockReset();
  resetTurnActivityCacheForTests();
});

describe('useTurnActivities', () => {
  it('stays empty when no events arrive (old backend fallback)', async () => {
    const { result } = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    await flush();
    expect(result.current.activities).toEqual({});
    expect(result.current.activityList).toEqual([]);
  });

  it('filters by conversation_id, ignores hidden frames and patches', async () => {
    const { result } = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    await flush();

    emit(makePayload({ conversation_id: 'conv-other' }));
    emit(makePayload({ hidden: true }));
    emit(makePayload({ kind: 'patch' }));
    expect(result.current.activities).toEqual({});

    emit(makePayload());
    expect(result.current.activities['turn-1']?.revision).toBe(1);
  });

  it('drops duplicate and older revisions, keeps state identity', async () => {
    const { result } = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    await flush();
    emit(makePayload({ activity: makeActivity({ revision: 2 }) }));
    const first = result.current.activities;

    emit(makePayload({ activity: makeActivity({ revision: 2 }) }));
    expect(result.current.activities).toBe(first);

    emit(makePayload({ activity: makeActivity({ revision: 1 }) }));
    expect(result.current.activities).toBe(first);
  });

  it('resyncs a single snapshot when a revision gap is detected', async () => {
    getInvoke.mockResolvedValue(makeActivity({ revision: 4, status: 'done' }));
    const { result } = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    await flush();

    emit(makePayload({ activity: makeActivity({ revision: 1 }) }));
    emit(makePayload({ activity: makeActivity({ revision: 3 }) }));

    expect(getInvoke).toHaveBeenCalledWith({ conversation_id: 'conv-1', turn_id: 'turn-1' });
    await flush();
    expect(result.current.activities['turn-1']?.revision).toBe(4);
    expect(result.current.activities['turn-1']?.status).toBe('done');
  });

  it('does not subscribe or fetch while disabled (classic mode)', async () => {
    const { result } = renderHook(() => useTurnActivities('conv-1', { enabled: false }));
    await flush();
    expect(listeners.size).toBe(0);
    expect(listInvoke).not.toHaveBeenCalled();
    expect(result.current.activities).toEqual({});
  });

  it('clears state when switching conversations and exposes getTurnActivities with fallback', async () => {
    const { result, rerender } = renderHook(({ id }) => useTurnActivities(id, { enabled: true }), {
      initialProps: { id: 'conv-1' },
    });
    await flush();
    emit(makePayload());
    expect(result.current.activities['turn-1']).toBeDefined();

    rerender({ id: 'conv-2' });
    await flush();
    expect(result.current.activities).toEqual({});

    listInvoke.mockRejectedValueOnce(new Error('404'));
    await expect(result.current.getTurnActivities(20)).resolves.toEqual([]);
  });

  it('loads history snapshots when the backend supports the route', async () => {
    listInvoke.mockResolvedValue({
      items: [makeActivity({ revision: 2 }), { bad: true }],
      has_more: false,
    });
    const { result } = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    await flush();
    expect(result.current.activities['turn-1']?.revision).toBe(2);
  });
});
