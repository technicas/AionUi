/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TFunction } from 'i18next';

/**
 * REQ-043: normalized view model for the running task list (todo list).
 *
 * Plan messages stay a full-replacement snapshot (`plan.content.entries`).
 * This module only normalizes them for the UI; it has no React or DOM
 * dependencies so it can be unit-tested directly.
 */

export type TodoStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled' | 'skipped';

export type TodoEntryView = {
  id: string;
  text: string;
  activeText?: string;
  status: TodoStatus;
  rawStatus?: string;
};

export type TodoProgress = {
  total: number;
  completed: number;
  in_progress: number;
  failed: number;
  cancelled: number;
  skipped: number;
  pending: number;
};

export type TodoTone = 'running' | 'success' | 'danger' | 'neutral';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Normalize a wire status; unknown values fall back to `pending` (forward compatible). */
export const normalizeTodoStatus = (raw: unknown): TodoStatus => {
  if (typeof raw !== 'string') return 'pending';
  switch (raw.trim().toLowerCase()) {
    case 'in_progress':
    case 'active':
    case 'running':
      return 'in_progress';
    case 'completed':
    case 'done':
      return 'completed';
    case 'failed':
    case 'error':
      return 'failed';
    case 'cancelled':
    case 'canceled':
    case 'stopped':
      return 'cancelled';
    case 'skipped':
      return 'skipped';
    case 'pending':
    default:
      return 'pending';
  }
};

/** Extract normalized entries from a plan message; blank texts are dropped. */
export const normalizeTodoEntries = (message: { content?: unknown } | undefined): TodoEntryView[] => {
  const content = message?.content;
  if (!isRecord(content) || !Array.isArray(content.entries)) return [];

  const entries: TodoEntryView[] = [];
  content.entries.forEach((rawEntry, index) => {
    if (!isRecord(rawEntry)) return;
    const rawText =
      typeof rawEntry.content === 'string' ? rawEntry.content : typeof rawEntry.text === 'string' ? rawEntry.text : '';
    const text = rawText.trim();
    if (!text) return;

    const status = normalizeTodoStatus(rawEntry.status);
    const id = typeof rawEntry.id === 'string' && rawEntry.id.trim() ? rawEntry.id.trim() : `idx:${text}`;
    const activeText =
      typeof rawEntry.active_text === 'string' && rawEntry.active_text.trim() ? rawEntry.active_text.trim() : undefined;
    const rawStatus = typeof rawEntry.status === 'string' ? rawEntry.status : undefined;

    entries.push({
      id: id || `idx:${index}:${text}`,
      text,
      ...(activeText ? { activeText } : {}),
      status,
      ...(rawStatus !== undefined ? { rawStatus } : {}),
    });
  });
  return entries;
};

/** Count entries per visual state. */
export const summarizeTodo = (entries: TodoEntryView[]): TodoProgress => {
  const progress: TodoProgress = {
    total: entries.length,
    completed: 0,
    in_progress: 0,
    failed: 0,
    cancelled: 0,
    skipped: 0,
    pending: 0,
  };
  for (const entry of entries) {
    progress[entry.status] += 1;
  }
  return progress;
};

/**
 * Card tone (3px rail + header mark):
 * running while the turn runs; after it ends: all complete → success, any
 * failed → danger, otherwise neutral.
 */
export const todoTone = (progress: TodoProgress, running: boolean): TodoTone => {
  if (running) return 'running';
  if (progress.total > 0 && progress.completed === progress.total) return 'success';
  if (progress.failed > 0) return 'danger';
  return 'neutral';
};

export const todoStatusKey = (status: TodoStatus): string => {
  switch (status) {
    case 'in_progress':
      return 'conversation.todo.status.inProgress';
    case 'failed':
      return 'conversation.todo.status.failed';
    case 'cancelled':
      return 'conversation.todo.status.cancelled';
    case 'skipped':
      return 'conversation.todo.status.skipped';
    case 'completed':
      return 'conversation.todo.status.completed';
    case 'pending':
    default:
      return 'conversation.todo.status.pending';
  }
};

/** Markdown task list copy payload (full list, independent of expanded/scroll state). */
export const todoToMarkdown = (entries: TodoEntryView[], t: TFunction): string =>
  entries
    .map((entry) => {
      const text = entry.text.replace(/\r?\n/g, ' ');
      if (entry.status === 'completed') return `- [x] ${text}`;
      if (entry.status === 'pending') return `- [ ] ${text}`;
      return `- [ ] ${text} (${t(todoStatusKey(entry.status), { defaultValue: entry.status })})`;
    })
    .join('\n');

/**
 * Default expanded rule agreed 2026-12-20 (option 3):
 * running → expanded; finished → expanded for total ≤ 4, collapsed for total > 4.
 */
export const defaultTodoExpanded = (entries: TodoEntryView[], running: boolean): boolean =>
  running || (entries.length > 0 && entries.length <= 4);

/** Stable identity for a plan snapshot's card/mirror pair. */
export const planKey = (plan: { id?: string; content?: unknown } | undefined): string => {
  const content = plan?.content;
  if (isRecord(content) && typeof content.turn_id === 'string' && content.turn_id.trim()) {
    return content.turn_id.trim();
  }
  return `msg:${plan?.id ?? ''}`;
};
