/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TFunction } from 'i18next';
import { useSyncExternalStore } from 'react';
import type { SubagentRawStatus } from '@/common/chat/subagent';
import { subagentAnnounceKey, unseenToneOf } from '@/common/chat/subagent';

export type SubagentUnseenTone = 'done' | 'failed';

type UnseenEntry = { tone: SubagentUnseenTone; at: number };

const MAX_UNSEEN_ENTRIES = 200;
export const SUBAGENT_ANNOUNCE_INTERVAL_MS = 700;
export const SUBAGENT_ANNOUNCE_CLEAR_MS = 1500;

let unseen = new Map<string, UnseenEntry>();
const visibility = new Map<string, boolean>();
const unseenListeners = new Set<() => void>();
const announcerListeners = new Set<() => void>();

let announceQueue: string[] = [];
let announceCurrent = '';
let announceTimer: ReturnType<typeof setTimeout> | null = null;
let announcePhase: 'idle' | 'waiting' | 'clearing' = 'idle';
let globalListenersAttached = false;

const notifyUnseen = (): void => {
  for (const listener of unseenListeners) listener();
};

const notifyAnnouncer = (): void => {
  for (const listener of announcerListeners) listener();
};

const isDocumentVisible = (): boolean => {
  if (typeof document === 'undefined') return true;
  return document.visibilityState === 'visible';
};

const isWindowFocused = (): boolean => {
  if (typeof document === 'undefined' || typeof document.hasFocus !== 'function') return true;
  return document.hasFocus();
};

const clearVisibleRowsWhenSeen = (): void => {
  if (!isDocumentVisible() || !isWindowFocused()) return;
  const ids: string[] = [];
  for (const [id, visible] of visibility) {
    if (visible && unseen.has(id)) ids.push(id);
  }
  if (ids.length === 0) return;
  let changed = false;
  for (const id of ids) {
    if (unseen.delete(id)) changed = true;
  }
  if (changed) notifyUnseen();
};

const attachGlobalListeners = (): void => {
  if (globalListenersAttached) return;
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  globalListenersAttached = true;
  document.addEventListener('visibilitychange', clearVisibleRowsWhenSeen);
  window.addEventListener('focus', clearVisibleRowsWhenSeen);
};

/** Mark a terminal subagent row as unseen; only completed/failed produce a badge. */
export const markSubagentUnseen = (id: string, status: 'completed' | 'failed'): void => {
  if (!id) return;
  if (status !== 'completed' && status !== 'failed') return;
  const tone: SubagentUnseenTone = status === 'completed' ? 'done' : 'failed';
  const existing = unseen.get(id);
  if (existing) {
    if (existing.tone === tone) return;
    unseen.set(id, { tone, at: Date.now() });
    notifyUnseen();
    return;
  }
  if (unseen.size >= MAX_UNSEEN_ENTRIES) {
    const oldest = unseen.keys().next().value;
    if (oldest !== undefined) unseen.delete(oldest);
  }
  unseen.set(id, { tone, at: Date.now() });
  notifyUnseen();
};

/** Clear the unseen badge for a row (idempotent). */
export const clearSubagentUnseen = (id: string): void => {
  if (!unseen.delete(id)) return;
  notifyUnseen();
};

/** Record whether a row is visible (>= half in viewport); visible+focused clears the badge. */
export const setSubagentRowVisible = (id: string, visible: boolean): void => {
  if (!id) return;
  attachGlobalListeners();
  if (visibility.get(id) === visible) {
    if (visible && isDocumentVisible() && isWindowFocused()) clearSubagentUnseen(id);
    return;
  }
  visibility.set(id, visible);
  if (visible && isDocumentVisible() && isWindowFocused()) clearSubagentUnseen(id);
};

const scheduleAnnounceTick = (delay: number): void => {
  announceTimer = setTimeout(() => {
    announceTimer = null;
    announceTick();
  }, delay);
};

