/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeTodoEntries, type TodoEntryView } from '@/common/chat/todo';

const { copyTextMock } = vi.hoisted(() => ({ copyTextMock: vi.fn() }));

vi.mock('@/renderer/utils/ui/clipboard', () => ({
  copyText: (...args: unknown[]) => copyTextMock(...args),
}));

const DICT: Record<string, string> = {
  'conversation.todo.title': 'Task list',
  'conversation.todo.expand': 'Expand task list',
  'conversation.todo.collapse': 'Collapse task list',
  'conversation.todo.copy': 'Copy list',
  'conversation.todo.now': 'Now: {{content}}',
  'conversation.todo.progressLabel': '{{completed}} of {{total}} done',
  'conversation.planBar.progress': '{{completed}}/{{total}}',
  'conversation.turnActivity.failedCount': '{{count}} failed',
  'conversation.turnActivity.copied': 'Copied',
  'conversation.todo.status.pending': 'Pending',
  'conversation.todo.status.inProgress': 'In progress',
  'conversation.todo.status.completed': 'Completed',
  'conversation.todo.status.failed': 'Failed',
  'conversation.todo.status.cancelled': 'Cancelled',
  'conversation.todo.status.skipped': 'Skipped',
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      let value = DICT[key] ?? key;
      if (params) {
        for (const [name, raw] of Object.entries(params)) {
          if (name === 'defaultValue') continue;
          value = value.replaceAll(`{{${name}}}`, String(raw));
        }
      }
      return value;
    },
  }),
}));

import TurnTodoView from '@/renderer/pages/conversation/Messages/components/TurnTodo/TurnTodoView';
import { resetTodoStoresForTest } from '@/renderer/pages/conversation/Messages/components/TurnTodo/todoStores';
import { TurnActivityScrollAnchorContext } from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityScrollAnchorContext';

const makeEntries = (items: Array<{ content: string; status?: string; active_text?: string; id?: string }>) =>
  normalizeTodoEntries({ content: { entries: items } });

const makeFlat = (count: number): TodoEntryView[] =>
  makeEntries(Array.from({ length: count }, (_, index) => ({ content: `task ${index}`, status: 'completed' })));

const THREE_RUNNING: TodoEntryView[] = makeEntries([
  { content: 'read the readme', status: 'completed', id: 'a' },
  { content: 'design the card', status: 'in_progress', active_text: 'designing the card', id: 'b' },
  { content: 'write the tests', status: 'pending', id: 'c' },
]);

beforeEach(() => {
  resetTodoStoresForTest();
  copyTextMock.mockReset();
  copyTextMock.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  resetTodoStoresForTest();
  vi.useRealTimers();
});

