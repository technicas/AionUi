/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TurnActivity, TurnActivityStreamPayload } from '@/common/chat/turnActivity';

const listeners = new Set<(payload: TurnActivityStreamPayload) => void>();
const reconnectListeners = new Set<() => void>();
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
    realtime: {
      reconnected: {
        on: (callback: () => void) => {
          reconnectListeners.add(callback);
          return () => reconnectListeners.delete(callback);
        },
      },
    },
  },
}));

import {
  getTurnActivityCacheSizeForTests,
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
  reconnectListeners.clear();
  resetTurnActivityCacheForTests();
  listInvoke.mockReset();
  listInvoke.mockResolvedValue({ items: [], has_more: false });
  getInvoke.mockReset();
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

describe('useTurnActivities stage 2 history, shared store and resync', () => {
  it('loads the initial page with limit 20 and paginates older turns with the oldest cursor', async () => {
    listInvoke
      .mockResolvedValueOnce({
        items: [
          makeActivity({ turn_id: 'turn-2', started_at_ms: 200, revision: 2 }),
          makeActivity({ turn_id: 'turn-1', started_at_ms: 100, revision: 2 }),
        ],
        has_more: true,
      })
      .mockResolvedValueOnce({
        items: [makeActivity({ turn_id: 'turn-0', started_at_ms: 50, revision: 1 })],
        has_more: false,
      });
    const { result } = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    await flush();
    await flush();
    expect(listInvoke).toHaveBeenCalledWith({ conversation_id: 'conv-1', limit: 20 });
    expect(result.current.activityList.map((item) => item.turn_id)).toEqual(['turn-1', 'turn-2']);
    expect(result.current.hasMore).toBe(true);

    let loaded = false;
    await act(async () => {
      loaded = await result.current.loadMore();
    });
    expect(loaded).toBe(true);
    expect(listInvoke).toHaveBeenLastCalledWith({
      conversation_id: 'conv-1',
      limit: 20,
      before_started_at_ms: 100,
      before_turn_id: 'turn-1',
    });
    expect(result.current.activityList.map((item) => item.turn_id)).toEqual(['turn-0', 'turn-1', 'turn-2']);
    expect(result.current.hasMore).toBe(false);

    // No more pages: loadMore is a no-op.
    await act(async () => {
      expect(await result.current.loadMore()).toBe(false);
    });
    expect(listInvoke).toHaveBeenCalledTimes(2);
  });

  it('deduplicates history revisions against newer WS snapshots', async () => {
    listInvoke.mockResolvedValueOnce({
      items: [
        makeActivity({
          turn_id: 'turn-1',
          revision: 2,
          status: 'done',
          header: { title_kind: 'WorkedFor', step_count: 0 },
        }),
        makeActivity({
          turn_id: 'turn-1',
          revision: 3,
          status: 'done',
          header: { title_kind: 'CompletedSteps', step_count: 2 },
        }),
      ],
      has_more: false,
    });
    const { result } = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    await flush();
    await flush();
    expect(result.current.activities['turn-1']?.revision).toBe(3);
    expect(result.current.activities['turn-1']?.header.title_kind).toBe('CompletedSteps');
  });

  it('shares one WS subscription and one initial history request across hook consumers', async () => {
    listInvoke.mockResolvedValue({ items: [makeActivity()], has_more: false });
    const first = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    const second = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    await flush();
    await flush();
    expect(listeners.size).toBe(1);
    expect(listInvoke).toHaveBeenCalledTimes(1);
    expect(first.result.current.activities['turn-1']).toBeDefined();
    expect(second.result.current.activities['turn-1']).toBeDefined();

    second.unmount();
    expect(listeners.size).toBe(1);
    first.unmount();
    expect(listeners.size).toBe(0);
  });

  it('resyncs every loaded turn via single GET on realtime reconnect', async () => {
    listInvoke.mockResolvedValue({ items: [makeActivity({ revision: 2 })], has_more: false });
    getInvoke.mockResolvedValue(makeActivity({ revision: 4, status: 'done' }));
    const { result } = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    await flush();
    await flush();
    expect(result.current.activities['turn-1']?.revision).toBe(2);

    expect(reconnectListeners.size).toBe(1);
    act(() => {
      for (const listener of reconnectListeners) listener();
    });
    expect(getInvoke).toHaveBeenCalledWith({ conversation_id: 'conv-1', turn_id: 'turn-1' });
    await flush();
    await flush();
    expect(result.current.activities['turn-1']?.revision).toBe(4);
    expect(result.current.activities['turn-1']?.status).toBe('done');
    // Reconnect also refreshes the latest page.
    expect(listInvoke.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('stays empty when the initial history request fails (old backend 404)', async () => {
    listInvoke.mockRejectedValue(new Error('404'));
    const { result } = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    await flush();
    await flush();
    expect(result.current.activities).toEqual({});
    expect(result.current.hasMore).toBe(false);
  });

  it('evicts inactive conversations beyond the LRU limit of 20', async () => {
    listInvoke.mockResolvedValue({ items: [], has_more: false });
    for (let i = 0; i < 21; i++) {
      const hook = renderHook(() => useTurnActivities(`conv-${i}`, { enabled: true }));
      await flush();
      hook.unmount();
    }
    expect(getTurnActivityCacheSizeForTests()).toBe(20);
  });

  it('loads history only once when two consumers subscribe in the same tick', async () => {
    listInvoke.mockResolvedValue({ items: [makeActivity({ revision: 1 })], has_more: true });
    const a = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    const b = renderHook(() => useTurnActivities('conv-1', { enabled: true }));
    await flush();
    await flush();
    expect(listInvoke).toHaveBeenCalledTimes(1);
    expect(a.result.current.activityList).toHaveLength(1);
    expect(b.result.current.activityList).toHaveLength(1);
  });
});