const scheduleAnnounceClear = (): void => {
  announcePhase = 'clearing';
  announceTimer = setTimeout(() => {
    announceTimer = null;
    announcePhase = 'idle';
    if (announceCurrent !== '') {
      announceCurrent = '';
      notifyAnnouncer();
    }
  }, SUBAGENT_ANNOUNCE_CLEAR_MS);
};

const announceTick = (): void => {
  if (announceQueue.length === 0) {
    if (announceCurrent !== '') {
      scheduleAnnounceClear();
    } else {
      announcePhase = 'idle';
    }
    return;
  }
  const next = announceQueue.shift() as string;
  if (next === announceCurrent) {
    announceCurrent = '';
    notifyAnnouncer();
    announceQueue.unshift(next);
    announcePhase = 'waiting';
    scheduleAnnounceTick(SUBAGENT_ANNOUNCE_INTERVAL_MS);
    return;
  }
  announceCurrent = next;
  notifyAnnouncer();
  if (announceQueue.length === 0) {
    scheduleAnnounceClear();
    return;
  }
  announcePhase = 'waiting';
  scheduleAnnounceTick(SUBAGENT_ANNOUNCE_INTERVAL_MS);
};

const enqueueAnnouncement = (text: string): void => {
  if (!text) return;
  announceQueue.push(text);
  if (announceTimer !== null) {
    if (announcePhase === 'clearing') {
      clearTimeout(announceTimer);
      announceTimer = null;
      announcePhase = 'waiting';
      scheduleAnnounceTick(SUBAGENT_ANNOUNCE_INTERVAL_MS);
    }
    return;
  }
  if (announcePhase === 'idle') announceTick();
};

/**
 * Terminal edge handler shared by activity rows and classic cards: mark unseen
 * when the row is not visible/focused, and queue one polite announcement.
 */
export const notifySubagentTerminal = (id: string, name: string, status: SubagentRawStatus, t: TFunction): void => {
  const tone = unseenToneOf(status);
  if (tone) {
    const visible = visibility.get(id) === true;
    const seen = visible && isDocumentVisible() && isWindowFocused();
    if (!seen) markSubagentUnseen(id, status === 'completed' ? 'completed' : 'failed');
  }
  const key = subagentAnnounceKey(status);
  if (!key) return;
  const text = t(`conversation.turnActivity.${key}`, {
    name,
    defaultValue: `Subagent ${name} ${status}`,
  });
  enqueueAnnouncement(text);
};

const subscribeUnseen = (listener: () => void): (() => void) => {
  unseenListeners.add(listener);
  return () => {
    unseenListeners.delete(listener);
  };
};

const subscribeAnnouncer = (listener: () => void): (() => void) => {
  announcerListeners.add(listener);
  return () => {
    announcerListeners.delete(listener);
  };
};

export const useSubagentUnseen = (id: string): SubagentUnseenTone | null =>
  useSyncExternalStore<SubagentUnseenTone | null>(
    subscribeUnseen,
    () => unseen.get(id)?.tone ?? null,
    (): SubagentUnseenTone | null => null
  );

export const useSubagentAnnouncement = (): string =>
  useSyncExternalStore<string>(
    subscribeAnnouncer,
    () => announceCurrent,
    (): string => ''
  );

export const getSubagentUnseenTone = (id: string): SubagentUnseenTone | null => unseen.get(id)?.tone ?? null;
export const getSubagentAnnouncement = (): string => announceCurrent;

/** Reset all module state for tests (global listeners stay attached once). */
export const resetSubagentUnseenForTest = (): void => {
  if (announceTimer !== null) {
    clearTimeout(announceTimer);
    announceTimer = null;
  }
  announceQueue = [];
  announceCurrent = '';
  announcePhase = 'idle';
  unseen = new Map<string, UnseenEntry>();
  visibility.clear();
  notifyUnseen();
  notifyAnnouncer();
};