describe('TurnTodoView rendering', () => {
  it('renders all six states with tags, sr-only labels and aria-current', () => {
    const entries = makeEntries([
      { content: 'task pending', status: 'pending' },
      { content: 'task active', status: 'in_progress' },
      { content: 'task done', status: 'completed' },
      { content: 'task failed', status: 'failed' },
      { content: 'task cancelled', status: 'cancelled' },
      { content: 'task skipped', status: 'skipped' },
    ]);
    const { container } = render(<TurnTodoView entries={entries} running={false} variant='card' uid='turn-6' />);
    const rows = Array.from(
      container.querySelectorAll('[data-testid="turn-todo-list"] [data-testid="turn-todo-item"]')
    ) as HTMLElement[];
    expect(rows).toHaveLength(6);
    expect(rows.map((row) => row.getAttribute('data-state'))).toEqual([
      'pending',
      'in_progress',
      'completed',
      'failed',
      'cancelled',
      'skipped',
    ]);
    expect(rows[1].getAttribute('aria-current')).toBe('step');
    expect(rows[0].getAttribute('aria-current')).toBeNull();

    // Visible tags for non-default states.
    expect(within(rows[1]).getByTestId('turn-todo-tag').textContent).toBe('In progress');
    expect(within(rows[3]).getByTestId('turn-todo-tag').textContent).toBe('Failed');
    expect(within(rows[4]).getByTestId('turn-todo-tag').textContent).toBe('Cancelled');
    expect(within(rows[5]).getByTestId('turn-todo-tag').textContent).toBe('Skipped');
    // Pending/completed expose their status via sr-only text.
    expect(within(rows[0]).queryByTestId('turn-todo-tag')).toBeNull();
    expect(within(rows[2]).queryByTestId('turn-todo-tag')).toBeNull();
    expect(rows[0].textContent).toContain('Pending');
    expect(rows[2].textContent).toContain('Completed');
  });

  it('exposes header, progressbar semantics, failed badge, now text and separate copy button', () => {
    const entries = makeEntries([
      { content: 'done item', status: 'completed' },
      { content: 'active item', status: 'in_progress', active_text: 'running it' },
      { content: 'broken item', status: 'failed' },
      { content: 'todo item', status: 'pending' },
    ]);
    render(<TurnTodoView entries={entries} running variant='card' uid='turn-4' />);
    const root = screen.getByTestId('turn-todo');
    expect(root.getAttribute('data-tone')).toBe('running');
    expect(root.getAttribute('data-expanded')).toBe('true');
    expect(root.getAttribute('data-variant')).toBe('card');

    const toggle = screen.getByTestId('turn-todo-toggle');
    const listWrap = screen.getByTestId('turn-todo-list-wrap');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-controls')).toBe(listWrap.id);
    expect(toggle.getAttribute('aria-label')).toBe('Collapse task list');
    expect(listWrap.hasAttribute('hidden')).toBe(false);

    expect(screen.getByTestId('turn-todo-progress').textContent).toBe('1/4');
    expect(screen.getByTestId('turn-todo-failed').textContent).toBe('1 failed');
    expect(screen.getByTestId('turn-todo-now').textContent).toBe('Now: running it');

    const meter = screen.getByTestId('turn-todo-meter');
    expect(meter.getAttribute('role')).toBe('progressbar');
    expect(meter.getAttribute('aria-valuemin')).toBe('0');
    expect(meter.getAttribute('aria-valuemax')).toBe('4');
    expect(meter.getAttribute('aria-valuenow')).toBe('1');
    expect(meter.getAttribute('aria-valuetext')).toBe('1 of 4 done');
    const segments = Array.from(meter.children) as HTMLElement[];
    expect(segments.map((segment) => segment.style.width)).toEqual(['25%', '25%', '25%', '25%']);

    const copy = screen.getByTestId('turn-todo-copy');
    expect(copy.getAttribute('aria-label')).toBe('Copy list');
    expect(copy).not.toBe(toggle);
    // Card variant owns the polite live region; the mirror bar does not.
    expect(screen.getByTestId('turn-todo-live').textContent).toBe('1 of 4 done');
  });

  it('returns nothing for an empty list and renders no live region in the bar variant', () => {
    const { container, rerender } = render(<TurnTodoView entries={[]} running variant='card' uid='turn-empty' />);
    expect(container.innerHTML).toBe('');

    rerender(<TurnTodoView entries={THREE_RUNNING} running variant='bar' uid='turn-bar' />);
    expect(screen.getByTestId('turn-todo').getAttribute('data-variant')).toBe('bar');
    expect(screen.queryByTestId('turn-todo-live')).toBeNull();
    expect(screen.getByTestId('turn-todo-toggle').getAttribute('aria-label')).toBe('Collapse task list');
  });

  it('wraps long lists (>8 items) in the scroll container; bar variant always scrolls', () => {
    const nine = makeEntries(
      Array.from({ length: 9 }, (_, index) => ({
        content: `item ${index}`,
        status: index === 0 ? 'in_progress' : 'pending',
      }))
    );
    const { rerender } = render(<TurnTodoView entries={THREE_RUNNING} running variant='card' uid='turn-s1' />);
    expect(screen.queryByTestId('turn-todo-scroll')).toBeNull();

    rerender(<TurnTodoView entries={nine} running variant='card' uid='turn-s2' />);
    expect(screen.getByTestId('turn-todo-scroll')).toBeTruthy();

    rerender(<TurnTodoView entries={THREE_RUNNING} running variant='bar' uid='turn-s3' />);
    expect(screen.getByTestId('turn-todo-scroll')).toBeTruthy();
  });

  it('computes tone: running / all-complete success / failed danger / neutral', () => {
    const allDone = makeEntries([
      { content: 'a', status: 'completed' },
      { content: 'b', status: 'completed' },
    ]);
    const withFailed = makeEntries([
      { content: 'a', status: 'completed' },
      { content: 'b', status: 'failed' },
    ]);
    const partial = makeEntries([
      { content: 'a', status: 'completed' },
      { content: 'b', status: 'pending' },
    ]);
    const { rerender } = render(<TurnTodoView entries={allDone} running={false} variant='card' uid='turn-tone-1' />);
    expect(screen.getByTestId('turn-todo').getAttribute('data-tone')).toBe('success');
    expect(screen.getByTestId('turn-todo-meter').getAttribute('aria-valuenow')).toBe('2');

    rerender(<TurnTodoView entries={allDone} running variant='card' uid='turn-tone-1' />);
    expect(screen.getByTestId('turn-todo').getAttribute('data-tone')).toBe('running');

    rerender(<TurnTodoView entries={withFailed} running={false} variant='card' uid='turn-tone-2' />);
    expect(screen.getByTestId('turn-todo').getAttribute('data-tone')).toBe('danger');

    rerender(<TurnTodoView entries={partial} running={false} variant='card' uid='turn-tone-3' />);
    expect(screen.getByTestId('turn-todo').getAttribute('data-tone')).toBe('neutral');
  });
});

