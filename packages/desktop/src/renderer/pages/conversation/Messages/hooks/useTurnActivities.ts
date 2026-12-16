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
import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_CACHED_CONVERSATIONS = 20;

/** Module-level LRU cache: conversation id → turn id → latest snapshot. */
const conversationCache = new Map<string, Record<string, TurnActivity>>();

/** Stable empty reference so classic mode never triggers extra re-renders. */
const EMPTY_ACTIVITIES: Record<string, TurnActivity> = {};

const touchCache = (conversationId: string, value: Record<string, TurnActivity>): void => {
  conversationCache.delete(conversationId);
  conversationCache.set(conversationId, value);
  while (conversationCache.size > MAX_CACHED_CONVERSATIONS) {
    const oldest = conversationCache.keys().next().value;
    if (oldest === undefined) break;
    conversationCache.delete(oldest);
  }
};

const getCached = (conversationId: string): Record<string, TurnActivity> => {
  const cached = conversationCache.get(conversationId);
  if (!cached) return EMPTY_ACTIVITIES;
  touchCache(conversationId, cached);
  return cached;
};

export const resetTurnActivityCacheForTests = (): void => {
  conversationCache.clear();
};

export type UseTurnActivitiesOptions = {
  /** Subscribe/fetch only when the activity-summary renderer is active. */
  enabled?: boolean;
};

export type UseTurnActivitiesResult = {
  /** Latest snapshot per turn id for the current conversation. */
  activities: Record<string, TurnActivity>;
  /** Ordered snapshot list (ascending started_at_ms). */
  activityList: TurnActivity[];
  /** Reserved history fetch; rejects/empty on backends without the route. */
  getTurnActivities: (limit?: number) => Promise<TurnActivity[]>;
};

const normalizePage = (page: TurnActivityPage | undefined): TurnActivity[] => {
  if (!page || !Array.isArray(page.items)) return [];
  return page.items.map((item) => normalizeTurnActivity(item)).filter((item): item is TurnActivity => item !== null);
};

/**
 * TurnActivity store for one conversation.
 *
 * - Filters WS `message.turnActivity` frames by `conversation_id`.
 * - Ignores hidden frames (consult/channel-internal turns).
 * - Applies only strictly newer `revision` snapshots; older/duplicate frames
 *   are dropped, and a revision gap triggers a single-snapshot resync.
 * - Empty map when no events/history exist (old backend → classic fallback).
 */
export function useTurnActivities(
  conversationId: string | undefined,
  options: UseTurnActivitiesOptions = {}
): UseTurnActivitiesResult {
  const enabled = options.enabled !== false;
  const [activities, setActivities] = useState<Record<string, TurnActivity>>(() =>
    enabled && conversationId ? getCached(conversationId) : EMPTY_ACTIVITIES
  );
  const stateRef = useRef<Record<string, TurnActivity>>(activities);
  stateRef.current = activities;
  const conversationIdRef = useRef(conversationId);
  conversationIdRef.current = conversationId;

  const applyActivity = useCallback((activity: TurnActivity, allowResync: boolean): boolean => {
    const local = stateRef.current[activity.turn_id];
    if (!isNewerRevision(local, activity)) return false;
    const hasGap = Boolean(local && activity.revision > local.revision + 1);
    const next = upsertTurnActivity(stateRef.current, activity);
    stateRef.current = next;
    setActivities(next);
    if (conversationIdRef.current) {
      touchCache(conversationIdRef.current, next);
    }
    return allowResync && hasGap;
  }, []);

  const resyncTurn = useCallback(
    (turnId: string) => {
      const convId = conversationIdRef.current;
      if (!convId) return;
      void ipcBridge.conversation.getTurnActivity
        .invoke({ conversation_id: convId, turn_id: turnId })
        .then((raw) => {
          if (conversationIdRef.current !== convId) return;
          const activity = normalizeTurnActivity(raw);
          if (activity && activity.conversation_id === convId) {
            applyActivity(activity, false);
          }
        })
        .catch(() => {
          // Old backend / transient error: the snapshot already carries the running state.
        });
    },
    [applyActivity]
  );

  useEffect(() => {
    if (!enabled || !conversationId) {
      if (stateRef.current !== EMPTY_ACTIVITIES) {
        stateRef.current = EMPTY_ACTIVITIES;
        setActivities(EMPTY_ACTIVITIES);
      }
      return;
    }

    const cached = getCached(conversationId);
    if (cached !== stateRef.current) {
      stateRef.current = cached;
      setActivities(cached);
    }

    const handlePayload = (payload: TurnActivityStreamPayload | undefined) => {
      if (!payload || typeof payload !== 'object') return;
      if (payload.conversation_id !== conversationId) return;
      if (payload.hidden === true) return;
      if (payload.kind && payload.kind !== 'snapshot') return;
      const rawActivity = payload.activity ?? (payload as unknown);
      const activity = normalizeTurnActivity(rawActivity);
      if (!activity || activity.conversation_id !== conversationId) return;
      const needsResync = applyActivity(activity, true);
      if (needsResync) resyncTurn(activity.turn_id);
    };

    const unsubscribe = ipcBridge.conversation.turnActivityStream.on(handlePayload);

    // History API is additive (phase 2); old backends 404 and we keep realtime only.
    void ipcBridge.conversation.listTurnActivities
      .invoke({ conversation_id: conversationId, limit: 20 })
      .then((page) => {
        if (conversationIdRef.current !== conversationId) return;
        for (const activity of normalizePage(page)) {
          if (activity.conversation_id === conversationId) applyActivity(activity, false);
        }
      })
      .catch(() => {});

    return () => {
      unsubscribe();
    };
  }, [applyActivity, conversationId, enabled, resyncTurn]);

  const getTurnActivities = useCallback(
    async (limit = 20): Promise<TurnActivity[]> => {
      if (!conversationId) return [];
      try {
        const page = await ipcBridge.conversation.listTurnActivities.invoke({
          conversation_id: conversationId,
          limit,
        });
        const items = normalizePage(page).filter((item) => item.conversation_id === conversationId);
        for (const item of items) applyActivity(item, false);
        return items;
      } catch {
        return [];
      }
    },
    [applyActivity, conversationId]
  );

  const activityList = Object.values(activities).toSorted((a, b) => a.started_at_ms - b.started_at_ms);

  return { activities, activityList, getTurnActivities };
}
