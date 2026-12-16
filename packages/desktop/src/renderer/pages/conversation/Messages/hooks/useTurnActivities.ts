/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import {
  isNewerRevision,
  normalizeTurnActivity,
  upsertTurnActivity,
  type TurnActivity,
  type TurnActivityPage,
  type TurnActivityStreamPayload,
} from '@/common/chat/turnActivity';
import { useCallback, useSyncExternalStore } from 'react';

const MAX_CACHED_CONVERSATIONS = 20;
const HISTORY_PAGE_LIMIT = 20;

/** Stable empty references so classic mode / empty conversations never churn renders. */
const EMPTY_ACTIVITIES: Record<string, TurnActivity> = {};
const EMPTY_LIST: TurnActivity[] = [];

export type TurnActivitiesSnapshot = {
  activities: Record<string, TurnActivity>;
  activityList: TurnActivity[];
  hasMore: boolean;
  isLoadingMore: boolean;
  loaded: boolean;
};

const EMPTY_SNAPSHOT: TurnActivitiesSnapshot = {
  activities: EMPTY_ACTIVITIES,
  activityList: EMPTY_LIST,
  hasMore: false,
  isLoadingMore: false,
  loaded: false,
};

type ConversationEntry = {
  id: string;
  snapshot: TurnActivitiesSnapshot;
  listeners: Set<() => void>;
  unsubscribeStream: (() => void) | null;
  unsubscribeReconnect: (() => void) | null;
  inFlightInitial: Promise<void> | null;
  inFlightMore: Promise<boolean> | null;
  resyncing: Set<string>;
};

/** Shared per-conversation store (MessageList + ConversationPlanBar share one subscription/fetch). */
const store = new Map<string, ConversationEntry>();

const notify = (entry: ConversationEntry): void => {
  for (const listener of entry.listeners) {
    try {
      listener();
    } catch {
      // A view failure must not break the shared store update.
    }
  }
};

const setSnapshot = (entry: ConversationEntry, next: Partial<TurnActivitiesSnapshot>): void => {
  const merged: TurnActivitiesSnapshot = { ...entry.snapshot, ...next };
  if (next.activities && next.activities !== entry.snapshot.activities) {
    merged.activityList = Object.values(next.activities).toSorted((a, b) => a.started_at_ms - b.started_at_ms);
  }
  entry.snapshot = merged;
  notify(entry);
};

const touch = (entry: ConversationEntry): void => {
  if (!store.has(entry.id)) return;
  store.delete(entry.id);
  store.set(entry.id, entry);
};

const evictInactive = (): void => {
  while (store.size > MAX_CACHED_CONVERSATIONS) {
    let removed = false;
    for (const [id, entry] of store) {
      if (entry.listeners.size > 0) continue;
      store.delete(id);
      removed = true;
      break;
    }
    if (!removed) break;
  }
};

const getOrCreateEntry = (conversationId: string): ConversationEntry => {
  let entry = store.get(conversationId);
  if (!entry) {
    entry = {
      id: conversationId,
      snapshot: { ...EMPTY_SNAPSHOT },
      listeners: new Set(),
      unsubscribeStream: null,
      unsubscribeReconnect: null,
      inFlightInitial: null,
      inFlightMore: null,
      resyncing: new Set(),
    };
    store.set(conversationId, entry);
    evictInactive();
  }
  touch(entry);
  return entry;
};

const getSnapshot = (conversationId: string): TurnActivitiesSnapshot =>
  store.get(conversationId)?.snapshot ?? EMPTY_SNAPSHOT;

export const resetTurnActivityCacheForTests = (): void => {
  for (const entry of store.values()) {
    entry.unsubscribeStream?.();
    entry.unsubscribeReconnect?.();
    entry.unsubscribeStream = null;
    entry.unsubscribeReconnect = null;
    entry.listeners.clear();
  }
  store.clear();
};

export const getTurnActivityCacheSizeForTests = (): number => store.size;

export type UseTurnActivitiesOptions = {
  /** Subscribe/fetch only when the activity-summary renderer is active. */
  enabled?: boolean;
};

export type UseTurnActivitiesResult = {
  /** Latest snapshot per turn id for the current conversation. */
  activities: Record<string, TurnActivity>;
  /** Ordered snapshot list (ascending started_at_ms). */
  activityList: TurnActivity[];
  /** Whether older activity pages remain on the server. */
  hasMore: boolean;
  isLoadingMore: boolean;
  /** Fetch one history page (limit default 20), merging newer revisions and returning items. */
  getTurnActivities: (limit?: number) => Promise<TurnActivity[]>;
  /** Fetch the next older history page; returns true when a request was attempted. */
  loadMore: () => Promise<boolean>;
};

