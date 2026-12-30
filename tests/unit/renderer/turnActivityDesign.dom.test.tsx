/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TurnActivity, TurnActivityBlock } from '@/common/chat/turnActivity';
import type { TurnActivityMessageLike } from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityRowDetail';

vi.mock('@icon-park/react', async (importOriginal) => {
  const ICON_NAMES = [
    'AlarmClock',
    'ApplicationOne',
    'Book',
    'Brain',
    'Caution',
    'CheckOne',
    'Checklist',
    'Close',
    'Comment',
    'Connection',
    'Copy',
    'Down',
    'Edit',
    'FileText',
    'Folder',
    'Forbid',
    'Info',
    'Link',
    'List',
    'Lock',
    'Pause',
    'Right',
    'Robot',
    'Round',
    'Search',
    'Square',
    'Terminal',
    'Time',
    'Tool',
  ];
  const actual = await importOriginal<Record<string, unknown>>();
  const ReactModule = await import('react');
  const mocked: Record<string, unknown> = { ...actual };
  for (const name of ICON_NAMES) {
    mocked[name] = (props: { size?: number; theme?: string }) =>
      ReactModule.createElement('span', {
        'data-icon': name,
        'data-size': props?.size !== undefined ? String(props.size) : undefined,
        'data-theme': props?.theme,
      });
  }
  return mocked;
});

vi.mock('@/common', () => ({
  ipcBridge: {
    database: {
      getConversationMessage: { invoke: vi.fn() },
    },
    fs: { getImageBase64: { invoke: vi.fn() } },
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? _key,
  }),
}));

import TurnActivityRowDetail, {
  extractPlanEntries,
  parseFlatObjectInput,
} from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityRowDetail';
import TurnActivityHeader from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityHeader';
import TurnActivityView from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityView';

const makeBlock = (overrides: Partial<TurnActivityBlock>): TurnActivityBlock => ({
  id: 'block-1',
  seq: 1,
  kind: 'thinking',
  ...overrides,
});

const makeActivity = (overrides: Partial<TurnActivity> = {}): TurnActivity => ({
  conversation_id: 'conv-1',
  turn_id: 'turn-1',
  started_at_ms: 1000,
  status: 'running',
  revision: 1,
  header: { title_kind: 'Working', step_count: 1 },
  blocks: [makeBlock({ id: 'think:1', kind: 'thinking', status: 'running', title_text: '分析' })],
  ...overrides,
});

const cssPath = path.resolve(
  process.cwd(),
  'packages/desktop/src/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivity.module.css'
);
const cssSource = fs.readFileSync(cssPath, 'utf-8');

const cssRule = (selector: string): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = cssSource.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  return match?.[1] ?? '';
};

const toolMessage = (input: unknown, output?: string): TurnActivityMessageLike => ({
  id: 'msg-tool',
  type: 'tool_call',
  content: { call_id: 'call-1', name: 'Read', status: 'completed', input, output },
});

