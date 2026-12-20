/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import {
  defaultTodoExpanded,
  normalizeTodoEntries,
  normalizeTodoStatus,
  planKey,
  summarizeTodo,
  todoToMarkdown,
  todoTone,
  type TodoEntryView,
} from '@/common/chat/todo';

const LABELS: Record<string, string> = {
  'conversation.todo.status.pending': 'Pending',
  'conversation.todo.status.inProgress': 'In progress',
  'conversation.todo.status.completed': 'Completed',
  'conversation.todo.status.failed': 'Failed',
  'conversation.todo.status.cancelled': 'Cancelled',
  'conversation.todo.status.skipped': 'Skipped',
};

const t = ((key: string, options?: { defaultValue?: string }) =>
  LABELS[key] ?? options?.defaultValue ?? key) as unknown as TFunction;

const entriesFrom = (entries: unknown[]): TodoEntryView[] => normalizeTodoEntries({ content: { entries } });

describe('normalizeTodoStatus', () => {
  it('maps the ACP baseline and REQ-043 extension statuses', () => {
    expect(normalizeTodoStatus('pending')).toBe('pending');
    expect(normalizeTodoStatus('in_progress')).toBe('in_progress');
    expect(normalizeTodoStatus('active')).toBe('in_progress');
    expect(normalizeTodoStatus('running')).toBe('in_progress');
    expect(normalizeTodoStatus('completed')).toBe('completed');
    expect(normalizeTodoStatus('done')).toBe('completed');
    expect(normalizeTodoStatus('failed')).toBe('failed');
    expect(normalizeTodoStatus('error')).toBe('failed');
    expect(normalizeTodoStatus('cancelled')).toBe('cancelled');
    expect(normalizeTodoStatus('canceled')).toBe('cancelled');
    expect(normalizeTodoStatus('stopped')).toBe('cancelled');
    expect(normalizeTodoStatus('skipped')).toBe('skipped');
  });

  it('falls back to pending for unknown, missing or non-string values', () => {
    expect(normalizeTodoStatus('mystery')).toBe('pending');
    expect(normalizeTodoStatus(undefined)).toBe('pending');
    expect(normalizeTodoStatus(null)).toBe('pending');
    expect(normalizeTodoStatus(42)).toBe('pending');
  });
});

describe('normalizeTodoEntries', () => {
  it('reads content, falls back to text, trims, drops blanks, keeps metadata', () => {
    const entries = entriesFrom([
      { id: 't1', content: '  read code  ', status: 'completed' },
      { text: 'write patch', status: 'active', active_text: '  writing  ' },
      { content: '   ', status: 'pending' },
      { content: '', status: 'done' },
      { content: '  keep unknown  ', status: 'whatever' },
      'not-an-object',
    ]);
    expect(entries).toEqual([
      { id: 't1', text: 'read code', status: 'completed', rawStatus: 'completed' },
      {
        id: 'idx:write patch',
        text: 'write patch',
        activeText: 'writing',
        status: 'in_progress',
        rawStatus: 'active',
      },
      { id: 'idx:keep unknown', text: 'keep unknown', status: 'pending', rawStatus: 'whatever' },
    ]);
  });

  it('returns [] for missing or malformed content', () => {
    expect(normalizeTodoEntries(undefined)).toEqual([]);
    expect(normalizeTodoEntries({})).toEqual([]);
    expect(normalizeTodoEntries({ content: null })).toEqual([]);
    expect(normalizeTodoEntries({ content: { entries: 'nope' } })).toEqual([]);
  });
});

describe('summarizeTodo / todoTone', () => {
  it('counts each normalized state', () => {
    const entries = entriesFrom([
      { content: 'a', status: 'completed' },
      { content: 'b', status: 'in_progress' },
      { content: 'c', status: 'failed' },
      { content: 'd', status: 'cancelled' },
      { content: 'e', status: 'skipped' },
      { content: 'f', status: 'pending' },
      { content: 'g', status: 'unknown' },
    ]);
    expect(summarizeTodo(entries)).toEqual({
      total: 7,
      completed: 1,
      in_progress: 1,
      failed: 1,
      cancelled: 1,
      skipped: 1,
      pending: 2,
    });
  });

  it('derives tone: running first, then all-done success, failed danger, otherwise neutral', () => {
    const done = entriesFrom([{ content: 'a', status: 'completed' }]);
    const failed = entriesFrom([
      { content: 'a', status: 'completed' },
      { content: 'b', status: 'failed' },
    ]);
    const partial = entriesFrom([
      { content: 'a', status: 'completed' },
      { content: 'b', status: 'pending' },
    ]);
    expect(todoTone(summarizeTodo(done), true)).toBe('running');
    expect(todoTone(summarizeTodo(done), false)).toBe('success');
    expect(todoTone(summarizeTodo(failed), false)).toBe('danger');
    expect(todoTone(summarizeTodo(partial), false)).toBe('neutral');
    expect(todoTone(summarizeTodo([]), false)).toBe('neutral');
  });
});

describe('todoToMarkdown', () => {
  it('formats all six states, attaches non-default suffixes and folds newlines', () => {
    const entries = entriesFrom([
      { content: 'done item', status: 'completed' },
      { content: 'pending item', status: 'pending' },
      { content: 'multi\nline item', status: 'in_progress' },
      { content: 'failed item', status: 'failed' },
      { content: 'cancelled item', status: 'cancelled' },
      { content: 'skipped item', status: 'skipped' },
    ]);
    expect(todoToMarkdown(entries, t)).toBe(
      [
        '- [x] done item',
        '- [ ] pending item',
        '- [ ] multi line item (In progress)',
        '- [ ] failed item (Failed)',
        '- [ ] cancelled item (Cancelled)',
        '- [ ] skipped item (Skipped)',
      ].join('\n')
    );
  });
});

describe('defaultTodoExpanded (option 3)', () => {
  const make = (count: number): TodoEntryView[] =>
    entriesFrom(Array.from({ length: count }, (_, index) => ({ content: `item ${index}`, status: 'pending' })));

  it('is always expanded while running (1 / 4 / 5 / 9 items)', () => {
    for (const count of [1, 4, 5, 9]) {
      expect(defaultTodoExpanded(make(count), true)).toBe(true);
    }
  });

  it('expands finished lists with 1–4 items and collapses finished lists with 5+ items', () => {
    expect(defaultTodoExpanded(make(0), false)).toBe(false);
    expect(defaultTodoExpanded(make(1), false)).toBe(true);
    expect(defaultTodoExpanded(make(4), false)).toBe(true); // boundary 4
    expect(defaultTodoExpanded(make(5), false)).toBe(false); // boundary 5
    expect(defaultTodoExpanded(make(6), false)).toBe(false);
    expect(defaultTodoExpanded(make(9), false)).toBe(false);
  });
});

describe('planKey', () => {
  it('prefers turn_id and falls back to the plan message id', () => {
    expect(planKey({ id: 'plan:1', content: { turn_id: 'turn-7' } })).toBe('turn-7');
    expect(planKey({ id: 'plan:1', content: {} })).toBe('msg:plan:1');
    expect(planKey(undefined)).toBe('msg:');
  });
});