const normalizePage = (page: TurnActivityPage | undefined): { items: TurnActivity[]; hasMore: boolean } => {
  if (!page || !Array.isArray(page.items)) return { items: [], hasMore: false };
  const items = page.items
    .map((item) => normalizeTurnActivity(item))
    .filter((item): item is TurnActivity => item !== null);
  const rawHasMore = (page as unknown as { has_more?: unknown; hasMore?: unknown }).has_more;
  const camelHasMore = (page as unknown as { hasMore?: unknown }).hasMore;
  return { items, hasMore: rawHasMore === true || camelHasMore === true };
};

const oldestCursor = (
  activities: Record<string, TurnActivity>
): { before_started_at_ms: number; before_turn_id: string } | undefined => {
  let oldest: TurnActivity | undefined;
  for (const activity of Object.values(activities)) {
    if (
      !oldest ||
      activity.started_at_ms < oldest.started_at_ms ||
      (activity.started_at_ms === oldest.started_at_ms && activity.turn_id < oldest.turn_id)
    ) {
      oldest = activity;
    }
  }
  return oldest ? { before_started_at_ms: oldest.started_at_ms, before_turn_id: oldest.turn_id } : undefined;
};

const mergeHistory = (
  entry: ConversationEntry,
  items: TurnActivity[],
  hasMore: boolean | undefined,
  extra: Partial<TurnActivitiesSnapshot> = {}
): void => {
  let next = entry.snapshot.activities;
  let changed = false;
  for (const activity of items) {
    if (activity.conversation_id !== entry.id) continue;
    if (!isNewerRevision(next[activity.turn_id], activity)) continue;
    next = upsertTurnActivity(next, activity);
    changed = true;
  }
  const nextHasMore = hasMore === undefined ? entry.snapshot.hasMore : hasMore;
  if (changed || nextHasMore !== entry.snapshot.hasMore || Object.keys(extra).length > 0) {
    setSnapshot(entry, { ...extra, ...(changed ? { activities: next } : {}), hasMore: nextHasMore });
  }
};

const applyLiveActivity = (entry: ConversationEntry, activity: TurnActivity, allowResync: boolean): void => {
  if (activity.conversation_id !== entry.id) return;
  const local = entry.snapshot.activities[activity.turn_id];
  if (!isNewerRevision(local, activity)) return;
  const hasGap = Boolean(local && activity.revision > local.revision + 1);
  const next = upsertTurnActivity(entry.snapshot.activities, activity);
  setSnapshot(entry, { activities: next });
  if (allowResync && hasGap) resyncTurn(entry, activity.turn_id);
};

const resyncTurn = (entry: ConversationEntry, turnId: string): void => {
  if (entry.resyncing.has(turnId)) return;
  entry.resyncing.add(turnId);
  void ipcBridge.conversation.getTurnActivity
    .invoke({ conversation_id: entry.id, turn_id: turnId })
    .then((raw) => {
      if (!store.has(entry.id)) return;
      const activity = normalizeTurnActivity(raw);
      if (activity && activity.conversation_id === entry.id) {
        applyLiveActivity(entry, activity, false);
      }
    })
    .catch(() => {
      // Old backend / transient error: keep the live snapshot already received.
    })
    .finally(() => {
      entry.resyncing.delete(turnId);
    });
};

const loadHistoryPage = async (
  entry: ConversationEntry,
  params: { limit?: number; before_started_at_ms?: number; before_turn_id?: string },
  updatePagination: boolean
): Promise<TurnActivity[]> => {
  try {
    const page = await ipcBridge.conversation.listTurnActivities.invoke({
      conversation_id: entry.id,
      limit: params.limit ?? HISTORY_PAGE_LIMIT,
      ...(params.before_started_at_ms !== undefined ? { before_started_at_ms: params.before_started_at_ms } : {}),
      ...(params.before_turn_id !== undefined ? { before_turn_id: params.before_turn_id } : {}),
    });
    if (!store.has(entry.id)) return [];
    const { items, hasMore } = normalizePage(page);
    mergeHistory(entry, items, updatePagination ? hasMore : undefined);
    return items.filter((item) => item.conversation_id === entry.id);
  } catch {
    // Old backend (404) or transient failure: keep realtime-only/empty map.
    if (updatePagination && store.has(entry.id)) {
      mergeHistory(entry, [], false);
    }
    return [];
  }
};

const fetchInitialHistory = (entry: ConversationEntry): Promise<void> => {
  if (entry.inFlightInitial) return entry.inFlightInitial;
  const task = loadHistoryPage(entry, { limit: HISTORY_PAGE_LIMIT }, true)
    .then(() => {
      if (store.has(entry.id)) {
        mergeHistory(entry, [], entry.snapshot.hasMore, { loaded: true });
      }
    })
    .finally(() => {
      if (entry.inFlightInitial === task) entry.inFlightInitial = null;
    });
  entry.inFlightInitial = task;
  return task;
};

