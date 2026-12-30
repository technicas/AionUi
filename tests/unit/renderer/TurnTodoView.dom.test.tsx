/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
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

  it('renders the in-progress glyph as one spinner span and keeps rows free of control semantics', () => {
    const longText = 'design the card with a deliberately long task title that must stay on a single line';
    const entries = makeEntries([
      { content: 'task pending', status: 'pending' },
      { content: longText, status: 'in_progress', active_text: 'designing the card' },
      { content: 'task done', status: 'completed' },
      { content: 'task failed', status: 'failed' },
      { content: 'task cancelled', status: 'cancelled' },
      { content: 'task skipped', status: 'skipped' },
    ]);
    const { container } = render(<TurnTodoView entries={entries} running variant='card' uid='turn-glyph' />);
    const list = screen.getByTestId('turn-todo-list');
    const rows = Array.from(list.querySelectorAll('[data-testid="turn-todo-item"]')) as HTMLElement[];
    expect(rows).toHaveLength(6);

    const markOf = (row: HTMLElement): HTMLElement => row.querySelector('[aria-hidden="true"]') as HTMLElement;
    // In progress: one flat spinner element, no nested ring + dot structure.
    const activeMark = markOf(rows[1]);
    expect(activeMark.getAttribute('aria-hidden')).toBe('true');
    expect(activeMark.children).toHaveLength(1);
    const spinner = activeMark.firstElementChild as HTMLElement;
    expect(spinner.className).toContain('mkSpin');
    expect(spinner.children).toHaveLength(0);
    // Pending: a plain dot element with no children either.
    const pendingMark = markOf(rows[0]);
    expect(pendingMark.children).toHaveLength(1);
    const dot = pendingMark.firstElementChild as HTMLElement;
    expect(dot.className).toContain('mkPending');
    expect(dot.children).toHaveLength(0);
    // The removed ring/dot classes never render.
    expect(container.querySelector('[class*="mkRing"], [class*="mkDot"]')).toBeNull();

    // Single-line ellipsis relies on the title tooltip carrying the full task text.
    const activeText = within(rows[1]).getByTitle(longText);
    expect(activeText.textContent).toBe(longText);

    // Rows are a status mirror, not controls: nothing inside the list is clickable or single-selectable.
    const interactiveSelector =
      'button, input, select, textarea, a, [role="radio"], [role="checkbox"], [role="option"], [role="tab"], [role="button"], [tabindex]';
    expect(list.querySelectorAll(interactiveSelector)).toHaveLength(0);
    for (const row of rows) {
      expect(row.hasAttribute('tabindex')).toBe(false);
      expect(row.hasAttribute('role')).toBe(false);
    }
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

const todoCssPath = path.resolve(
  process.cwd(),
  'packages/desktop/src/renderer/pages/conversation/Messages/components/TurnTodo/TurnTodo.module.css'
);
const todoCssSource = fs.readFileSync(todoCssPath, 'utf-8');

const cssRule = (selector: string): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = todoCssSource.match(new RegExp(`^${escaped}\\s*\\{([^}]*)\\}`, 'm'));
  return match?.[1] ?? '';
};

describe('P5-1641 TurnTodo compact spec CSS invariants', () => {
  it('replaces the ring + dot glyph with a 4px pending dot and a 12px arc spinner', () => {
    expect(todoCssSource).not.toContain('mkRing');
    expect(todoCssSource).not.toContain('mkDot');
    expect(todoCssSource).not.toContain('td-pulse');

    const pending = cssRule('.mkPending');
    expect(pending).toContain('width: 4px');
    expect(pending).toContain('height: 4px');
    expect(pending).toContain('border: 0');
    expect(pending).toContain('border-radius: 50%');
    expect(pending).toContain('background: color-mix(in srgb, var(--text-secondary) 38%, transparent)');

    const spin = cssRule('.mkSpin');
    expect(spin).toContain('width: 12px');
    expect(spin).toContain('height: 12px');
    expect(spin).toContain('box-sizing: border-box');
    expect(spin).toContain('border-radius: 50%');
    expect(spin).toContain('border: 1.5px solid color-mix(in srgb, var(--primary) 26%, transparent)');
    expect(spin).toContain('border-top-color: var(--primary)');
    expect(spin).toContain('animation: td-spin 0.9s linear infinite');
    expect(todoCssSource).toMatch(/@keyframes\s+td-spin\s*\{\s*to\s*\{\s*transform:\s*rotate\(360deg\);\s*\}\s*\}/);

    // Reduced motion stops the spinner through the explicit .mkSpin entry as well.
    const reducedMotion = todoCssSource.slice(todoCssSource.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reducedMotion).toContain('.mkSpin');
    expect(reducedMotion).toContain('animation: none !important');
  });

  it('keeps the compact 26px row, 32px card header and non-interactive row styling', () => {
    expect(cssRule('.todo')).toContain('margin: 4px 0');
    const head = cssRule('.head');
    expect(head).toContain('min-height: 26px');
    expect(head).toContain('padding: 3px 6px 3px 10px');
    expect(cssRule('.toggle')).toContain('height: 26px');
    const mark = cssRule('.mark');
    expect(mark).toContain('width: 22px');
    expect(mark).toContain('height: 22px');
    expect(mark).toContain('border-radius: 7px');
    expect(cssRule('.meter')).toContain('margin: 0 10px 2px');
    expect(cssRule('.scroll')).toContain('max-height: min(208px, 34vh)');

    const item = cssRule('.item');
    expect(item).toContain('grid-template-columns: 18px minmax(0, 1fr) auto');
    expect(item).toContain('align-items: center');
    expect(item).toContain('min-height: 18px');
    expect(item).toContain('padding: 4px 10px');
    expect(item).not.toContain('cursor');
    expect(todoCssSource).not.toMatch(/\.item[^{}]*:(?:hover|active)\b/);

    const itemMark = cssRule('.itemMark');
    expect(itemMark).toContain('width: 18px');
    expect(itemMark).toContain('height: 18px');

    const itemText = cssRule('.itemText');
    expect(itemText).toContain('font-size: 13px');
    expect(itemText).toContain('line-height: 18px');
    expect(itemText).toContain('-webkit-line-clamp: 1');

    const active = cssRule(".item[data-state='in_progress']");
    expect(active).toContain('background: transparent');
    expect(active).toContain('inset 2px 0 0 var(--primary)');
    expect(cssRule("[dir='rtl'] .item[data-state='in_progress']")).toContain('inset -2px 0 0 var(--primary)');
  });

  it('styles tags as compact badges and drops pill chrome', () => {
    const tag = cssRule('.tag');
    expect(tag).toContain('height: 16px');
    expect(tag).toContain('padding: 0 6px');
    expect(tag).toContain('border: 0');
    expect(tag).toContain('border-radius: 4px');
    expect(tag).toContain('font-size: 11px');
    expect(tag).toContain('line-height: 16px');
    expect(tag).toContain('font-weight: 600');

    const active = cssRule(".tag[data-state='in_progress']");
    expect(active).toContain('color: var(--primary)');
    expect(active).toContain('background: transparent');
    expect(active).toContain('border: 0');
    expect(active).toContain('padding: 0');
    expect(active).toContain('font-weight: 600');

    const failed = cssRule(".tag[data-state='failed']");
    expect(failed).toContain('color: color-mix(in srgb, var(--danger) 60%, var(--text-primary))');
    expect(failed).toContain('background: color-mix(in srgb, var(--danger) 11%, transparent)');
    expect(failed).toContain('border: 0');
    expect(failed).toContain('border-radius: 4px');

    const mutedBlock = todoCssSource.match(
      /^\.tag\[data-state='cancelled'\],\s*\.tag\[data-state='skipped'\]\s*\{([^}]*)\}/m
    );
    const muted = mutedBlock?.[1] ?? '';
    expect(muted).toContain('color: var(--text-secondary)');
    expect(muted).toContain('background: color-mix(in srgb, var(--text-secondary) 10%, transparent)');
    expect(muted).toContain('border: 0');
    expect(muted).toContain('border-radius: 4px');
  });

  it('keeps the bar overrides, narrow container rules and token-only colors', () => {
    const barHead = cssRule(".todo[data-variant='bar'] .head");
    expect(barHead).toContain('padding: 3px 0 3px 8px');
    expect(barHead).toContain('min-height: 24px');
    expect(cssRule(".todo[data-variant='bar'] .toggle")).toContain('height: 24px');
    const barCopy = cssRule(".todo[data-variant='bar'] .copy");
    expect(barCopy).toContain('width: 22px');
    expect(barCopy).toContain('height: 22px');
    expect(cssRule(".todo[data-variant='bar'] .meter")).toContain('margin: 0 8px 2px');
    expect(cssRule(".todo[data-variant='bar'] .scroll")).toContain('max-height: min(18vh, 156px)');
    expect(cssRule(".todo[data-variant='bar'] .item")).toContain('padding-inline: 8px');

    const containerStart = todoCssSource.indexOf('@container (max-width: 430px)');
    const containerEnd = todoCssSource.indexOf('@media (prefers-reduced-motion: reduce)');
    expect(containerStart).toBeGreaterThan(-1);
    expect(containerEnd).toBeGreaterThan(containerStart);
    const narrow = todoCssSource.slice(containerStart, containerEnd);
    expect(narrow).toMatch(/\.now\s*\{\s*display:\s*none;\s*\}/);
    expect(narrow).toMatch(/\.head\s*\{\s*padding-inline:\s*8px 4px;\s*\}/);
    expect(narrow).toMatch(/\.item\s*\{\s*padding-inline:\s*8px;\s*\}/);
    expect(narrow).toMatch(/\.meter\s*\{\s*margin-inline:\s*8px;\s*\}/);

    // Token-only colors: no hex literals and no raw rgb()/hsl() colors.
    expect(todoCssSource).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(todoCssSource).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\(/);
  });
});