describe('TurnTodoView expand/collapse (option 3 thresholds)', () => {
  it('running lists default expanded (even with 5 items)', () => {
    render(<TurnTodoView entries={makeFlat(5)} running variant='card' uid='turn-run-5' />);
    expect(screen.getByTestId('turn-todo-toggle').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('turn-todo-list-wrap').hasAttribute('hidden')).toBe(false);
  });

  it('finished 4 items stay expanded, can be collapsed by toggle, and override survives default changes', () => {
    const { rerender } = render(
      <TurnTodoView entries={makeFlat(4)} running={false} variant='card' uid='turn-done-4' />
    );
    const toggle = screen.getByTestId('turn-todo-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Collapse task list');

    fireEvent.click(toggle);
    expect(screen.getByTestId('turn-todo-toggle').getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByTestId('turn-todo-list-wrap').hasAttribute('hidden')).toBe(true);
    expect(screen.getByTestId('turn-todo-toggle').getAttribute('aria-label')).toBe('Expand task list');
    expect(screen.getByTestId('turn-todo-progress').textContent).toBe('4/4');

    // Manual override wins over recomputed defaults while the same uid lives.
    rerender(<TurnTodoView entries={makeFlat(4)} running variant='card' uid='turn-done-4' />);
    expect(screen.getByTestId('turn-todo-toggle').getAttribute('aria-expanded')).toBe('false');
  });

  it('finished 5 items default collapsed and expand on toggle', () => {
    render(<TurnTodoView entries={makeFlat(5)} running={false} variant='card' uid='turn-done-5' />);
    const root = screen.getByTestId('turn-todo');
    expect(root.getAttribute('data-tone')).toBe('success');
    expect(screen.getByTestId('turn-todo-toggle').getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByTestId('turn-todo-list-wrap').hasAttribute('hidden')).toBe(true);

    fireEvent.click(screen.getByTestId('turn-todo-toggle'));
    expect(screen.getByTestId('turn-todo-toggle').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('turn-todo-list-wrap').hasAttribute('hidden')).toBe(false);
  });

  it('calls the outer scroll-anchor capture before toggling', () => {
    const capture = vi.fn();
    render(
      <TurnActivityScrollAnchorContext.Provider value={capture}>
        <TurnTodoView entries={makeFlat(4)} running={false} variant='card' uid='turn-anchor' />
      </TurnActivityScrollAnchorContext.Provider>
    );
    fireEvent.click(screen.getByTestId('turn-todo-toggle'));
    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture.mock.calls[0][0]).toBeInstanceOf(HTMLElement);
  });
});

describe('TurnTodoView copy', () => {
  it('copies the full Markdown list, flips to copied state and resets after 1.6s', async () => {
    vi.useFakeTimers();
    render(<TurnTodoView entries={THREE_RUNNING} running variant='card' uid='turn-copy' />);
    const copy = screen.getByTestId('turn-todo-copy');
    await act(async () => {
      fireEvent.click(copy);
      await Promise.resolve();
    });
    expect(copyTextMock).toHaveBeenCalledTimes(1);
    expect(copyTextMock).toHaveBeenCalledWith(
      ['- [x] read the readme', '- [ ] design the card (In progress)', '- [ ] write the tests'].join('\n')
    );
    expect(screen.getByTestId('turn-todo-copy').getAttribute('data-copied')).toBe('true');
    expect(screen.getByTestId('turn-todo-copy').getAttribute('aria-label')).toBe('Copied');

    await act(async () => {
      vi.advanceTimersByTime(1600);
    });
    expect(screen.getByTestId('turn-todo-copy').getAttribute('data-copied')).toBe('false');
    expect(screen.getByTestId('turn-todo-copy').getAttribute('aria-label')).toBe('Copy list');
  });
});