const loadMoreForEntry = (entry: ConversationEntry): Promise<boolean> => {
  if (entry.inFlightMore) return entry.inFlightMore;
  if (!entry.snapshot.hasMore) return Promise.resolve(false);
  const cursor = oldestCursor(entry.snapshot.activities);
  if (!cursor) return Promise.resolve(false);
  setSnapshot(entry, { isLoadingMore: true });
  const task = loadHistoryPage(entry, { limit: HISTORY_PAGE_LIMIT, ...cursor }, true)
    .then((items) => items.length > 0)
    .finally(() => {
      if (store.has(entry.id)) setSnapshot(entry, { isLoadingMore: false });
      if (entry.inFlightMore === task) entry.inFlightMore = null;
    });
  entry.inFlightMore = task;
  return task;
};

const resyncOnReconnect = (entry: ConversationEntry): void => {
  for (const turnId of Object.keys(entry.snapshot.activities)) {
    resyncTurn(entry, turnId);
  }
  // Also refresh the latest page so turns created while disconnected appear.
  void fetchInitialHistory(entry);
};

const handleStreamPayload = (entry: ConversationEntry, payload: TurnActivityStreamPayload | undefined): void => {
  if (!payload || typeof payload !== 'object') return;
  if (payload.conversation_id !== entry.id) return;
  if (payload.hidden === true) return;
  if (payload.kind && payload.kind !== 'snapshot') return;
  const rawActivity = payload.activity ?? (payload as unknown);
  const activity = normalizeTurnActivity(rawActivity);
  if (!activity || activity.conversation_id !== entry.id) return;
  applyLiveActivity(entry, activity, true);
};

type ReconnectEmitter = { on?: (callback: () => void) => () => void };

const getReconnectEmitter = (): ReconnectEmitter | undefined => {
  const bridge = ipcBridge as unknown as { realtime?: { reconnected?: ReconnectEmitter } };
  return bridge.realtime?.reconnected;
};

const startConversation = (entry: ConversationEntry): void => {
  if (!entry.unsubscribeStream) {
    const stream = ipcBridge.conversation?.turnActivityStream;
    if (stream && typeof stream.on === 'function') {
      entry.unsubscribeStream = stream.on((payload) => handleStreamPayload(entry, payload));
    } else {
      entry.unsubscribeStream = () => {};
    }
  }
  if (!entry.unsubscribeReconnect) {
    const reconnect = getReconnectEmitter();
    if (reconnect && typeof reconnect.on === 'function') {
      entry.unsubscribeReconnect = reconnect.on(() => resyncOnReconnect(entry));
    } else {
      entry.unsubscribeReconnect = () => {};
    }
  }
  void fetchInitialHistory(entry);
};

const stopConversation = (entry: ConversationEntry): void => {
  entry.unsubscribeStream?.();
  entry.unsubscribeReconnect?.();
  entry.unsubscribeStream = null;
  entry.unsubscribeReconnect = null;
};

/**
 * TurnActivity store hook for one conversation.
 *
 * - Shared store: MessageList and ConversationPlanBar share one WS subscription
 *   and one history request per conversation (no double fetch/subscription).
 * - Initial page (limit 20) + older-page pagination via `loadMore`.
 * - WS `message.turnActivity` filtered by conversation, hidden ignored,
 *   strictly newer revisions applied; gaps and reconnects resync via single GET.
 * - LRU cache keeps at most 20 conversations; old backends 404 → empty map.
 */
export function useTurnActivities(
  conversationId: string | undefined,
  options: UseTurnActivitiesOptions = {}
): UseTurnActivitiesResult {
  const enabled = options.enabled !== false && Boolean(conversationId);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!enabled || !conversationId) return () => {};
      const entry = getOrCreateEntry(conversationId);
      entry.listeners.add(onStoreChange);
      if (!entry.unsubscribeStream) startConversation(entry);
      evictInactive();
      return () => {
        entry.listeners.delete(onStoreChange);
        if (entry.listeners.size === 0) {
          stopConversation(entry);
        }
        evictInactive();
      };
    },
    [conversationId, enabled]
  );

  const snapshot = useSyncExternalStore(
    subscribe,
    () => (enabled && conversationId ? getSnapshot(conversationId) : EMPTY_SNAPSHOT),
    () => EMPTY_SNAPSHOT
  );

  const getTurnActivities = useCallback(
    async (limit = HISTORY_PAGE_LIMIT): Promise<TurnActivity[]> => {
      if (!enabled || !conversationId) return [];
      const entry = getOrCreateEntry(conversationId);
      return loadHistoryPage(entry, { limit }, false);
    },
    [conversationId, enabled]
  );

  const loadMore = useCallback(async (): Promise<boolean> => {
    if (!enabled || !conversationId) return false;
    const entry = store.get(conversationId);
    if (!entry) return false;
    return loadMoreForEntry(entry);
  }, [conversationId, enabled]);

  return {
    activities: enabled ? snapshot.activities : EMPTY_ACTIVITIES,
    activityList: enabled ? snapshot.activityList : EMPTY_LIST,
    hasMore: enabled ? snapshot.hasMore : false,
    isLoadingMore: enabled ? snapshot.isLoadingMore : false,
    getTurnActivities,
    loadMore,
  };
}
