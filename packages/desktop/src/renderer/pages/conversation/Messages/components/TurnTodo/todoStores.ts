/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Shared per-turn stores for REQ-043 TurnTodoView:
 * - card visibility: observed by the in-stream card via IntersectionObserver,
 *   consumed by ConversationPlanBar to decide whether to render the mirror.
 * - expanded override: manual toggle remembered for the session, shared by the
 *   in-stream card and the mirror. Absent override falls back to the computed
 *   default (`defaultTodoExpanded`).
 */

type Listener = () => void;

const cardVisible = new Map<string, boolean>();
const visibilityListeners = new Map<string, Set<Listener>>();
const expandedOverrides = new Map<string, boolean>();
const expandedListeners = new Map<string, Set<Listener>>();

const subscribeKey = (map: Map<string, Set<Listener>>, key: string, listener: Listener): (() => void) => {
  let set = map.get(key);
  if (!set) {
    set = new Set();
    map.set(key, set);
  }
  set.add(listener);
  return () => {
    const current = map.get(key);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) map.delete(key);
  };
};

const emit = (map: Map<string, Set<Listener>>, key: string): void => {
  const listeners = map.get(key);
  if (!listeners) return;
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // A subscriber failure must not break the store.
    }
  }
};

export const getTodoCardVisible = (uid: string): boolean => cardVisible.get(uid) === true;

export const setTodoCardVisibility = (uid: string, visible: boolean): void => {
  if (getTodoCardVisible(uid) === visible) return;
  cardVisible.set(uid, visible);
  emit(visibilityListeners, uid);
};

/** Card visibility as seen by the mirror bar; defaults to false (mirror shows when no card is registered). */
export const useTodoCardVisible = (uid: string): boolean => {
  const subscribe = useCallback((listener: Listener) => subscribeKey(visibilityListeners, uid, listener), [uid]);
  const getSnapshot = useCallback(() => getTodoCardVisible(uid), [uid]);
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
};

export const getTodoExpandedOverride = (uid: string): boolean | undefined => expandedOverrides.get(uid);

export const setTodoExpandedOverride = (uid: string, open: boolean): void => {
  if (expandedOverrides.get(uid) === open) return;
  expandedOverrides.set(uid, open);
  emit(expandedListeners, uid);
};

export const useTodoExpandedState = (uid: string, defaultExpanded: boolean): boolean => {
  const subscribe = useCallback((listener: Listener) => subscribeKey(expandedListeners, uid, listener), [uid]);
  const getSnapshot = useCallback(() => {
    const override = expandedOverrides.get(uid);
    return override === undefined ? defaultExpanded : override;
  }, [uid, defaultExpanded]);
  return useSyncExternalStore(subscribe, getSnapshot, () => defaultExpanded);
};

/** Test-only reset between cases. */
export const resetTodoStoresForTest = (): void => {
  cardVisible.clear();
  visibilityListeners.clear();
  expandedOverrides.clear();
  expandedListeners.clear();
};