beforeEach(() => {
  const writeText = vi.fn(async () => undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('P5-843 tool detail: flat JSON KV, raw, copy, clip', () => {
  const block = makeBlock({
    id: 'call-1',
    kind: 'tool_call',
    status: 'done',
    raw_name: 'Read',
    detail_ref: { call_id: 'call-1' },
  });

  it('renders flat JSON input as a KV table plus a verbatim raw details view', () => {
    const input = { file_path: 'src/pages/Login.tsx', offset: 1, limit: 40 };
    render(<TurnActivityRowDetail id='detail-kv' block={block} messages={[toolMessage(input)]} />);

    const kv = screen.getByTestId('turn-activity-kv');
    expect(kv.getAttribute('role')).toBe('group');
    const rows = kv.querySelectorAll('dt');
    expect([...rows].map((node) => node.textContent)).toEqual(['file_path', 'offset', 'limit']);
    const values = kv.querySelectorAll('dd');
    expect([...values].map((node) => node.textContent)).toEqual(['src/pages/Login.tsx', '1', '40']);

    const raw = screen.getByTestId('turn-activity-tool-raw');
    expect(raw.tagName).toBe('DETAILS');
    expect(raw.hasAttribute('open')).toBe(false);
    expect(raw.querySelector('summary')?.textContent).toBe('Show raw');
    expect(raw.querySelector('pre')?.textContent).toBe(JSON.stringify(input, null, 2));
    // The raw pre must match the normalized input string verbatim.
    expect(screen.getByTestId('turn-activity-tool-detail').querySelector('pre.rawCode, pre')).toBeTruthy();
  });

  it('falls back to a raw code block for nested JSON and keeps plain command input raw', () => {
    const nested = { command: 'ls', nested: { a: 1 } };
    const { rerender } = render(
      <TurnActivityRowDetail id='detail-nested' block={block} messages={[toolMessage(nested)]} />
    );
    expect(screen.queryByTestId('turn-activity-kv')).not.toBeInTheDocument();
    expect(screen.queryByTestId('turn-activity-tool-raw')).not.toBeInTheDocument();
    const pre = screen.getByTestId('turn-activity-tool-detail').querySelector('pre');
    expect(pre?.textContent).toBe(JSON.stringify(nested, null, 2));

    rerender(<TurnActivityRowDetail id='detail-cmd' block={block} messages={[toolMessage('echo hello')]} />);
    expect(screen.queryByTestId('turn-activity-kv')).not.toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-tool-detail').querySelector('pre')?.textContent).toBe('echo hello');
  });

  it('copies the full input string, switches to Copied for 1.6s, restores, and keeps focus', async () => {
    vi.useFakeTimers();
    const input = { file_path: 'src/a.ts', offset: 1 };
    render(<TurnActivityRowDetail id='detail-copy' block={block} messages={[toolMessage(input)]} />);
    const copy = screen.getByTestId('turn-activity-tool-copy');
    copy.focus();
    fireEvent.click(copy);
    await act(async () => {
      await Promise.resolve();
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(JSON.stringify(input, null, 2));
    expect(copy.getAttribute('data-copied')).toBe('true');
    expect(copy.getAttribute('aria-label')).toBe('Copied');
    expect(copy.textContent).toContain('Copied');
    expect(copy).toHaveFocus();
    expect(screen.getByTestId('turn-activity-tool-copy')).toBe(copy);

    act(() => {
      vi.advanceTimersByTime(1600);
    });
    expect(copy.getAttribute('data-copied')).toBe('false');
    expect(copy.getAttribute('aria-label')).toBe('Copy');
    expect(copy.textContent).toContain('Copy');
  });

  it('clips long output (>6 lines or >280 chars) behind Show all/Collapse and leaves short output unclipped', () => {
    const longOutput = Array.from({ length: 8 }, (_, index) => `line-${index}`).join('\n');
    render(<TurnActivityRowDetail id='detail-long' block={block} messages={[toolMessage('ls', longOutput)]} />);
    const more = screen.getByTestId('turn-activity-tool-more');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    const clipId = more.getAttribute('aria-controls');
    expect(clipId).toBeTruthy();
    const clip = document.getElementById(clipId as string);
    expect(clip).toBeTruthy();
    expect(clip?.querySelector('pre')?.textContent).toContain('line-7');
    expect(more.textContent).toBe('Show all');

    fireEvent.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(more.textContent).toBe('Collapse');
    fireEvent.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(more.textContent).toBe('Show all');

    // Copy still copies the complete raw output, not the clipped view.
    const copyButtons = screen.getAllByTestId('turn-activity-tool-copy');
    const outputCopy = copyButtons[copyButtons.length - 1];
    fireEvent.click(outputCopy);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(longOutput);
  });

  it('does not render the clip toggle for short output', () => {
    render(<TurnActivityRowDetail id='detail-short' block={block} messages={[toolMessage('ls', 'short output')]} />);
    expect(screen.queryByTestId('turn-activity-tool-more')).not.toBeInTheDocument();
  });

  it('parses only non-empty flat objects with primitive values', () => {
    expect(parseFlatObjectInput('{"a":1,"b":"x","c":true,"d":null}')).toEqual([
      { key: 'a', value: '1' },
      { key: 'b', value: 'x' },
      { key: 'c', value: 'true' },
      { key: 'd', value: 'null' },
    ]);
    expect(parseFlatObjectInput('{}')).toBeNull();
    expect(parseFlatObjectInput('{"a":[1]}')).toBeNull();
    expect(parseFlatObjectInput('{"a":{"b":1}}')).toBeNull();
    expect(parseFlatObjectInput('echo hi')).toBeNull();
    expect(parseFlatObjectInput('{broken')).toBeNull();
  });

  it('extracts plan entries with done/active/pending states', () => {
    const entries = extractPlanEntries({
      type: 'plan',
      content: {
        entries: [
          { content: 'a', status: 'completed' },
          { content: 'b', status: 'in_progress' },
          { content: 'c', status: 'pending' },
        ],
      },
    });
    expect(entries).toEqual([
      { text: 'a', state: 'done' },
      { text: 'b', state: 'active' },
      { text: 'c', state: 'pending' },
    ]);
  });
});

describe('P5-843 icons, tones, badge and aria-label', () => {
  it('maps block kinds and tool labels to unified IconPark icons', () => {
    const blocks: TurnActivityBlock[] = [
      makeBlock({
        id: 'b1',
        seq: 1,
        kind: 'tool_group',
        status: 'running',
        children: [makeBlock({ id: 'c1', seq: 2, kind: 'subagent', title_text: 'child' })],
      }),
      makeBlock({ id: 'b2', seq: 2, kind: 'tool_group', group_kind: 'workflow', status: 'running' }),
      makeBlock({ id: 'b3', seq: 3, kind: 'tool_group', group_kind: 'parallel_tasks', status: 'running' }),
      makeBlock({
        id: 'b4',
        seq: 4,
        kind: 'tool_call',
        status: 'done',
        label: { kind: 'read', name: 'Read x' },
      }),
      makeBlock({
        id: 'b5',
        seq: 5,
        kind: 'tool_call',
        status: 'done',
        label: { kind: 'generic', name: 'Tool call x' },
      }),
      makeBlock({ id: 'b6', seq: 6, kind: 'error', status: 'failed', description: 'boom' }),
      makeBlock({ id: 'b7', seq: 7, kind: 'permission', status: 'blocked', title_text: 'Allow?' }),
      makeBlock({ id: 'b8', seq: 8, kind: 'status', title_text: 'stat' }),
    ];
    render(<TurnActivityView activity={makeActivity({ blocks })} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const rows = screen.getAllByTestId('turn-activity-row');
    const iconOf = (row: HTMLElement) =>
      within(row).getByTestId('turn-activity-row-icon').querySelector('[data-icon]')?.getAttribute('data-icon');
    expect(iconOf(rows[0])).toBe('Checklist');
    expect(iconOf(rows[1])).toBe('Connection');
    expect(iconOf(rows[2])).toBe('List');
    expect(iconOf(rows[3])).toBe('FileText');
    expect(iconOf(rows[4])).toBe('Tool');
    expect(iconOf(rows[5])).toBe('Caution');
    expect(iconOf(rows[6])).toBe('Lock');
    expect(iconOf(rows[7])).toBe('Info');

    const rootIcon = rows[3].querySelector('[data-icon]');
    expect(rootIcon?.getAttribute('data-size')).toBe('14');
    expect(
      within(rows[0]).getByTestId('turn-activity-row-arrow').querySelector('[data-icon]')?.getAttribute('data-icon')
    ).toBe('Right');
    // group rows get the toolGroupDesc fallback when they have children.
    expect(within(rows[0]).getByTestId('turn-activity-row-description').textContent).toBe('1 tool calls');
    expect(within(rows[0]).getByTestId('turn-activity-row-icon').getAttribute('data-tone')).toBe('info');
    expect(within(rows[5]).getByTestId('turn-activity-row-icon').getAttribute('data-tone')).toBe('danger');
    expect(within(rows[6]).getByTestId('turn-activity-row-icon').getAttribute('data-tone')).toBe('warning');
  });

  it('maps header status marks to IconPark icons with pulse for running', () => {
    const cases: Array<{ status: TurnActivity['status']; icon: string | null; theme?: string }> = [
      { status: 'running', icon: null },
      { status: 'done', icon: 'CheckOne' },
      { status: 'failed', icon: 'Close' },
      { status: 'stopped', icon: 'Square', theme: 'filled' },
      { status: 'denied', icon: 'Forbid' },
      { status: 'blocked', icon: 'Lock' },
    ];
    for (const item of cases) {
      const { unmount } = render(
        <TurnActivityHeader
          activity={makeActivity({ status: item.status })}
          headerId='h'
          panelId='p'
          expanded={false}
          onToggle={() => {}}
        />
      );
      const header = screen.getByTestId('turn-activity-header');
      const mark = header.querySelector('[data-status]');
      const icon = mark?.querySelector('[data-icon]');
      if (item.icon) {
        expect(icon?.getAttribute('data-icon')).toBe(item.icon);
        if (item.theme) expect(icon?.getAttribute('data-theme')).toBe(item.theme);
      } else {
        expect(mark?.querySelector('[data-icon]')).toBeNull();
        expect(mark?.getAttribute('data-pulse')).toBe('true');
      }
      const arrow = within(header).getByTestId('turn-activity-arrow');
      expect(arrow.querySelector('[data-icon]')?.getAttribute('data-icon')).toBe('Right');
      unmount();
    }
  });

  it('hides the done badge visually (sr-only) and keeps title/status/action in the row aria-label', () => {
    const blocks: TurnActivityBlock[] = [
      makeBlock({
        id: 'done-1',
        kind: 'thinking',
        status: 'done',
        title_text: 'Finished think',
        detail_ref: { call_id: 'c' },
      }),
      makeBlock({
        id: 'fail-1',
        kind: 'tool_call',
        status: 'failed',
        title_text: 'Failed tool',
        detail_ref: { call_id: 'c2' },
      }),
    ];
    render(<TurnActivityView activity={makeActivity({ blocks })} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const rows = screen.getAllByTestId('turn-activity-row');
    const doneStatus = within(rows[0]).getByTestId('turn-activity-row-status');
    expect(doneStatus.textContent).toBe('done');
    expect(doneStatus.getAttribute('data-status')).toBe('done');
    expect(doneStatus.className).toContain('srOnly');
    const failedStatus = within(rows[1]).getByTestId('turn-activity-row-status');
    expect(failedStatus.getAttribute('data-tone')).toBe('danger');

    const toggle = within(rows[0]).getByTestId('turn-activity-row-toggle');
    const label = toggle.getAttribute('aria-label') ?? '';
    expect(label).toContain('Finished think');
    expect(label).toContain('done');
    expect(label).toContain('Show details');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-label')).toContain('Hide details');
  });
});

describe('P5-843 Turn Ledger v2 CSS invariants', () => {
  it('derives tokens from theme variables and contains no hardcoded hex colors', () => {
    const containerRule = cssRule('.container');
    expect(containerRule).toContain('container-type: inline-size');
    expect(containerRule).toContain('color-mix(in srgb, var(--color-text-2) 76%, var(--color-text-3))');
    expect(containerRule).toContain('--ta-rule: var(--color-border-2)');
    expect(containerRule).toContain('--ta-col-meta: 120px');
    expect(cssSource).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it('implements the 4-column table grid, continuous 1px rules and zero row radius', () => {
    const rowRule = cssRule('.row');
    expect(rowRule).toContain('border-block-end: 1px solid var(--ta-rule)');
    const rowHeaderRule = cssRule('.rowHeader');
    expect(rowHeaderRule.replace(/\s+/g, ' ')).toContain(
      'grid-template-columns: 24px minmax(0, 1fr) var(--ta-col-meta) 16px'
    );
    expect(rowHeaderRule).toContain('height: 36px');
    expect(rowHeaderRule).toContain('border-radius: 0');
    const listRule = cssRule('.list');
    expect(listRule).toContain('gap: 0');
    expect(listRule).toContain('padding: 0');
    const detailRule = cssRule('.detail');
    expect(detailRule).toContain('margin: 0');
    expect(detailRule).toContain('border-radius: 0');
    expect(detailRule).toContain('border-block-start: 1px solid var(--ta-rule)');
    expect(detailRule).toContain('padding-inline: 42px 12px');
    expect(cssSource).toMatch(/\.detail::before\s*\{[^}]*inset-inline-start:\s*22px/);
    expect(cssSource).toMatch(/\.detail::before\s*\{[^}]*width:\s*2px/);
    const childrenRule = cssRule('.children');
    expect(childrenRule).toContain('margin-inline-start: 22px');
    expect(childrenRule).toContain('padding-inline-start: 11px');
    expect(childrenRule).toContain('border-inline-start: 1px solid var(--ta-tree-line)');
    expect(childrenRule).toContain('border-block-start: 1px solid var(--ta-rule)');
    expect(cssSource).toMatch(/\.children \.children\s*\{[^}]*margin-inline-start:\s*18px/);
    expect(cssSource).toMatch(/\.children \.children \.children\s*\{[^}]*border-inline-start-style:\s*dashed/);
  });

  it('implements container query, RTL, code bidi isolation and reduced motion', () => {
    expect(cssSource).toContain('@container (max-width: 430px)');
    expect(cssSource).toContain("grid-template-areas:\n      'mark title chev'\n      'mark meta chev'");
    expect(cssSource).toContain("[dir='rtl']");
    expect(cssSource).not.toMatch(/\b(?:margin|padding)-(?:left|right)\s*:/);
    const codeRule = cssRule('.toolDetailContent');
    expect(codeRule).toContain('direction: ltr');
    expect(codeRule).toContain('unicode-bidi: isolate');
    expect(codeRule).toContain('overflow-wrap: anywhere');
    expect(cssSource).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\.pulseDot/);
    const clipRule = cssRule('.clip');
    expect(clipRule).toContain('max-height: 132px');
    // B2: the 360px inner-window rule is gone from the stylesheet.
    expect(cssSource).not.toMatch(/\.listWindowed\b/);
    const listRule = cssRule('.list');
    expect(listRule).not.toMatch(/max-height/);
    expect(listRule).not.toMatch(/overflow(-[xy])?\s*:/);
    const virtualizedRule = cssRule('.virtualizedRow');
    expect(virtualizedRule).toContain('content-visibility: auto');
    expect(virtualizedRule).toContain('contain-intrinsic-size: auto 36px');
  });
});

describe('BUG-162 collapsed summary bar visibility (P5-850 / design v1.4 §4.14)', () => {
  it('exposes data-tone on the header and renders 16px status icons in a tinted mark', () => {
    const cases: Array<{ status: TurnActivity['status']; tone: string; icon: string | null }> = [
      { status: 'running', tone: 'running', icon: null },
      { status: 'done', tone: 'success', icon: 'CheckOne' },
      { status: 'failed', tone: 'danger', icon: 'Close' },
      { status: 'denied', tone: 'danger', icon: 'Forbid' },
      { status: 'blocked', tone: 'warning', icon: 'Lock' },
      { status: 'stopped', tone: 'neutral', icon: 'Square' },
    ];
    for (const item of cases) {
      const { unmount } = render(
        <TurnActivityHeader
          activity={makeActivity({ status: item.status })}
          headerId='h'
          panelId='p'
          expanded={false}
          onToggle={() => {}}
        />
      );
      const header = screen.getByTestId('turn-activity-header');
      expect(header.getAttribute('data-tone')).toBe(item.tone);
      const mark = header.querySelector('[data-status]');
      const icon = mark?.querySelector('[data-icon]');
      if (item.icon) {
        expect(icon?.getAttribute('data-icon')).toBe(item.icon);
        expect(icon?.getAttribute('data-size')).toBe('16');
      } else {
        expect(icon).toBeNull();
        expect(mark?.getAttribute('data-pulse')).toBe('true');
      }
      unmount();
    }
  });

  it('shows the step-count chip on collapsed and expanded headers without duplicating CompletedSteps or counts.steps', () => {
    const base = makeActivity({
      status: 'running',
      header: { title_kind: 'ThinkingText', title_text: '分析', step_count: 3 },
      blocks: [makeBlock({ id: 'b1', seq: 1, kind: 'thinking', status: 'running' })],
    });
    const collapsed = render(<TurnActivityView activity={base} />);
    const chip = screen.getByTestId('turn-activity-steps-chip');
    expect(chip.textContent).toBe('3 steps');
    expect(chip.getAttribute('data-count')).toBe('3');
    collapsed.unmount();

    const expanded = render(
      <TurnActivityHeader activity={base} headerId='h' panelId='p' expanded onToggle={() => {}} />
    );
    expect(screen.getByTestId('turn-activity-steps-chip').textContent).toBe('3 steps');
    expanded.unmount();

    const completed = render(
      <TurnActivityView
        activity={makeActivity({
          status: 'done',
          header: { title_kind: 'CompletedSteps', title_source: 'Completed', step_count: 4 },
          blocks: [makeBlock({ id: 'b1', seq: 1, kind: 'thinking', status: 'done' })],
        })}
      />
    );
    expect(screen.queryByTestId('turn-activity-steps-chip')).not.toBeInTheDocument();
    completed.unmount();

    const withStepsCount = render(
      <TurnActivityView
        activity={makeActivity({
          status: 'done',
          header: { title_kind: 'WorkedFor', title_source: 'Completed', step_count: 4, counts: { steps: 4 } },
          blocks: [makeBlock({ id: 'b1', seq: 1, kind: 'thinking', status: 'done' })],
        })}
      />
    );
    expect(screen.queryByTestId('turn-activity-steps-chip')).not.toBeInTheDocument();
    withStepsCount.unmount();

    const emptyBlocks = render(
      <TurnActivityView
        activity={makeActivity({
          status: 'running',
          header: { title_kind: 'Working', step_count: 2 },
          blocks: [],
        })}
      />
    );
    expect(screen.queryByTestId('turn-activity-steps-chip')).not.toBeInTheDocument();
    emptyBlocks.unmount();
  });

  it('orders the steps chip before count badges and elapsed, and keeps existing chips intact', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-20T10:00:00.000Z'));
    const now = Date.now();
    render(
      <TurnActivityView
        activity={makeActivity({
          status: 'failed',
          started_at_ms: now - 1500,
          ended_at_ms: now,
          header: { title_kind: 'Failed', title_source: 'Status', step_count: 2, counts: { failed: 2 } },
          blocks: [makeBlock({ id: 'b1', seq: 1, kind: 'tool_call', status: 'failed' })],
        })}
      />
    );
    const chips = screen.getByTestId('turn-activity-steps-chip').parentElement;
    const order = [...(chips?.children ?? [])].map((node) => node.getAttribute('data-testid'));
    expect(order).toEqual(['turn-activity-steps-chip', 'turn-activity-count-failed', 'turn-activity-elapsed']);
    expect(screen.getByTestId('turn-activity-count-failed').textContent).toBe('2 failed');
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('1s');
  });

  it('implements the resting surface, rail, tinted mark and chip CSS tokens without hardcoded colors', () => {
    const containerRule = cssRule('.container');
    expect(containerRule).toContain('--ta-rest: color-mix(in srgb, var(--color-fill-2) 60%, transparent)');
    expect(containerRule).toContain('background: var(--ta-rest)');
    expect(containerRule).toContain('border: 1px solid var(--ta-border)');

    const headerRule = cssRule('.headerRow');
    expect(headerRule).toContain('--ta-rail: var(--color-text-3)');
    expect(headerRule).toContain('box-shadow: inset 3px 0 0 color-mix(in srgb, var(--ta-rail) 55%, transparent)');
    expect(cssRule(".headerRow[data-tone='running']")).toContain('--ta-rail: var(--color-primary)');
    expect(cssRule(".headerRow[data-tone='success']")).toContain('--ta-rail: var(--color-success)');
    expect(cssRule(".headerRow[data-tone='danger']")).toContain('--ta-rail: var(--color-danger)');
    expect(cssRule(".headerRow[data-tone='warning']")).toContain('--ta-rail: var(--color-warning)');
    expect(cssSource).toMatch(/\[dir='rtl'\]\s+\.headerRow\s*\{[^}]*inset -3px 0 0/);

    const toggleRule = cssRule('.toggle');
    expect(toggleRule).toContain('min-height: 40px');
    expect(toggleRule).toContain('padding: 8px 10px');
    expect(cssSource).toMatch(/^\.toggle:hover\s*\{[^}]*background: var\(--color-fill-2\)/m);

    const markRule = cssRule('.statusDot');
    expect(markRule).toContain('width: 24px');
    expect(markRule).toContain('height: 24px');
    expect(markRule).toContain('border-radius: 7px');
    expect(markRule).toContain('background: color-mix(in srgb, var(--st) 12%, transparent)');
    expect(cssRule('.markRing')).toContain('color-mix(in srgb, var(--color-primary) 42%, transparent)');
    expect(cssRule('.pulseDot')).toContain('width: 8px');
    expect(cssRule('.pulseDot')).toContain('height: 8px');

    const titleMatch = cssSource.match(/^\.title\s*\{([^}]*)\}/m);
    const titleRule = titleMatch?.[1] ?? '';
    expect(titleRule).toContain('font-size: 14px');
    expect(titleRule).toContain('font-weight: 600');
    expect(titleRule).toContain('letter-spacing: -0.005em');
    expect(cssRule('.arrow')).toContain('color: var(--color-text-2)');
    expect(cssRule('.elapsed')).toContain('background: var(--color-bg-1)');
    const countBadgeRule = cssRule('.countBadge');
    expect(countBadgeRule).toContain('background: var(--color-bg-1)');
    expect(countBadgeRule).toContain('border-color: var(--ta-border)');
    expect(cssSource).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('BUG-165 uniform fixed row heights (P5-866 / design v1.6)', () => {
  it('fixes root rows at 36px and child rows at 32px, single-line with inline description', () => {
    const rowHeaderRule = cssRule('.rowHeader');
    expect(rowHeaderRule).toContain('height: 36px');
    expect(rowHeaderRule).toContain('padding-block: 0');
    expect(rowHeaderRule).toContain('padding-inline: 10px');
    expect(rowHeaderRule).toContain('overflow: hidden');
    expect(rowHeaderRule).not.toContain('min-height');

    const cellRule = cssRule('.rowTitleCell');
    expect(cellRule).toContain('flex-direction: row');
    expect(cellRule).toContain('align-items: baseline');
    expect(cellRule).toContain('gap: 6px');
    expect(cellRule).toContain('overflow: hidden');

    const titleRule = cssRule('.rowTitle');
    expect(titleRule).toContain('flex: 0 1 auto');
    expect(titleRule).toContain('white-space: nowrap');
    expect(titleRule).toContain('text-overflow: ellipsis');

    const descRule = cssRule('.rowDescription');
    expect(descRule).toContain('flex: 0 1 auto');
    expect(descRule).toContain('max-width: 55%');
    expect(descRule).toContain('white-space: nowrap');
    expect(descRule).toContain('text-overflow: ellipsis');

    expect(cssSource).not.toContain('rowTitleExpanded');

    const childHeaderMatch = cssSource.match(/\.row:not\(\[data-depth='0'\]\)\s*>\s*\.rowHeader\s*\{([^}]*)\}/);
    const childHeaderRule = childHeaderMatch?.[1] ?? '';
    expect(childHeaderRule).toContain('height: 32px');
    expect(childHeaderRule).toContain('padding-block: 0');
    expect(childHeaderRule).toContain('padding-inline: 8px 10px');
    expect(childHeaderRule).toContain('overflow: hidden');
    expect(childHeaderRule).not.toContain('min-height');
    expect(cssSource).not.toMatch(/\.row:not\(\[data-depth='0'\]\)\s*>\s*\.rowHeader\s*\{[^}]*padding-block:\s*4px/);
  });

  it('keeps only the header two-row on narrow containers and collapses step rows to one line', () => {
    const narrowStart = cssSource.indexOf('@container (max-width: 430px)');
    expect(narrowStart).toBeGreaterThan(-1);
    const narrow = cssSource.slice(narrowStart);
    expect(narrow).toContain("'mark title chev'\n      'mark meta chev'");
    expect(narrow).toContain("grid-template-areas: 'icon main meta chev'");
    expect(narrow).toContain('grid-template-columns: 24px minmax(0, 1fr) auto 16px');
    expect(narrow).toContain('grid-template-columns: 20px minmax(0, 1fr) auto 16px');
    expect(narrow).toMatch(/\.rowHeader\s+\.rowDescription\s*\{[^}]*display:\s*none/);
    expect(narrow).toMatch(/\.rowHeader\s+\.rowMetaCell\s*\{[^}]*justify-self:\s*end/);
    expect(narrow).not.toContain("'icon main chev'");
  });

  it('keeps the inline row title/description layout when expanded and places details below the header', () => {
    const block = makeBlock({
      id: 'row-height-1',
      seq: 1,
      kind: 'thinking',
      status: 'done',
      title_text: '非常长的标题'.repeat(8),
      description: '一段比较长的描述内容'.repeat(4),
      detail_ref: { call_id: 'call-height-1' },
    });
    render(<TurnActivityView activity={makeActivity({ blocks: [block] })} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const row = screen.getAllByTestId('turn-activity-row')[0];
    const toggle = within(row).getByTestId('turn-activity-row-toggle');
    const title = within(row).getByTestId('turn-activity-row-title');
    const description = within(row).getByTestId('turn-activity-row-description');
    expect(description.parentElement).toBe(title.parentElement);
    expect(title.className).not.toContain('rowTitleExpanded');
    expect(title.className).toContain('rowTitle');
    // Inline siblings in DOM order: title then description inside the main cell.
    expect([...(title.parentElement?.children ?? [])]).toEqual([title, description]);

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(title.className).not.toContain('rowTitleExpanded');
    expect(screen.getByTestId('turn-activity-row-detail')).toBeInTheDocument();
    expect(row.getAttribute('data-expanded')).toBe('true');
  });

  it('renders nested child rows with depth and the same inline title cell structure', () => {
    const parent = makeBlock({
      id: 'parent-group',
      seq: 1,
      kind: 'tool_group',
      group_kind: 'workflow',
      status: 'running',
      title_text: 'Workflow',
      description: '2 running',
      children: [
        makeBlock({
          id: 'child-row',
          seq: 2,
          kind: 'thinking',
          status: 'running',
          title_text: 'Child title',
          description: 'child description',
          detail_ref: { call_id: 'child-call' },
        }),
      ],
    });
    render(<TurnActivityView activity={makeActivity({ blocks: [parent] })} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const parentRow = screen.getAllByTestId('turn-activity-row')[0];
    fireEvent.click(within(parentRow).getByTestId('turn-activity-row-toggle'));
    const child = screen
      .getAllByTestId('turn-activity-row')
      .find((el) => el.getAttribute('data-block-id') === 'child-row')!;
    expect(child.getAttribute('data-depth')).toBe('1');
    const childTitle = within(child).getByTestId('turn-activity-row-title');
    const childDescription = within(child).getByTestId('turn-activity-row-description');
    expect(childDescription.parentElement).toBe(childTitle.parentElement);
    expect([...(childTitle.parentElement?.children ?? [])]).toEqual([childTitle, childDescription]);
  });
});

describe('REQ-044 aionrs background task block rendering', () => {
  it('titles and icons a cross-turn settled workflow group carrying background_task progress as a background task', () => {
    // Card opened in an earlier turn and settled by BashOutput in this turn:
    // the tracker emits a rosterless workflow group whose progress is BackgroundTask.
    const blocks: TurnActivityBlock[] = [
      makeBlock({
        id: 'aionrs-tu-1',
        seq: 1,
        kind: 'tool_group',
        status: 'done',
        group_kind: 'workflow',
        raw_name: 'ExecCommand',
        description: 'npm run dev · bg task bg7k2m · 00:05',
        detail_ref: { call_id: 'aionrs-tu-1', source: 'workflow' },
        progress: {
          kind: 'background_task',
          task_kind: 'bg_task',
          task_id: 'bg7k2m',
          description: 'npm run dev',
          elapsed_ms: 5000,
        },
      }),
    ];
    render(<TurnActivityView activity={makeActivity({ status: 'done', blocks })} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const row = screen.getAllByTestId('turn-activity-row')[0];
    expect(within(row).getByTestId('turn-activity-row-title').textContent).toBe('Background task');
    expect(within(row).getByTestId('turn-activity-row-description').textContent).toBe(
      'npm run dev · bg task bg7k2m · 00:05'
    );
    expect(
      within(row).getByTestId('turn-activity-row-icon').querySelector('[data-icon]')?.getAttribute('data-icon')
    ).toBe('Time');
  });

  it('renders a running launching tool_call block with background_task progress and its detail', () => {
    const blocks: TurnActivityBlock[] = [
      makeBlock({
        id: 'aionrs-tu-1',
        seq: 1,
        kind: 'tool_call',
        status: 'running',
        raw_name: 'ExecCommand',
        description: 'npm run dev · bg task bg7k2m · 00:05',
        detail_ref: { call_id: 'aionrs-tu-1', source: 'tool_call' },
        progress: {
          kind: 'background_task',
          task_kind: 'bg_task',
          task_id: 'bg7k2m',
          description: 'npm run dev',
          elapsed_ms: 5000,
        },
      }),
    ];
    const messages: TurnActivityMessageLike[] = [
      {
        id: 'live-tool-row',
        msg_id: 'turn-msg-1',
        type: 'tool_call',
        content: {
          call_id: 'aionrs-tu-1',
          name: 'ExecCommand',
          status: 'running',
          args: { cmd: 'npm run dev', run_in_background: true },
          output: 'Command running in background with ID: bg7k2m',
        },
      },
    ];
    render(<TurnActivityView activity={makeActivity({ status: 'running', blocks })} messages={messages} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const row = screen.getAllByTestId('turn-activity-row')[0];
    expect(row.getAttribute('data-block-status')).toBe('running');
    expect(within(row).getByTestId('turn-activity-row-title').textContent).toBe('ExecCommand');
    expect(within(row).getByTestId('turn-activity-row-description').textContent).toBe(
      'npm run dev · bg task bg7k2m · 00:05'
    );
    expect(within(row).getByTestId('turn-activity-row-status').textContent).toBe('running');

    fireEvent.click(within(row).getByTestId('turn-activity-row-toggle'));
    const detail = screen.getByTestId('turn-activity-row-detail');
    expect(detail.getAttribute('data-kind')).toBe('tool_call');
    expect(within(detail).getByTestId('turn-activity-tool-detail').textContent).toContain(
      'Command running in background'
    );
    expect(detail.textContent).toContain('npm run dev');
    expect(detail.textContent).toContain('5s');
  });
});

describe('REQ-048 plan approval permission block detail', () => {
  it('matches a plan_approval message and falls back to the plan first line', () => {
    const block = makeBlock({
      id: 'perm:plan-req-1',
      seq: 1,
      kind: 'permission',
      status: 'blocked',
      detail_ref: { message_id: 'plan-msg-1', call_id: 'plan-req-1', source: 'plan_approval' },
    });
    const messages: TurnActivityMessageLike[] = [
      {
        id: 'live-row-1',
        msg_id: 'plan-msg-1',
        type: 'plan_approval',
        content: {
          session_id: 'conv-1',
          request_id: 'plan-req-1',
          plan: '# Refactor plan\n\n- step 1\n- step 2',
        },
      },
    ];
    render(<TurnActivityRowDetail id='d-plan-approval' block={block} messages={messages} />);
    const detail = screen.getByTestId('turn-activity-row-detail');
    expect(detail.getAttribute('data-kind')).toBe('permission');
    expect(detail.textContent).toContain('# Refactor plan');
    expect(detail.textContent).not.toContain('- step 2');
  });
});

describe('BUG-185 P2 CSS details', () => {
  it('toggleEmpty resets narrow-container alignment and disabled toggle keeps neutral text color', () => {
    expect(cssSource).toMatch(
      /\.toggleEmpty\s*\{[^}]*grid-template-areas:\s*'mark title meta'[^}]*align-items:\s*center/
    );
    expect(cssSource).toMatch(/\.toggleEmpty\s*\{[^}]*row-gap:\s*0\b/);
    expect(cssSource).toMatch(
      /\.headerRow\[data-empty='true'\]\s+\.toggle:disabled\s*\{[^}]*color:\s*var\(--color-text-2\)/
    );
  });
});
