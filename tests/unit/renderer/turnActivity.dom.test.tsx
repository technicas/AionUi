/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TurnActivity, TurnActivityBlock } from '@/common/chat/turnActivity';
import type { TurnActivityMessageLike } from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityRowDetail';

const getConversationMessageInvoke = vi.fn();

vi.mock('@/common', () => ({
  ipcBridge: {
    database: {
      getConversationMessage: { invoke: (...args: unknown[]) => getConversationMessageInvoke(...args) },
    },
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? _key,
  }),
}));

import TurnActivityView from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityView';
import TurnActivityPanel, {
  EARLIER_BATCH_SIZE,
  WINDOWING_BLOCK_THRESHOLD,
} from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityPanel';
import TurnActivityRowDetail, {
  findDetailMessage,
} from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityRowDetail';
import {
  TurnActivityOuterScrollContext,
  TurnActivityScrollAnchorContext,
} from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityScrollAnchorContext';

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
  header: { title_kind: 'ThinkingText', title_text: '分析登录流程', title_source: 'ThinkingFirstLine', step_count: 1 },
  blocks: [makeBlock({ id: 'think:1', kind: 'thinking', status: 'running', title_text: '分析登录流程' })],
  ...overrides,
});

const findRow = (blockId: string): HTMLElement =>
  screen.getAllByTestId('turn-activity-row').find((el) => el.getAttribute('data-block-id') === blockId)!;

const expandGroup = (blockId: string): { row: HTMLElement; header: HTMLElement } => {
  fireEvent.click(screen.getByTestId('turn-activity-toggle'));
  const row = findRow(blockId);
  const header = within(row).getByTestId('turn-activity-row-toggle');
  fireEvent.click(header);
  return { row, header };
};

beforeEach(() => {
  getConversationMessageInvoke.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
});

describe('TurnActivityView disclosure and accessibility', () => {
  it('is collapsed by default, wired with aria-controls/aria-labelledby, and toggles', () => {
    render(<TurnActivityView activity={makeActivity()} messages={[]} conversationId='conv-1' />);

    const toggle = screen.getByTestId('turn-activity-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('turn-activity-panel')).not.toBeInTheDocument();

    const controls = toggle.getAttribute('aria-controls');
    expect(controls).toBeTruthy();

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const panel = screen.getByTestId('turn-activity-panel');
    expect(panel.id).toBe(controls);
    expect(panel.getAttribute('role')).toBe('region');
    const title = screen.getByTestId('turn-activity-title');
    expect(panel.getAttribute('aria-labelledby')).toBe(title.id);

    const list = screen.getByRole('list');
    expect(list).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBe(1);

    fireEvent.click(toggle);
    expect(screen.queryByTestId('turn-activity-panel')).not.toBeInTheDocument();
  });

  it('is operable by keyboard (native button Enter/Space)', async () => {
    const user = userEvent.setup();
    render(<TurnActivityView activity={makeActivity()} />);
    const toggle = screen.getByTestId('turn-activity-toggle');
    expect(toggle.tagName).toBe('BUTTON');

    await user.tab();
    expect(toggle).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    await user.keyboard('[Space]');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('TurnActivityHeader titles and elapsed clock', () => {
  it('renders model title_text verbatim and fixed approval word without auto-expanding', () => {
    render(
      <TurnActivityView
        activity={makeActivity({
          header: { title_kind: 'WaitingApproval', step_count: 1 },
          blocks: [makeBlock({ id: 'perm:1', kind: 'permission', status: 'pending' })],
        })}
      />
    );
    const title = screen.getByTestId('turn-activity-title');
    expect(title.textContent).toBe('Waiting for approval');
    expect(title.getAttribute('data-verbatim')).toBe('false');
    expect(screen.getByTestId('turn-activity-blocked-hint')).toBeInTheDocument();
    expect(screen.queryByTestId('turn-activity-panel')).not.toBeInTheDocument();

    const verbatim = render(<TurnActivityView activity={makeActivity()} />);
    const titles = screen.getAllByTestId('turn-activity-title');
    const modelTitle = titles[titles.length - 1];
    expect(modelTitle.textContent).toBe('分析登录流程');
    expect(modelTitle.getAttribute('data-verbatim')).toBe('true');
    verbatim.unmount();
  });

  it('shows elapsed seconds only after 5s, ticks every second, and pauses while hidden', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const now = Date.now();

    const { rerender } = render(<TurnActivityView activity={makeActivity({ started_at_ms: now - 4000 })} />);
    expect(screen.queryByTestId('turn-activity-elapsed')).not.toBeInTheDocument();

    rerender(<TurnActivityView activity={makeActivity({ started_at_ms: now - 6000 })} />);
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('6s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('7s');

    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('7s');

    // Visible again: recomputed from the absolute start (7s elapsed + 3s hidden).
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('10s');
  });

  it('stops the clock at ended_at_ms for terminal turns', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const now = Date.now();
    render(
      <TurnActivityView
        activity={makeActivity({
          status: 'done',
          started_at_ms: now - 10000,
          ended_at_ms: now - 2000,
          header: { title_kind: 'CompletedSteps', step_count: 2, title_source: 'Completed' },
        })}
      />
    );
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('2 steps');
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('8s');
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('8s');
  });
});

describe('TurnActivity rows and details', () => {
  it('renders blocks in order and expands thinking detail from legacy messages', () => {
    const messages: TurnActivityMessageLike[] = [
      { id: 'msg-think', type: 'thinking', content: { content: '完整思考原文' } },
      {
        id: 'msg-tool',
        type: 'tool_call',
        content: { call_id: 'call-1', name: 'Bash', status: 'completed', input: { command: 'ls' } },
      },
    ];
    const activity = makeActivity({
      blocks: [
        makeBlock({
          id: 'think:1',
          seq: 1,
          kind: 'thinking',
          title_text: '分析登录流程',
          detail_ref: { message_id: 'msg-think' },
          status: 'done',
        }),
        makeBlock({
          id: 'call-1',
          seq: 2,
          kind: 'tool_call',
          raw_name: 'Bash',
          detail_ref: { call_id: 'call-1' },
          status: 'done',
        }),
        makeBlock({ id: 'future:1', seq: 3, kind: 'future_block', title_text: '未来块' }),
      ],
    });
    render(<TurnActivityView activity={activity} messages={messages} conversationId='conv-1' />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));

    const rows = screen.getAllByTestId('turn-activity-row');
    expect(rows.map((row) => row.getAttribute('data-block-id'))).toEqual(['think:1', 'call-1', 'future:1']);
    expect(screen.getAllByTestId('turn-activity-row-title').map((el) => el.textContent)).toEqual([
      '分析登录流程',
      'Bash',
      '未来块',
    ]);

    const rowToggle = screen.getAllByTestId('turn-activity-row-toggle')[0];
    expect(rowToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(rowToggle);
    expect(rowToggle.getAttribute('aria-expanded')).toBe('true');
    const detail = screen.getByTestId('turn-activity-row-detail');
    expect(detail.id).toBe(rowToggle.getAttribute('aria-controls'));
    expect(screen.getByTestId('turn-activity-detail-text').textContent).toBe('完整思考原文');

    fireEvent.click(rowToggle);
    expect(screen.queryByTestId('turn-activity-row-detail')).not.toBeInTheDocument();
  });

  it('lazily loads a missing detail message and supports retry after failure', async () => {
    getConversationMessageInvoke.mockRejectedValueOnce(new Error('network'));
    const block = makeBlock({
      id: 'think:lazy',
      kind: 'thinking',
      detail_ref: { message_id: 'msg-lazy' },
    });
    render(<TurnActivityRowDetail id='detail-1' block={block} messages={[]} conversationId='conv-1' />);
    await waitFor(() =>
      expect(screen.getByTestId('turn-activity-row-detail').getAttribute('data-state')).toBe('error')
    );
    expect(getConversationMessageInvoke).toHaveBeenCalledWith({
      conversation_id: 'conv-1',
      message_id: 'msg-lazy',
    });

    getConversationMessageInvoke.mockResolvedValueOnce({
      id: 'msg-lazy',
      type: 'thinking',
      content: { content: '懒加载的思考原文' },
    });
    fireEvent.click(screen.getByTestId('turn-activity-detail-retry'));
    await waitFor(() => expect(screen.getByTestId('turn-activity-detail-text').textContent).toBe('懒加载的思考原文'));
  });

  it('degrades unsupported blocks to description or noDetails', () => {
    const withDescription = makeBlock({ id: 'b1', kind: 'future_block', description: '降级描述' });
    const { rerender } = render(<TurnActivityRowDetail id='d1' block={withDescription} messages={[]} />);
    expect(screen.getByTestId('turn-activity-detail-text').textContent).toBe('降级描述');

    rerender(<TurnActivityRowDetail id='d1' block={makeBlock({ id: 'b2', kind: 'future_block' })} messages={[]} />);
    expect(screen.getByTestId('turn-activity-detail-empty').textContent).toBe('No details available');
  });

  it('renders an elicitation detail from the server message prompt', () => {
    const block = makeBlock({
      id: 'elicit:1',
      kind: 'permission',
      status: 'done',
      detail_ref: { message_id: 'msg-elicit' },
    });
    const messages: TurnActivityMessageLike[] = [
      {
        id: 'msg-elicit',
        type: 'elicitation',
        content: {
          request_id: 'elicit-1',
          server: 'aionui-cua',
          message: 'Allow CUA to control Notepad?',
          requested_schema: { type: 'object' },
        },
      },
    ];
    render(<TurnActivityRowDetail id='detail-elicit' block={block} messages={messages} />);
    expect(screen.getByTestId('turn-activity-detail-text').textContent).toBe('Allow CUA to control Notepad?');
    expect(findDetailMessage(block, messages)?.id).toBe('msg-elicit');
  });
});

describe('TurnActivityPanel auto-follow', () => {
  it('renders no new-steps control on manual scroll; only the truncation note stays', () => {
    const initialBlocks = [
      makeBlock({ id: 'b1', seq: 1, kind: 'thinking', title_text: 'one' }),
      makeBlock({ id: 'b2', seq: 2, kind: 'thinking', title_text: 'two' }),
    ];
    const { rerender } = render(
      <TurnActivityPanel
        id='panel-1'
        headerId='header-1'
        activity={makeActivity({ revision: 1, truncated: true, blocks: initialBlocks })}
      />
    );
    const list = screen.getByTestId('turn-activity-list');
    let scrollHeight = 500;
    Object.defineProperty(list, 'scrollHeight', { configurable: true, get: () => scrollHeight });
    Object.defineProperty(list, 'clientHeight', { configurable: true, value: 200 });
    list.scrollTop = 0;
    fireEvent.scroll(list);

    scrollHeight = 700;
    rerender(
      <TurnActivityPanel
        id='panel-1'
        headerId='header-1'
        activity={makeActivity({
          revision: 2,
          truncated: true,
          blocks: [...initialBlocks, makeBlock({ id: 'b3', seq: 3, kind: 'thinking', title_text: 'three' })],
        })}
      />
    );
    expect(screen.queryByTestId('turn-activity-new-steps')).not.toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-truncated')).toBeInTheDocument();
    // The list is natural (no inner scroll), so the manual scroll position is untouched.
    expect(list.scrollTop).toBe(0);
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(3);

    rerender(
      <TurnActivityPanel
        id='panel-1'
        headerId='header-1'
        activity={makeActivity({ revision: 3, truncated: false, blocks: initialBlocks })}
      />
    );
    expect(screen.queryByTestId('turn-activity-new-steps')).not.toBeInTheDocument();
    expect(screen.queryByTestId('turn-activity-truncated')).not.toBeInTheDocument();
  });
});

describe('M4 completed header counts and terminal elapsed', () => {
  it('shows terminal elapsed under 5s and appends nonzero counts to CompletedSteps', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const now = Date.now();
    render(
      <TurnActivityView
        activity={makeActivity({
          status: 'done',
          started_at_ms: now - 2000,
          ended_at_ms: now,
          header: {
            title_kind: 'CompletedSteps',
            title_source: 'Completed',
            step_count: 3,
            counts: { failed: 1, denied: 2, blocked: 0, stopped: 0, done: 4 },
          },
          blocks: [],
        })}
      />
    );
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('3 steps · 1 failed · 2 denied');
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('2s');
    // Counts are already part of the title for CompletedSteps.
    expect(screen.queryByTestId('turn-activity-count-failed')).not.toBeInTheDocument();
  });

  it('interpolates duration into WorkedFor and renders count badges for other terminal kinds', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const now = Date.now();
    const workedFor = render(
      <TurnActivityView
        activity={makeActivity({
          status: 'done',
          started_at_ms: now - 2500,
          ended_at_ms: now,
          header: { title_kind: 'WorkedFor', title_source: 'Completed', step_count: 0 },
          blocks: [],
        })}
      />
    );
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('Worked for 2s');
    // Duration lives in the title for WorkedFor; no duplicate elapsed chip.
    expect(screen.queryByTestId('turn-activity-elapsed')).not.toBeInTheDocument();
    workedFor.unmount();

    render(
      <TurnActivityView
        activity={makeActivity({
          status: 'failed',
          started_at_ms: now - 1500,
          ended_at_ms: now,
          header: {
            title_kind: 'Failed',
            title_source: 'Status',
            step_count: 2,
            counts: { failed: 2, denied: 1, blocked: 0, stopped: 0 },
          },
          blocks: [],
        })}
      />
    );
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('Failed');
    expect(screen.getByTestId('turn-activity-count-failed').textContent).toBe('2 failed');
    expect(screen.getByTestId('turn-activity-count-denied').textContent).toBe('1 denied');
    expect(screen.queryByTestId('turn-activity-count-blocked')).not.toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('1s');
  });
});

describe('M7 structured progress in row detail', () => {
  it('renders preserved REQ-035 workflow progress fields in the detail panel', () => {
    const block = makeBlock({
      id: 'toolu_wf',
      kind: 'tool_group',
      group_kind: 'workflow',
      title_text: 'Workflow',
      progress: {
        kind: 'workflow',
        phase: { index: 1, title: 'Phase A', done: 1, known: 2 },
        agent_label: 'Agent Alpha',
        agents_count: 2,
        tokens: 1234,
        elapsed_ms: 5600,
        description: 'workflow desc',
        phases: [{ index: 1, title: 'Phase A', done: 1, known: 2 }],
        agents: [{ label: 'agent-a', tokens: 500, phase_title: 'Phase A' }],
      },
    });
    render(<TurnActivityRowDetail id='detail-progress' block={block} messages={[]} />);
    const text = screen.getByTestId('turn-activity-detail-text').textContent ?? '';
    expect(text).toContain('workflow desc');
    expect(text).toContain('Agent Alpha');
    expect(text).toContain('1234 tokens');
    expect(text).toContain('2 agents');
    expect(text).toContain('agent-a · 500 · Phase A');
    expect(text).toContain('Phase A 1/2');
  });
});

describe('R1 blocked is in-progress: no 0s stopwatch, ticks >=5s, terminal stops', () => {
  it('shows WaitingApproval with no elapsed at 0s, continues ticking past 5s, and pauses while hidden', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const now = Date.now();
    const blocked = makeActivity({
      started_at_ms: now,
      status: 'blocked',
      header: { title_kind: 'CompletedSteps', title_source: 'Completed', step_count: 2 },
      blocks: [makeBlock({ id: 'perm:1', kind: 'permission', status: 'blocked' })],
    });
    const { rerender } = render(<TurnActivityView activity={blocked} />);

    const title = screen.getByTestId('turn-activity-title');
    expect(title.textContent).toBe('Waiting for approval');
    expect(title.getAttribute('data-title-kind')).toBe('WaitingApproval');
    expect(screen.getByTestId('turn-activity-blocked-hint')).toBeInTheDocument();
    // Never auto-expanded while waiting for approval.
    expect(screen.queryByTestId('turn-activity-panel')).not.toBeInTheDocument();
    // No "0s" stopwatch at the blocking instant or below the 5s threshold.
    expect(screen.queryByTestId('turn-activity-elapsed')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.queryByTestId('turn-activity-elapsed')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('5s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('6s');

    // Hidden pauses the blocked clock; visible recomputes from the absolute start.
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('6s');
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('9s');

    // Still blocked after 9s: title stays WaitingApproval and panel remains collapsed.
    rerender(<TurnActivityView activity={blocked} />);
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('Waiting for approval');
    expect(screen.queryByTestId('turn-activity-panel')).not.toBeInTheDocument();
  });

  it('switches from blocked to done, shows the sub-5s stopped duration, and stops the clock', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const now = Date.now();
    const started = now - 4000;
    const blocked = makeActivity({
      started_at_ms: started,
      status: 'blocked',
      header: { title_kind: 'WaitingApproval', title_source: 'Status', step_count: 1 },
      blocks: [makeBlock({ id: 'perm:1', kind: 'permission', status: 'blocked' })],
    });
    const { rerender } = render(<TurnActivityView activity={blocked} />);
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('Waiting for approval');
    expect(screen.queryByTestId('turn-activity-elapsed')).not.toBeInTheDocument();

    // Permission approved -> backend pushes done + CompletedSteps (elapsed 4s < 5s).
    rerender(
      <TurnActivityView
        activity={{
          ...blocked,
          status: 'done',
          ended_at_ms: now,
          header: { title_kind: 'CompletedSteps', title_source: 'Completed', step_count: 2 },
          blocks: [makeBlock({ id: 'perm:1', kind: 'permission', status: 'done' })],
        }}
      />
    );
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('2 steps');
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('4s');
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('4s');
  });

  it('switches from blocked to denied, shows Denied and the terminal duration, and stops', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const now = Date.now();
    const blocked = makeActivity({
      started_at_ms: now - 3000,
      status: 'blocked',
      header: { title_kind: 'WaitingApproval', title_source: 'Status', step_count: 1 },
      blocks: [makeBlock({ id: 'perm:1', kind: 'permission', status: 'blocked' })],
    });
    const { rerender } = render(<TurnActivityView activity={blocked} />);
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('Waiting for approval');

    rerender(
      <TurnActivityView
        activity={{
          ...blocked,
          status: 'denied',
          ended_at_ms: now,
          header: {
            title_kind: 'Denied',
            title_source: 'Status',
            step_count: 1,
            counts: { denied: 1 },
          },
          blocks: [makeBlock({ id: 'perm:1', kind: 'permission', status: 'denied' })],
        }}
      />
    );
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('Denied');
    expect(screen.getByTestId('turn-activity-count-denied').textContent).toBe('1 denied');
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('3s');
    expect(screen.queryByTestId('turn-activity-panel')).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId('turn-activity-elapsed').textContent).toBe('3s');
  });
});

describe('stage 2 advanced blocks, details and windowing', () => {
  it('renders every block kind and tolerates unknown kinds without crashing', () => {
    const blocks: TurnActivityBlock[] = [
      makeBlock({ id: 'b1', seq: 1, kind: 'thinking', title_text: 'think' }),
      makeBlock({ id: 'b2', seq: 2, kind: 'text_note', title_text: 'note' }),
      makeBlock({ id: 'b3', seq: 3, kind: 'tool_call', raw_name: 'Bash' }),
      makeBlock({ id: 'b4', seq: 4, kind: 'tool_group', group_kind: 'parallel_tasks', title_text: 'par' }),
      makeBlock({ id: 'b5', seq: 5, kind: 'tool_group', group_kind: 'workflow', title_text: 'wf' }),
      makeBlock({ id: 'b6', seq: 6, kind: 'task_plan', title_text: 'plan' }),
      makeBlock({ id: 'b7', seq: 7, kind: 'subagent', title_text: 'sub' }),
      makeBlock({ id: 'b8', seq: 8, kind: 'background_task', title_text: 'bg' }),
      makeBlock({ id: 'b9', seq: 9, kind: 'permission', status: 'blocked', title_text: 'perm' }),
      makeBlock({ id: 'b10', seq: 10, kind: 'status', title_text: 'stat' }),
      makeBlock({ id: 'b11', seq: 11, kind: 'error', description: 'boom' }),
      makeBlock({ id: 'b12', seq: 12, kind: 'future_kind', title_text: 'future' }),
    ];
    render(
      <TurnActivityView
        activity={makeActivity({
          header: { title_kind: 'WaitingApproval', step_count: blocks.length },
          blocks,
        })}
      />
    );
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const rows = screen.getAllByTestId('turn-activity-row');
    // REQ-043: task_plan rows are rendered by the TurnTodo card, not in the panel.
    expect(rows).toHaveLength(11);
    expect(rows.map((row) => row.getAttribute('data-block-kind'))).toEqual([
      'thinking',
      'text_note',
      'tool_call',
      'tool_group',
      'tool_group',
      'subagent',
      'background_task',
      'permission',
      'status',
      'error',
      'future_kind',
    ]);
    const titles = screen.getAllByTestId('turn-activity-row-title').map((el) => el.textContent);
    expect(titles).toEqual(['think', 'note', 'Bash', 'par', 'wf', 'sub', 'bg', 'perm', 'stat', 'boom', 'future']);
    // Permission block waiting indicator is visible while blocked.
    expect(screen.getByTestId('turn-activity-row-waiting').textContent).toBe('Waiting for approval');
  });

  it('updates the permission block when PermissionResolved changes it from blocked to done/denied', () => {
    const base = makeActivity({
      status: 'blocked',
      header: { title_kind: 'WaitingApproval', step_count: 1 },
      blocks: [makeBlock({ id: 'perm:r1', kind: 'permission', status: 'blocked', title_text: 'Allow Bash?' })],
    });
    const { rerender } = render(<TurnActivityView activity={base} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    expect(screen.getByTestId('turn-activity-row-waiting')).toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('Waiting for approval');

    // Allow -> block done, turn running.
    rerender(
      <TurnActivityView
        activity={{
          ...base,
          status: 'running',
          header: { title_kind: 'Working', step_count: 1 },
          blocks: [makeBlock({ id: 'perm:r1', kind: 'permission', status: 'done', title_text: 'Allow Bash?' })],
        }}
      />
    );
    expect(screen.queryByTestId('turn-activity-row-waiting')).not.toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-row').getAttribute('data-block-status')).toBe('done');

    // Deny -> block denied and stays without waiting indicator.
    rerender(
      <TurnActivityView
        activity={{
          ...base,
          status: 'running',
          header: { title_kind: 'Working', step_count: 1 },
          blocks: [makeBlock({ id: 'perm:r1', kind: 'permission', status: 'denied', title_text: 'Allow Bash?' })],
        }}
      />
    );
    expect(screen.queryByTestId('turn-activity-row-waiting')).not.toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-row').getAttribute('data-block-status')).toBe('denied');
  });

  it('reuses tool normalization/preview primitives for tool row details', () => {
    const messages: TurnActivityMessageLike[] = [
      {
        id: 'msg-tool-call',
        type: 'tool_call',
        content: {
          call_id: 'call-detail-1',
          name: 'Bash',
          status: 'completed',
          input: { command: 'echo detail-input' },
          output: 'detail-output-marker',
        },
      },
    ];
    const block = makeBlock({
      id: 'call-detail-1',
      kind: 'tool_call',
      raw_name: 'Bash',
      detail_ref: { call_id: 'call-detail-1' },
    });
    render(<TurnActivityRowDetail id='d-tool' block={block} messages={messages} />);
    expect(screen.getByTestId('turn-activity-tool-detail')).toBeInTheDocument();
    const text = screen.getByTestId('turn-activity-tool-detail').textContent ?? '';
    expect(text).toContain('detail-input');
    expect(text).toContain('detail-output-marker');
  });

  it('renders plan entries from the referenced plan message', () => {
    const messages: TurnActivityMessageLike[] = [
      {
        id: 'plan:turn-1',
        type: 'plan',
        content: {
          entries: [
            { content: 'read readme', status: 'completed' },
            { content: 'write patch', status: 'pending' },
          ],
        },
      },
    ];
    const block = makeBlock({
      id: 'task_plan:1',
      kind: 'task_plan',
      detail_ref: { message_id: 'plan:turn-1' },
    });
    render(<TurnActivityRowDetail id='d-plan' block={block} messages={messages} />);
    const plan = screen.getByTestId('turn-activity-detail-text');
    const text = plan.textContent ?? '';
    expect(text).toContain('read readme');
    expect(text).toContain('write patch');
    expect(plan.querySelector('[data-state="done"]')).toBeTruthy();
    expect(plan.querySelector('[data-state="pending"]')).toBeTruthy();
  });

  it('does not duplicate the phase line when both phase and phases are present', () => {
    const block = makeBlock({
      id: 'toolu_wf',
      kind: 'tool_group',
      group_kind: 'workflow',
      progress: {
        kind: 'workflow',
        phase: { index: 1, title: 'Phase A', done: 1, known: 2 },
        phases: [{ index: 1, title: 'Phase A', done: 1, known: 2 }],
      },
    });
    render(<TurnActivityRowDetail id='d-phase' block={block} messages={[]} />);
    const text = screen.getByTestId('turn-activity-detail-text').textContent ?? '';
    expect(text).toBe('Phase A 1/2');
  });

  it('marks >50 blocks for content-visibility and trims >200 blocks to the latest batch without inner scrolling', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const makeBlocks = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        makeBlock({ id: `blk-${index}`, seq: index + 1, kind: 'status', title_text: `row-${index}` })
      );

    const many = render(
      <TurnActivityPanel id='panel-many' headerId='h-many' activity={makeActivity({ blocks: makeBlocks(60) })} />
    );
    const manyRows = screen.getAllByTestId('turn-activity-row');
    expect(manyRows).toHaveLength(60);
    expect(manyRows[0].getAttribute('data-virtualized')).toBe('true');
    many.unmount();

    const huge = render(
      <TurnActivityPanel id='panel-huge' headerId='h-huge' activity={makeActivity({ blocks: makeBlocks(260) })} />
    );
    const list = screen.getByTestId('turn-activity-list');
    expect(list.getAttribute('tabindex')).toBe('-1');
    expect(list.id).toBeTruthy();
    expect(list.getAttribute('aria-label')).toBe('Showing 60 of 260 steps');
    expect(screen.getByTestId('turn-activity-show-earlier-status').textContent).toBe('');
    // B2: >200 blocks open at the latest batch in a natural (unbounded) list.
    expect(list.getAttribute('data-scroll-mode')).toBe('natural');
    expect(list.getAttribute('data-trimmed')).toBe('true');
    expect(list.hasAttribute('data-window-start')).toBe(false);
    expect(list.hasAttribute('data-window-end')).toBe(false);
    expect(list.querySelector('[data-testid="turn-activity-window-top"]')).toBeNull();
    expect(list.querySelector('[data-testid="turn-activity-window-bottom"]')).toBeNull();

    // Initial mount renders only the latest EARLIER_BATCH_SIZE (60) rows.
    let rows = screen.getAllByTestId('turn-activity-row');
    expect(rows).toHaveLength(EARLIER_BATCH_SIZE);
    expect(rows[0].getAttribute('data-block-id')).toBe('blk-200');
    expect(rows[rows.length - 1].getAttribute('data-block-id')).toBe('blk-259');
    expect(screen.getByText('row-259')).toBeInTheDocument();
    expect(screen.queryByText('row-0')).not.toBeInTheDocument();
    // The show-earlier button sits outside the list role and reports the batch size.
    const showEarlier = screen.getByTestId('turn-activity-show-earlier');
    expect(showEarlier).toHaveTextContent('Show 60 earlier steps');
    expect(showEarlier.getAttribute('aria-controls')).toBe(list.id);
    expect(list.contains(showEarlier)).toBe(false);

    // Each click reveals one more batch (60 at a time) until every row is shown.
    const status = screen.getByTestId('turn-activity-show-earlier-status');
    showEarlier.focus();
    fireEvent.click(showEarlier);
    rows = screen.getAllByTestId('turn-activity-row');
    expect(rows).toHaveLength(120);
    expect(rows[0].getAttribute('data-block-id')).toBe('blk-140');
    expect(screen.getByText('row-140')).toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 60 earlier steps');
    // Non-final batches keep the button mounted, so focus stays on it; the live
    // region and the list label report the new range.
    expect(showEarlier).toHaveFocus();
    expect(status.textContent).toBe('Showing 120 of 260 steps');
    expect(list.getAttribute('aria-label')).toBe('Showing 120 of 260 steps');

    fireEvent.click(screen.getByTestId('turn-activity-show-earlier'));
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(180);
    expect(status.textContent).toBe('Showing 180 of 260 steps');
    expect(list.getAttribute('aria-label')).toBe('Showing 180 of 260 steps');
    fireEvent.click(screen.getByTestId('turn-activity-show-earlier'));
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(240);
    // 20 rows remain hidden, so the final label reports 20.
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 20 earlier steps');
    expect(status.textContent).toBe('Showing 240 of 260 steps');

    const finalButton = screen.getByTestId('turn-activity-show-earlier');
    finalButton.focus();
    fireEvent.click(finalButton);
    rows = screen.getAllByTestId('turn-activity-row');
    expect(rows).toHaveLength(260);
    expect(rows[0].getAttribute('data-block-id')).toBe('blk-0');
    expect(screen.getByText('row-0')).toBeInTheDocument();
    expect(screen.queryByTestId('turn-activity-show-earlier')).not.toBeInTheDocument();
    // All rows are visible now, so the trimmed marker is dropped.
    expect(list.hasAttribute('data-trimmed')).toBe(false);
    // Final batch unmounts the button: focus moves to the list container, the
    // live region announces the full range, and the list label falls back to the total.
    expect(list).toHaveFocus();
    expect(status.textContent).toBe('Showing 260 of 260 steps');
    expect(list.getAttribute('aria-label')).toBe('260 steps');
    huge.unmount();
  });

  it('reveals a 241-block turn in 60/60/60/1 batches with a singular label and moves focus to the list on the final batch', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const blocks = Array.from({ length: 241 }, (_, index) =>
      makeBlock({ id: `s-${index}`, seq: index + 1, kind: 'status', title_text: `s-row-${index}` })
    );
    render(<TurnActivityPanel id='panel-241' headerId='h-241' activity={makeActivity({ blocks })} />);
    const list = screen.getByTestId('turn-activity-list');
    const status = screen.getByTestId('turn-activity-show-earlier-status');
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(60);
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 60 earlier steps');
    expect(list.getAttribute('aria-label')).toBe('Showing 60 of 241 steps');

    fireEvent.click(screen.getByTestId('turn-activity-show-earlier'));
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(120);
    expect(status.textContent).toBe('Showing 120 of 241 steps');
    fireEvent.click(screen.getByTestId('turn-activity-show-earlier'));
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(180);
    expect(status.textContent).toBe('Showing 180 of 241 steps');
    fireEvent.click(screen.getByTestId('turn-activity-show-earlier'));
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(240);
    expect(status.textContent).toBe('Showing 240 of 241 steps');

    // One row remains hidden: the label uses the singular form.
    const finalButton = screen.getByTestId('turn-activity-show-earlier');
    expect(finalButton).toHaveTextContent('Show 1 earlier step');
    expect(list.getAttribute('aria-label')).toBe('Showing 240 of 241 steps');
    finalButton.focus();
    fireEvent.click(finalButton);

    const rows = screen.getAllByTestId('turn-activity-row');
    expect(rows).toHaveLength(241);
    expect(rows[0].getAttribute('data-block-id')).toBe('s-0');
    expect(screen.queryByTestId('turn-activity-show-earlier')).not.toBeInTheDocument();
    expect(status.textContent).toBe('Showing 241 of 241 steps');
    expect(list.getAttribute('aria-label')).toBe('241 steps');
    expect(list.hasAttribute('data-trimmed')).toBe(false);
    expect(list).toHaveFocus();
  });
});

describe('stage 2 accessibility: row detail keyboard', () => {
  it('opens and closes the row detail with Enter/Space on the native toggle button', async () => {
    const user = userEvent.setup();
    const messages: TurnActivityMessageLike[] = [
      { id: 'msg-think-kb', type: 'thinking', content: { content: 'keyboard detail text' } },
    ];
    render(
      <TurnActivityView
        activity={makeActivity({
          blocks: [
            makeBlock({
              id: 'think:kb',
              kind: 'thinking',
              title_text: 'kb',
              detail_ref: { message_id: 'msg-think-kb' },
            }),
          ],
        })}
        messages={messages}
      />
    );
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const rowToggle = await screen.findByTestId('turn-activity-row-toggle');
    rowToggle.focus();
    expect(rowToggle).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(rowToggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('turn-activity-detail-text').textContent).toBe('keyboard detail text');
    await user.keyboard('[Space]');
    expect(rowToggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('turn-activity-row-detail')).not.toBeInTheDocument();
  });
});

describe('P5-819 / BUG-220 expanded-row resilience in the trimmed natural list', () => {
  it('keeps the expanded tail row detail mounted without window attributes or negative heights', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const blocks = Array.from({ length: 260 }, (_, index) =>
      makeBlock({
        id: `exp-${index}`,
        seq: index + 1,
        kind: 'status',
        title_text: `exp-row-${index}`,
        description: `detail-${index}`,
      })
    );
    render(<TurnActivityPanel id='panel-exp' headerId='h-exp' activity={makeActivity({ blocks })} />);
    const list = screen.getByTestId('turn-activity-list');
    expect(screen.getByText('exp-row-259')).toBeInTheDocument();
    expect(list.hasAttribute('data-window-start')).toBe(false);
    expect(list.hasAttribute('data-window-end')).toBe(false);

    // Expand a visible tail row (its height grows freely in the natural list).
    const toggles = screen.getAllByTestId('turn-activity-row-toggle');
    fireEvent.click(toggles[toggles.length - 1]);
    expect(screen.getAllByTestId('turn-activity-row-detail').length).toBeGreaterThan(0);
    const detailTexts = screen.getAllByTestId('turn-activity-detail-text').map((el) => el.textContent ?? '');
    expect(detailTexts.some((text) => text.includes('detail-259'))).toBe(true);

    // A stray scroll event on the natural list changes nothing and never yields spacers.
    list.scrollTop = 99999;
    fireEvent.scroll(list);
    expect(list.querySelector('[data-testid="turn-activity-window-top"]')).toBeNull();
    expect(list.querySelector('[data-testid="turn-activity-window-bottom"]')).toBeNull();
    expect(screen.getAllByTestId('turn-activity-row').length).toBe(EARLIER_BATCH_SIZE);
    expect(list.innerHTML).not.toContain('height: -');
  });
});

describe('BUG-153 table-like row structure and visual semantics', () => {
  it('renders icon column, title+description, status badge/duration and arrow as grid-aligned cells', () => {
    const blocks: TurnActivityBlock[] = [
      makeBlock({
        id: 'tool-1',
        seq: 1,
        kind: 'tool_call',
        status: 'done',
        raw_name: 'Bash',
        description: 'echo table-column-summary',
        started_at_ms: 1000,
        ended_at_ms: 6000,
        detail_ref: { call_id: 'c-1' },
      }),
      makeBlock({ id: 'think-1', seq: 2, kind: 'thinking', status: 'running', title_text: 'thinking row' }),
      makeBlock({
        id: 'err-1',
        seq: 3,
        kind: 'error',
        status: 'failed',
        description: 'error detail text',
        detail_ref: { call_id: 'err-call' },
      }),
      makeBlock({
        id: 'perm-1',
        seq: 4,
        kind: 'permission',
        status: 'blocked',
        title_text: 'Allow Bash?',
      }),
    ];
    render(
      <TurnActivityView
        activity={makeActivity({ header: { title_kind: 'Working', step_count: blocks.length }, blocks })}
      />
    );
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));

    const rows = screen.getAllByTestId('turn-activity-row');
    // Table column structure: icon | title+desc | meta | arrow (4 cells on expandable rows).
    const toolHeader = rows[0].firstElementChild as HTMLElement;
    expect(toolHeader.children).toHaveLength(4);
    expect(within(rows[0]).getByTestId('turn-activity-row-icon').querySelector('svg')).toBeTruthy();
    expect(within(rows[0]).getByTestId('turn-activity-row-description').textContent).toBe('echo table-column-summary');
    expect(within(rows[0]).getByTestId('turn-activity-row-status').getAttribute('data-status')).toBe('done');
    expect(within(rows[0]).getByTestId('turn-activity-row-duration').textContent).toBe('5s');
    const rowArrow = within(rows[0]).getByTestId('turn-activity-row-arrow');
    expect(rowArrow.querySelector('svg')).toBeTruthy();
    expect(rowArrow.textContent).not.toContain('▸');

    // Draft: wait 5s -> formatElapsedDuration uses fake t default 's'; good.
    expect(within(rows[1]).getByTestId('turn-activity-row-status').getAttribute('data-status')).toBe('running');

    // Error row uses description as title; icon is the error icon wrapper with danger status.
    expect(within(rows[2]).getByTestId('turn-activity-row-icon').getAttribute('data-status')).toBe('failed');

    // Waiting permission row has orange accent marker and waiting badge instead of status badge.
    expect(rows[3].getAttribute('data-waiting')).toBe('true');
    expect(within(rows[3]).getByTestId('turn-activity-row-waiting').textContent).toBe('Waiting for approval');
    expect(within(rows[3]).queryByTestId('turn-activity-row-status')).not.toBeInTheDocument();
  });

  it('renders inline detail with data-kind styling hooks and nested children tree', () => {
    const messages: TurnActivityMessageLike[] = [
      { id: 'msg-think-style', type: 'thinking', content: { content: 'thinking style detail' } },
    ];
    const blocks: TurnActivityBlock[] = [
      makeBlock({
        id: 'think-style',
        seq: 1,
        kind: 'thinking',
        status: 'done',
        title_text: 'style think',
        detail_ref: { message_id: 'msg-think-style' },
      }),
      makeBlock({
        id: 'group-style',
        seq: 2,
        kind: 'tool_group',
        group_kind: 'workflow',
        status: 'running',
        title_text: 'Workflow',
        children: [
          makeBlock({ id: 'child-style', seq: 3, kind: 'subagent', status: 'running', title_text: 'agent child' }),
        ],
      }),
    ];
    render(<TurnActivityView activity={makeActivity({ blocks })} messages={messages} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));

    const thinkRow = screen.getAllByTestId('turn-activity-row')[0];
    fireEvent.click(within(thinkRow).getByTestId('turn-activity-row-toggle'));
    const detail = screen.getByTestId('turn-activity-row-detail');
    expect(detail.getAttribute('data-kind')).toBe('thinking');
    expect(detail.textContent).toContain('thinking style detail');

    const groupRow = screen
      .getAllByTestId('turn-activity-row')
      .find((el) => el.getAttribute('data-block-id') === 'group-style')!;
    fireEvent.click(within(groupRow).getByTestId('turn-activity-row-toggle'));
    const children = screen.getByTestId('turn-activity-children');
    expect(children).toBeInTheDocument();
    expect(within(children).getByTestId('turn-activity-row').getAttribute('data-depth')).toBe('1');
  });
});

describe('BUG-154 whole-row click and keyboard expansion', () => {
  const makeActivityForClick = () =>
    makeActivity({
      blocks: [
        makeBlock({
          id: 'expandable-1',
          seq: 1,
          kind: 'thinking',
          status: 'done',
          title_text: 'Clickable title',
          description: 'clickable summary',
          detail_ref: { call_id: 'detail-call-1' },
        }),
        makeBlock({
          id: 'not-expandable-1',
          seq: 2,
          kind: 'subagent',
          status: 'done',
        }),
      ],
    });

  it('clicking the title text or icon toggles the row (expand and collapse)', () => {
    render(<TurnActivityView activity={makeActivityForClick()} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const row = screen.getAllByTestId('turn-activity-row')[0];
    const header = within(row).getByTestId('turn-activity-row-toggle');
    expect(header.getAttribute('role')).toBe('button');
    expect(header.getAttribute('tabindex')).toBe('0');
    expect(header.getAttribute('aria-expanded')).toBe('false');

    // Clicking the text inside the row header expands (bubbles to the whole-row target).
    fireEvent.click(within(row).getByTestId('turn-activity-row-title'));
    expect(header.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('turn-activity-row-detail')).toBeInTheDocument();

    // Clicking the icon cell also toggles (collapse).
    fireEvent.click(within(row).getByTestId('turn-activity-row-icon'));
    expect(header.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('turn-activity-row-detail')).not.toBeInTheDocument();
  });

  it('clicking the visual arrow toggles exactly once (no nested button double toggle)', () => {
    render(<TurnActivityView activity={makeActivityForClick()} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const row = screen.getAllByTestId('turn-activity-row')[0];
    const header = within(row).getByTestId('turn-activity-row-toggle');
    const arrow = within(row).getByTestId('turn-activity-row-arrow');
    expect(arrow.tagName).toBe('SPAN');
    expect(arrow.getAttribute('aria-hidden')).toBe('true');

    fireEvent.click(arrow);
    expect(header.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(arrow);
    expect(header.getAttribute('aria-expanded')).toBe('false');
  });

  it('supports Enter/Space on the row header and exposes aria-controls', () => {
    render(<TurnActivityView activity={makeActivityForClick()} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const row = screen.getAllByTestId('turn-activity-row')[0];
    const header = within(row).getByTestId('turn-activity-row-toggle');
    header.focus();
    fireEvent.keyDown(header, { key: 'Enter' });
    expect(header.getAttribute('aria-expanded')).toBe('true');
    const detail = screen.getByTestId('turn-activity-row-detail');
    expect(header.getAttribute('aria-controls')).toBe(detail.id);
    fireEvent.keyDown(header, { key: ' ' });
    expect(header.getAttribute('aria-expanded')).toBe('false');
  });

  it('does not collapse when clicking inside the expanded detail (retry/copy/image stay interactive)', async () => {
    getConversationMessageInvoke.mockRejectedValueOnce(new Error('network'));
    const blocks = [
      makeBlock({
        id: 'lazy-detail',
        seq: 1,
        kind: 'thinking',
        status: 'done',
        title_text: 'Lazy',
        detail_ref: { message_id: 'msg-lazy-click' },
      }),
    ];
    render(<TurnActivityView activity={makeActivity({ blocks })} messages={[]} conversationId='conv-1' />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const row = screen.getAllByTestId('turn-activity-row')[0];
    const header = within(row).getByTestId('turn-activity-row-toggle');
    fireEvent.click(within(row).getByTestId('turn-activity-row-title'));
    await waitFor(() =>
      expect(screen.getByTestId('turn-activity-row-detail').getAttribute('data-state')).toBe('error')
    );
    getConversationMessageInvoke.mockResolvedValueOnce({
      id: 'msg-lazy-click',
      type: 'thinking',
      content: { content: 'loaded after retry' },
    });
    fireEvent.click(screen.getByTestId('turn-activity-detail-retry'));
    expect(header.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('turn-activity-row-detail')).toBeInTheDocument();
  });

  it('renders non-expandable rows without toggle/role/tabIndex/arrow and ignores clicks', () => {
    render(<TurnActivityView activity={makeActivityForClick()} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const rows = screen.getAllByTestId('turn-activity-row');
    const plainRow = rows.find((el) => el.getAttribute('data-block-id') === 'not-expandable-1')!;
    expect(within(plainRow).queryByTestId('turn-activity-row-toggle')).not.toBeInTheDocument();
    expect(within(plainRow).queryByTestId('turn-activity-row-arrow')).not.toBeInTheDocument();
    const header = plainRow.firstElementChild as HTMLElement;
    expect(header.getAttribute('role')).toBeNull();
    expect(header.getAttribute('tabindex')).toBeNull();
    fireEvent.click(within(plainRow).getByTestId('turn-activity-row-title'));
    expect(within(plainRow).queryByTestId('turn-activity-row-detail')).not.toBeInTheDocument();
  });

  it('keeps child row clicks scoped to the child row', () => {
    const blocks = [
      makeBlock({
        id: 'parent-group',
        seq: 1,
        kind: 'tool_group',
        group_kind: 'workflow',
        status: 'running',
        title_text: 'Parent workflow',
        children: [
          makeBlock({
            id: 'child-row',
            seq: 2,
            kind: 'thinking',
            status: 'running',
            title_text: 'Child thinking',
            detail_ref: { call_id: 'child-call' },
          }),
        ],
      }),
    ];
    render(<TurnActivityView activity={makeActivity({ blocks })} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const parentRow = screen.getAllByTestId('turn-activity-row')[0];
    const parentHeader = within(parentRow).getByTestId('turn-activity-row-toggle');
    fireEvent.click(within(parentRow).getByTestId('turn-activity-row-title'));
    expect(parentHeader.getAttribute('aria-expanded')).toBe('true');

    const childRow = screen
      .getAllByTestId('turn-activity-row')
      .find((el) => el.getAttribute('data-block-id') === 'child-row')!;
    const childHeader = within(childRow).getByTestId('turn-activity-row-toggle');
    fireEvent.click(within(childRow).getByTestId('turn-activity-row-title'));
    expect(childHeader.getAttribute('aria-expanded')).toBe('true');
    expect(parentHeader.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('BUG-155 natural expansion without nested scrollbars', () => {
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

  it('keeps the list and details unbounded in natural mode and drops the inner windowed scroll rule', () => {
    const listRule = cssRule('.list');
    expect(listRule).toContain('display: flex');
    expect(listRule).not.toMatch(/max-height/);
    expect(listRule).not.toMatch(/overflow(-[xy])?\s*:/);

    // B2: the 360px inner-window rule is gone; nothing caps the list at 360px.
    expect(cssSource).not.toMatch(/\.listWindowed\b/);
    expect(cssRule('.listWindowed')).toBe('');
    expect(cssSource).not.toMatch(/max-height:\s*360px/);

    // Virtualized rows keep content-visibility and estimate at the real root row height.
    const virtualizedRule = cssRule('.virtualizedRow');
    expect(virtualizedRule).toContain('content-visibility: auto');
    expect(virtualizedRule).toContain('contain-intrinsic-size: auto 36px');

    const earlierBarRule = cssRule('.earlierBar');
    expect(earlierBarRule).toContain('padding');

    const detailRule = cssRule('.detail');
    expect(detailRule).not.toMatch(/max-height/);
    expect(detailRule).not.toMatch(/overflow(-[xy])?\s*:/);
    expect(detailRule).toContain('white-space: pre-wrap');

    const toolContentRule = cssRule('.toolDetailContent');
    expect(toolContentRule).not.toMatch(/max-height/);
    expect(toolContentRule).not.toMatch(/overflow(-[xy])?\s*:/);
    expect(toolContentRule).toContain('overflow-wrap: anywhere');

    const expandedRule = cssRule(".row[data-expanded='true']");
    expect(expandedRule).toContain('content-visibility: visible');
    expect(expandedRule).toContain('contain-intrinsic-size: none');
  });

  it('scopes the earlier button above Arco text-button specificity, covers reduced motion, and suppresses the list focus ring (BUG-220 follow-up)', () => {
    const base = '.earlierBar .footerBtn:global(.arco-btn.arco-btn-text)';
    const baseRule = cssRule(base);
    expect(baseRule).toContain('background: var(--color-bg-1)');
    expect(baseRule).toContain('border: 1px solid var(--ta-border)');
    expect(baseRule).toContain('color: var(--color-text-2)');
    expect(baseRule).toContain('border-radius: 999px');
    expect(baseRule).toContain('height: 26px');
    expect(baseRule).toContain('transition');

    const hoverRule = cssRule(`${base}:hover`);
    expect(hoverRule).toContain('background: var(--color-fill-2)');
    expect(hoverRule).toContain('color: var(--color-text-1)');
    expect(hoverRule).toContain('border-color: var(--ta-border)');
    expect(cssRule(`${base}:active`)).toContain('background: var(--color-fill-3)');
    const focusRule = cssRule(`${base}:focus-visible`);
    expect(focusRule).toContain('outline: 2px solid var(--color-primary)');
    expect(focusRule).toContain('box-shadow: none');

    // The bare single-class rules (which lost to Arco's text-button rules) are gone.
    expect(cssRule('.footerBtn')).toBe('');
    expect(cssRule('.footerBtn:hover')).toBe('');

    expect(cssRule('.list:focus-visible')).toContain('outline: none');

    // The first reduced-motion block restates the boosted selector after the base
    // rule so its `transition: none` wins for the Arco button too.
    const reducedIndex = cssSource.indexOf('@media (prefers-reduced-motion: reduce)');
    expect(reducedIndex).toBeGreaterThan(cssSource.indexOf(base));
    const reducedSlice = cssSource.slice(reducedIndex, reducedIndex + 600);
    expect(reducedSlice).toContain(base);
    expect(reducedSlice).toContain('transition: none');
  });

  it('renders long expanded details in full in natural scroll mode and round-trips expand/collapse', () => {
    const longText = `LONG_DETAIL_START-${'x'.repeat(3000)}-LONG_DETAIL_END`;
    const messages: TurnActivityMessageLike[] = [
      { id: 'msg-long-detail', type: 'thinking', content: { content: longText } },
    ];
    const blocks = [
      makeBlock({
        id: 'long-detail-row',
        seq: 1,
        kind: 'thinking',
        status: 'done',
        title_text: 'Long detail row',
        detail_ref: { message_id: 'msg-long-detail' },
      }),
    ];
    render(<TurnActivityView activity={makeActivity({ blocks })} messages={messages} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const list = screen.getByTestId('turn-activity-list');
    expect(list.getAttribute('data-scroll-mode')).toBe('natural');
    expect(list.hasAttribute('data-window-start')).toBe(false);

    const row = screen.getAllByTestId('turn-activity-row')[0];
    const header = within(row).getByTestId('turn-activity-row-toggle');
    fireEvent.click(within(row).getByTestId('turn-activity-row-title'));
    expect(header.getAttribute('aria-expanded')).toBe('true');
    expect(row.getAttribute('data-expanded')).toBe('true');
    const detail = screen.getByTestId('turn-activity-row-detail');
    const detailText = screen.getByTestId('turn-activity-detail-text').textContent ?? '';
    expect(detailText).toBe(longText);
    expect(detailText.endsWith('-LONG_DETAIL_END')).toBe(true);
    expect(detail.getAttribute('data-state')).toBe('ready');
    expect(screen.queryByTestId('turn-activity-truncated')).not.toBeInTheDocument();

    // Collapse and re-expand round-trip.
    fireEvent.click(within(row).getByTestId('turn-activity-row-title'));
    expect(header.getAttribute('aria-expanded')).toBe('false');
    expect(row.getAttribute('data-expanded')).toBe('false');
    expect(screen.queryByTestId('turn-activity-row-detail')).not.toBeInTheDocument();
    fireEvent.click(within(row).getByTestId('turn-activity-row-title'));
    expect(header.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('turn-activity-detail-text').textContent).toBe(longText);
  });

  it('trims the natural list to the latest batch only above the 200-block threshold', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const makeBlocks = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        makeBlock({ id: `scroll-${index}`, seq: index + 1, kind: 'status', title_text: `s-${index}` })
      );
    expect(WINDOWING_BLOCK_THRESHOLD).toBe(200);

    const small = render(
      <TurnActivityPanel id='p-small' headerId='h-small' activity={makeActivity({ blocks: makeBlocks(20) })} />
    );
    const smallList = screen.getByTestId('turn-activity-list');
    expect(smallList.getAttribute('data-scroll-mode')).toBe('natural');
    expect(smallList.hasAttribute('data-trimmed')).toBe(false);
    expect(screen.queryByTestId('turn-activity-show-earlier')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(20);
    small.unmount();

    // Exactly at the threshold: still the full natural list, no trim.
    const atThreshold = render(
      <TurnActivityPanel id='p-at' headerId='h-at' activity={makeActivity({ blocks: makeBlocks(200) })} />
    );
    const atList = screen.getByTestId('turn-activity-list');
    expect(atList.getAttribute('data-scroll-mode')).toBe('natural');
    expect(atList.hasAttribute('data-trimmed')).toBe(false);
    expect(screen.queryByTestId('turn-activity-show-earlier')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(200);
    atThreshold.unmount();

    // 201 blocks: trimmed natural list starting at index 141 (201 - 60).
    const big = render(
      <TurnActivityPanel id='p-big' headerId='h-big' activity={makeActivity({ blocks: makeBlocks(201) })} />
    );
    const bigList = screen.getByTestId('turn-activity-list');
    expect(bigList.getAttribute('data-scroll-mode')).toBe('natural');
    expect(bigList.getAttribute('data-trimmed')).toBe('true');
    expect(bigList.hasAttribute('data-window-start')).toBe(false);
    expect(bigList.hasAttribute('data-window-end')).toBe(false);
    const rows = screen.getAllByTestId('turn-activity-row');
    expect(rows).toHaveLength(EARLIER_BATCH_SIZE);
    expect(rows[0].getAttribute('data-block-id')).toBe('scroll-141');
    expect(rows[rows.length - 1].getAttribute('data-block-id')).toBe('scroll-200');
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 60 earlier steps');

    // 141 hidden rows: 60 -> 60 -> 21 (label 21) -> button gone.
    fireEvent.click(screen.getByTestId('turn-activity-show-earlier'));
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(120);
    expect(screen.getAllByTestId('turn-activity-row')[0].getAttribute('data-block-id')).toBe('scroll-81');
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 60 earlier steps');
    fireEvent.click(screen.getByTestId('turn-activity-show-earlier'));
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(180);
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 21 earlier steps');
    fireEvent.click(screen.getByTestId('turn-activity-show-earlier'));
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(201);
    expect(screen.getAllByTestId('turn-activity-row')[0].getAttribute('data-block-id')).toBe('scroll-0');
    expect(screen.queryByTestId('turn-activity-show-earlier')).not.toBeInTheDocument();
    // Nothing is hidden any more, so the trimmed marker is dropped.
    expect(bigList.hasAttribute('data-trimmed')).toBe(false);
    big.unmount();
  });
});

describe('P5-1668 BUG-220 cross-threshold rerenders keep the mounted trim decision', () => {
  const makeSeries = (prefix: string, count: number): TurnActivityBlock[] =>
    Array.from({ length: count }, (_, index) =>
      makeBlock({ id: `${prefix}-${index}`, seq: index + 1, kind: 'status', title_text: `${prefix}-row-${index}` })
    );

  it('does not trim or show the earlier button when an untrimmed list grows past 200 blocks', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const { rerender } = render(
      <TurnActivityPanel id='p-grow' headerId='h-grow' activity={makeActivity({ blocks: makeSeries('grow', 180) })} />
    );
    let list = screen.getByTestId('turn-activity-list');
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(180);
    expect(list.hasAttribute('data-trimmed')).toBe(false);
    expect(screen.queryByTestId('turn-activity-show-earlier')).not.toBeInTheDocument();

    rerender(
      <TurnActivityPanel id='p-grow' headerId='h-grow' activity={makeActivity({ blocks: makeSeries('grow', 260) })} />
    );
    list = screen.getByTestId('turn-activity-list');
    // Mounted at ≤200: every row stays shown once the turn crosses the threshold.
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(260);
    expect(screen.getByText('grow-row-0')).toBeInTheDocument();
    expect(screen.getByText('grow-row-259')).toBeInTheDocument();
    expect(screen.queryByTestId('turn-activity-show-earlier')).not.toBeInTheDocument();
    expect(list.getAttribute('data-scroll-mode')).toBe('natural');
    expect(list.hasAttribute('data-trimmed')).toBe(false);
  });

  it('keeps the mounted trim offset when a trimmed list grows from 260 to 300 blocks', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
    const { rerender } = render(
      <TurnActivityPanel id='p-trim' headerId='h-trim' activity={makeActivity({ blocks: makeSeries('trim', 260) })} />
    );
    let list = screen.getByTestId('turn-activity-list');
    let rows = screen.getAllByTestId('turn-activity-row');
    expect(rows).toHaveLength(EARLIER_BATCH_SIZE);
    expect(rows[0].getAttribute('data-block-id')).toBe('trim-200');
    expect(rows[rows.length - 1].getAttribute('data-block-id')).toBe('trim-259');
    expect(list.getAttribute('data-trimmed')).toBe('true');
    const labelBefore = screen.getByTestId('turn-activity-show-earlier').textContent;

    rerender(
      <TurnActivityPanel id='p-trim' headerId='h-trim' activity={makeActivity({ blocks: makeSeries('trim', 300) })} />
    );
    list = screen.getByTestId('turn-activity-list');
    rows = screen.getAllByTestId('turn-activity-row');
    // Same hiddenCount (200): the original tail 60 plus the 40 appended blocks.
    expect(rows).toHaveLength(100);
    expect(rows[0].getAttribute('data-block-id')).toBe('trim-200');
    expect(rows[rows.length - 1].getAttribute('data-block-id')).toBe('trim-299');
    expect(screen.getByText('trim-row-299')).toBeInTheDocument();
    expect(screen.queryByText('trim-row-0')).not.toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-show-earlier').textContent).toBe(labelBefore);
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 60 earlier steps');
    expect(list.getAttribute('data-trimmed')).toBe('true');
  });
});

describe('BUG-156 anchored expand/collapse', () => {
  it('reports the row header element before toggling via click and keyboard', () => {
    const capture = vi.fn();
    render(
      <TurnActivityScrollAnchorContext.Provider value={capture}>
        <TurnActivityView activity={makeActivity()} messages={[]} conversationId='conv-1' />
      </TurnActivityScrollAnchorContext.Provider>
    );
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    capture.mockClear();
    const rowToggle = screen.getByTestId('turn-activity-row-toggle');

    fireEvent.click(rowToggle);
    expect(capture).toHaveBeenLastCalledWith(rowToggle);
    expect(capture).toHaveBeenCalledTimes(1);
    expect(rowToggle.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(rowToggle);
    expect(capture).toHaveBeenLastCalledWith(rowToggle);
    expect(capture).toHaveBeenCalledTimes(2);
    expect(rowToggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.keyDown(rowToggle, { key: 'Enter' });
    expect(capture).toHaveBeenLastCalledWith(rowToggle);
    expect(capture).toHaveBeenCalledTimes(3);
    expect(rowToggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('forwards row anchor capture to the outer list without inner scroll compensation', () => {
    const capture = vi.fn();
    const blocks = Array.from({ length: 201 }, (_, index) =>
      makeBlock({
        id: `anchor-${index}`,
        seq: index + 1,
        kind: 'status',
        title_text: `anchor-row-${index}`,
        description: `detail-${index}`,
      })
    );
    render(
      <TurnActivityScrollAnchorContext.Provider value={capture}>
        <TurnActivityPanel id='panel-anchor' headerId='h-anchor' activity={makeActivity({ blocks })} />
      </TurnActivityScrollAnchorContext.Provider>
    );
    const list = screen.getByTestId('turn-activity-list');
    expect(list.getAttribute('data-scroll-mode')).toBe('natural');
    expect(list.getAttribute('data-trimmed')).toBe('true');
    const toggles = screen.getAllByTestId('turn-activity-row-toggle');
    const targetToggle = toggles[Math.min(4, toggles.length - 1)];
    list.scrollTop = 40;
    list.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
    let rectCalls = 0;
    targetToggle.getBoundingClientRect = () => ({ top: rectCalls++ === 0 ? 200 : 260 }) as DOMRect;

    fireEvent.click(targetToggle);

    expect(capture).toHaveBeenLastCalledWith(targetToggle);
    expect(capture).toHaveBeenCalledTimes(1);
    // No inner scroll compensation: the natural list leaves anchoring to the outer list.
    expect(list.scrollTop).toBe(40);
    expect(screen.getAllByTestId('turn-activity-row-detail').length).toBeGreaterThan(0);
  });
});

describe('P5-1665 BUG-220 outer follow on expand when the message list is already pinned', () => {
  it('scrolls the outer list to the bottom after expanding when the outer list reports pinned', async () => {
    const capture = vi.fn();
    const isPinnedToBottom = vi.fn(() => true);
    const scrollToBottom = vi.fn();
    render(
      <TurnActivityOuterScrollContext.Provider value={{ isPinnedToBottom, scrollToBottom }}>
        <TurnActivityScrollAnchorContext.Provider value={capture}>
          <TurnActivityView activity={makeActivity()} messages={[]} conversationId='conv-1' />
        </TurnActivityScrollAnchorContext.Provider>
      </TurnActivityOuterScrollContext.Provider>
    );
    const toggle = screen.getByTestId('turn-activity-toggle');
    fireEvent.click(toggle);
    expect(isPinnedToBottom).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenLastCalledWith(toggle);
    // The outer follow is deferred to the frame after the panel commits.
    expect(scrollToBottom).not.toHaveBeenCalled();
    await waitFor(() => expect(scrollToBottom).toHaveBeenCalledWith('auto'));
    expect(scrollToBottom).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(scrollToBottom).toHaveBeenCalledTimes(1);

    // Collapsing never asks the outer list to jump to the bottom.
    fireEvent.click(toggle);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(scrollToBottom).toHaveBeenCalledTimes(1);
  });

  it('cancels the pending outer follow when the panel is collapsed before the next frame', async () => {
    const capture = vi.fn();
    const isPinnedToBottom = vi.fn(() => true);
    const scrollToBottom = vi.fn();
    render(
      <TurnActivityOuterScrollContext.Provider value={{ isPinnedToBottom, scrollToBottom }}>
        <TurnActivityScrollAnchorContext.Provider value={capture}>
          <TurnActivityView activity={makeActivity()} messages={[]} conversationId='conv-1' />
        </TurnActivityScrollAnchorContext.Provider>
      </TurnActivityOuterScrollContext.Provider>
    );
    const toggle = screen.getByTestId('turn-activity-toggle');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(scrollToBottom).not.toHaveBeenCalled();
    // Collapse in the same tick, before the scheduled frame runs.
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(scrollToBottom).not.toHaveBeenCalled();
  });

  it('does not run the pending outer follow after the view unmounts', async () => {
    const capture = vi.fn();
    const isPinnedToBottom = vi.fn(() => true);
    const scrollToBottom = vi.fn();
    const view = render(
      <TurnActivityOuterScrollContext.Provider value={{ isPinnedToBottom, scrollToBottom }}>
        <TurnActivityScrollAnchorContext.Provider value={capture}>
          <TurnActivityView activity={makeActivity()} messages={[]} conversationId='conv-1' />
        </TurnActivityScrollAnchorContext.Provider>
      </TurnActivityOuterScrollContext.Provider>
    );
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    expect(scrollToBottom).not.toHaveBeenCalled();
    view.unmount();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(scrollToBottom).not.toHaveBeenCalled();
  });

  it('keeps BUG-160 anchoring and does not scroll when the outer list is not pinned', async () => {
    const capture = vi.fn();
    const isPinnedToBottom = vi.fn(() => false);
    const scrollToBottom = vi.fn();
    render(
      <TurnActivityOuterScrollContext.Provider value={{ isPinnedToBottom, scrollToBottom }}>
        <TurnActivityScrollAnchorContext.Provider value={capture}>
          <TurnActivityView activity={makeActivity()} messages={[]} conversationId='conv-1' />
        </TurnActivityScrollAnchorContext.Provider>
      </TurnActivityOuterScrollContext.Provider>
    );
    const toggle = screen.getByTestId('turn-activity-toggle');
    fireEvent.click(toggle);
    expect(isPinnedToBottom).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenLastCalledWith(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(scrollToBottom).not.toHaveBeenCalled();

    // Collapsing (also not pinned) stays silent as well.
    fireEvent.click(toggle);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(scrollToBottom).not.toHaveBeenCalled();
  });

  it('expands a trimmed >200-block panel at the latest batch and scrolls the outer list to the bottom when pinned', async () => {
    const capture = vi.fn();
    const isPinnedToBottom = vi.fn(() => true);
    const scrollToBottom = vi.fn();
    const blocks = Array.from({ length: 230 }, (_, index) =>
      makeBlock({ id: `follow-${index}`, seq: index + 1, kind: 'status', title_text: `follow-row-${index}` })
    );
    render(
      <TurnActivityOuterScrollContext.Provider value={{ isPinnedToBottom, scrollToBottom }}>
        <TurnActivityScrollAnchorContext.Provider value={capture}>
          <TurnActivityView activity={makeActivity({ blocks })} messages={[]} conversationId='conv-1' />
        </TurnActivityScrollAnchorContext.Provider>
      </TurnActivityOuterScrollContext.Provider>
    );
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(EARLIER_BATCH_SIZE);
    expect(screen.getByText('follow-row-229')).toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-show-earlier')).toBeInTheDocument();
    await waitFor(() => expect(scrollToBottom).toHaveBeenCalledWith('auto'));
  });
});

describe('P5-1742 BUG-220 B2 hardening: triple toggle, StrictMode and block shrink', () => {
  it('keeps one pending outer follow across a same-frame expand-collapse-expand triple toggle', async () => {
    const capture = vi.fn();
    const isPinnedToBottom = vi.fn(() => true);
    const scrollToBottom = vi.fn();
    render(
      <TurnActivityOuterScrollContext.Provider value={{ isPinnedToBottom, scrollToBottom }}>
        <TurnActivityScrollAnchorContext.Provider value={capture}>
          <TurnActivityView activity={makeActivity()} messages={[]} conversationId='conv-1' />
        </TurnActivityScrollAnchorContext.Provider>
      </TurnActivityOuterScrollContext.Provider>
    );
    const toggle = screen.getByTestId('turn-activity-toggle');
    // Three toggles in the same tick: expand → collapse (cancels the queued frame)
    // → expand again (queues exactly one fresh frame). React 18 flushes each click
    // synchronously, so `expandedRef` tracks true / false / true.
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    expect(capture).toHaveBeenCalledTimes(3);
    // `isPinnedToBottom` is consulted only on the two expanding toggles.
    expect(isPinnedToBottom).toHaveBeenCalledTimes(2);
    // The outer follow is still deferred to the next frame.
    expect(scrollToBottom).not.toHaveBeenCalled();

    await waitFor(() => expect(scrollToBottom).toHaveBeenCalledWith('auto'));
    expect(scrollToBottom).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(scrollToBottom).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('turn-activity-list')).toBeInTheDocument();
  });

  it('schedules a single outer follow under StrictMode double mount and leaves no rAF behind on collapse', async () => {
    const capture = vi.fn();
    const isPinnedToBottom = vi.fn(() => true);
    const scrollToBottom = vi.fn();
    render(
      <React.StrictMode>
        <TurnActivityOuterScrollContext.Provider value={{ isPinnedToBottom, scrollToBottom }}>
          <TurnActivityScrollAnchorContext.Provider value={capture}>
            <TurnActivityView activity={makeActivity()} messages={[]} conversationId='conv-1' />
          </TurnActivityScrollAnchorContext.Provider>
        </TurnActivityOuterScrollContext.Provider>
      </React.StrictMode>
    );
    const toggle = screen.getByTestId('turn-activity-toggle');
    // StrictMode's dev double mount must neither schedule a follow nor expand.
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('turn-activity-panel')).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(scrollToBottom).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    await waitFor(() => expect(scrollToBottom).toHaveBeenCalledWith('auto'));
    expect(scrollToBottom).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(scrollToBottom).toHaveBeenCalledTimes(1);

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect(screen.queryByTestId('turn-activity-panel')).not.toBeInTheDocument());
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(scrollToBottom).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledTimes(2);
  });

  it('locks the current shrink semantics when a trimmed 260-block turn shrinks to 150 blocks while open', () => {
    const blocksFor = (count: number): TurnActivityBlock[] =>
      Array.from({ length: count }, (_, index) =>
        makeBlock({ id: `shrink-${index}`, seq: index + 1, kind: 'status', title_text: `shrink-row-${index}` })
      );
    const outerScroll = { isPinnedToBottom: () => true, scrollToBottom: vi.fn() };
    const capture = vi.fn();
    const { rerender } = render(
      <TurnActivityOuterScrollContext.Provider value={outerScroll}>
        <TurnActivityScrollAnchorContext.Provider value={capture}>
          <TurnActivityView activity={makeActivity({ blocks: blocksFor(260) })} messages={[]} conversationId='conv-1' />
        </TurnActivityScrollAnchorContext.Provider>
      </TurnActivityOuterScrollContext.Provider>
    );
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    let list = screen.getByTestId('turn-activity-list');
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(EARLIER_BATCH_SIZE);
    expect(list.getAttribute('data-trimmed')).toBe('true');
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 60 earlier steps');

    // Same view, same turn_id, only the renderable blocks shrink below the mount-time
    // trim start (visibleStart was fixed at 200 when the panel mounted).
    rerender(
      <TurnActivityOuterScrollContext.Provider value={outerScroll}>
        <TurnActivityScrollAnchorContext.Provider value={capture}>
          <TurnActivityView activity={makeActivity({ blocks: blocksFor(150) })} messages={[]} conversationId='conv-1' />
        </TurnActivityScrollAnchorContext.Provider>
      </TurnActivityOuterScrollContext.Provider>
    );
    list = screen.getByTestId('turn-activity-list');
    // Locked current semantics (P5-1685 P3-1): the start index is beyond the shrunk
    // list, so zero rows render while the earlier button and trimmed marker remain.
    expect(screen.queryAllByTestId('turn-activity-row')).toHaveLength(0);
    expect(list.getAttribute('data-trimmed')).toBe('true');
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 60 earlier steps');
    expect(list.getAttribute('aria-label')).toBe('Showing 0 of 150 steps');

    // Reveal batches from the mount-time start: 60, then 120, then the full 150.
    fireEvent.click(screen.getByTestId('turn-activity-show-earlier'));
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(60);
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 60 earlier steps');

    fireEvent.click(screen.getByTestId('turn-activity-show-earlier'));
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(120);
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 30 earlier steps');

    fireEvent.click(screen.getByTestId('turn-activity-show-earlier'));
    const rows = screen.getAllByTestId('turn-activity-row');
    expect(rows).toHaveLength(150);
    expect(rows[0].getAttribute('data-block-id')).toBe('shrink-0');
    expect(rows[rows.length - 1].getAttribute('data-block-id')).toBe('shrink-149');
    expect(screen.queryByTestId('turn-activity-show-earlier')).not.toBeInTheDocument();
    expect(list.hasAttribute('data-trimmed')).toBe(false);
    expect(list.getAttribute('aria-label')).toBe('150 steps');
  });
});

describe('BUG-157 thinking detail exact matching', () => {
  it('shows thinking text for live thinking row beside a legacy tool row without tool detail or empty state', () => {
    const messages: TurnActivityMessageLike[] = [
      {
        id: 'call_1',
        msg_id: 'call_1',
        type: 'tool_call',
        content: {
          call_id: 'call_1',
          name: 'Bash',
          status: 'completed',
          input: { command: 'grep MessageList.tsx' },
          output: 'OLD_TOOL_OUTPUT',
        },
      },
      {
        id: 'uuid-live-think',
        msg_id: 'seg1',
        type: 'thinking',
        content: { content: '实时思考正文\n第二行', status: 'done' },
      },
    ];
    const activity = makeActivity({
      blocks: [
        makeBlock({
          id: 'think:seg1',
          seq: 1,
          kind: 'thinking',
          status: 'done',
          title_text: 'User: "已更" — installed fork.46',
          detail_ref: { message_id: 'seg1' },
        }),
        makeBlock({
          id: 'call_1',
          seq: 2,
          kind: 'tool_call',
          status: 'done',
          raw_name: 'Bash',
          detail_ref: { call_id: 'call_1' },
        }),
      ],
    });
    render(<TurnActivityView activity={activity} messages={messages} conversationId='conv-1' />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));

    const thinkingRow = screen
      .getAllByTestId('turn-activity-row')
      .find((row) => row.getAttribute('data-block-id') === 'think:seg1')!;
    fireEvent.click(within(thinkingRow).getByTestId('turn-activity-row-toggle'));
    const thinkingDetail = screen.getByTestId('turn-activity-row-detail');
    expect(thinkingDetail.getAttribute('data-kind')).toBe('thinking');
    expect(screen.getByTestId('turn-activity-detail-text').textContent).toContain('实时思考正文');
    expect(screen.queryByTestId('turn-activity-tool-detail')).not.toBeInTheDocument();
    expect(screen.queryByTestId('turn-activity-detail-empty')).not.toBeInTheDocument();
    expect(thinkingDetail.textContent).not.toContain('OLD_TOOL_OUTPUT');

    const toolRow = screen
      .getAllByTestId('turn-activity-row')
      .find((row) => row.getAttribute('data-block-id') === 'call_1')!;
    fireEvent.click(within(toolRow).getByTestId('turn-activity-row-toggle'));
    expect(screen.getByTestId('turn-activity-tool-detail').textContent).toContain('grep MessageList.tsx');
    expect(screen.getByTestId('turn-activity-tool-detail').textContent).toContain('OLD_TOOL_OUTPUT');
    expect(screen.queryByTestId('turn-activity-detail-empty')).not.toBeInTheDocument();
  });

  it('matches persisted thinking rows by id/msg_id and does not cross-match other turns', () => {
    const messages: TurnActivityMessageLike[] = [
      { id: 'call_old', msg_id: 'call_old', type: 'tool_call', content: { call_id: 'call_old', name: 'Bash' } },
      { id: 'seg-db-1', msg_id: 'seg-db-1', type: 'thinking', content: { content: '第一回合思考' } },
      {
        id: 'seg-db-2',
        msg_id: 'seg-db-2',
        type: 'thinking',
        content: { content: '第二回合思考正文', status: 'done', duration_ms: 3000 },
      },
    ];
    const block = makeBlock({
      id: 'think:seg-db-2',
      kind: 'thinking',
      detail_ref: { message_id: 'seg-db-2' },
    });
    expect(findDetailMessage(block, messages)?.id).toBe('seg-db-2');

    render(<TurnActivityRowDetail id='d-db-think' block={block} messages={messages} />);
    expect(screen.getByTestId('turn-activity-detail-text').textContent).toContain('第二回合思考正文');
    expect(screen.queryByTestId('turn-activity-tool-detail')).not.toBeInTheDocument();
  });

  it('prefers the thinking message when a turn shares the same primary msg_id', () => {
    const block = makeBlock({
      id: 'think:primary',
      kind: 'thinking',
      detail_ref: { message_id: 'primary-msg' },
    });
    const messages: TurnActivityMessageLike[] = [
      { id: 'text-uuid', msg_id: 'primary-msg', type: 'text', content: { content: '回答文本' } },
      { id: 'tool-uuid', msg_id: 'primary-msg', type: 'tool_call', content: { call_id: 'tool-1' } },
      { id: 'think-uuid', msg_id: 'primary-msg', type: 'thinking', content: { content: '共享 msg_id 的思考' } },
    ];
    expect(findDetailMessage(block, messages)?.id).toBe('think-uuid');
  });

  it('does not match a non-tool block by block.id or via self-referencing call ids', () => {
    const messages: TurnActivityMessageLike[] = [
      { id: 'call_1', msg_id: 'call_1', type: 'tool_call', content: { call_id: 'call_1', name: 'Bash' } },
    ];
    const thinkingByBlockId = makeBlock({
      id: 'call_1',
      kind: 'thinking',
      detail_ref: { message_id: 'missing-seg' },
    });
    expect(findDetailMessage(thinkingByBlockId, messages)).toBeUndefined();
  });

  it('lazy-loads a missing thinking detail and transitions loading to ready', async () => {
    let resolveFetch: (value: unknown) => void = () => {};
    getConversationMessageInvoke.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
    );
    const block = makeBlock({
      id: 'think:lazy-bug157',
      kind: 'thinking',
      detail_ref: { message_id: 'seg-lazy-bug157' },
    });
    render(<TurnActivityRowDetail id='d-lazy-bug157' block={block} messages={[]} conversationId='conv-1' />);
    await waitFor(() =>
      expect(screen.getByTestId('turn-activity-row-detail').getAttribute('data-state')).toBe('loading')
    );
    expect(getConversationMessageInvoke).toHaveBeenCalledWith({
      conversation_id: 'conv-1',
      message_id: 'seg-lazy-bug157',
    });

    resolveFetch({
      id: 'seg-lazy-bug157',
      msg_id: 'seg-lazy-bug157',
      type: 'thinking',
      content: { content: '懒加载思考正文' },
    });
    await waitFor(() => expect(screen.getByTestId('turn-activity-detail-text').textContent).toBe('懒加载思考正文'));
    expect(screen.queryByTestId('turn-activity-detail-empty')).not.toBeInTheDocument();
  });
});

describe('BUG-167 running thinking detail tolerance', () => {
  const flushMicrotasks = async () => {
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      await Promise.resolve();
    });
  };

  it('does not fetch or fail for a running thinking block without a local message, and shows its excerpt', async () => {
    const block = makeBlock({
      id: 'think:running-excerpt',
      kind: 'thinking',
      status: 'running',
      title_text: '正在分析设计文件',
      detail_ref: { message_id: 'seg-running-1' },
    });
    render(<TurnActivityRowDetail id='d-run-1' block={block} messages={[]} conversationId='conv-1' />);
    const detail = screen.getByTestId('turn-activity-row-detail');
    expect(detail.getAttribute('data-state')).toBe('running');
    expect(screen.getByTestId('turn-activity-detail-running').textContent).toBe('正在分析设计文件');
    expect(screen.queryByTestId('turn-activity-detail-retry')).not.toBeInTheDocument();
    expect(detail.textContent).not.toContain('Failed to load details');
    await flushMicrotasks();
    expect(getConversationMessageInvoke).not.toHaveBeenCalled();
  });

  it('shows the running placeholder when no excerpt is available', async () => {
    const block = makeBlock({
      id: 'think:running-plain',
      kind: 'thinking',
      status: 'running',
      detail_ref: { message_id: 'seg-running-2' },
    });
    render(<TurnActivityRowDetail id='d-run-2' block={block} messages={[]} conversationId='conv-1' />);
    expect(screen.getByTestId('turn-activity-detail-running').textContent).toBe('Running');
    expect(screen.queryByTestId('turn-activity-detail-empty')).not.toBeInTheDocument();
    await flushMicrotasks();
    expect(getConversationMessageInvoke).not.toHaveBeenCalled();
  });

  it('auto-loads once the running thinking block turns done', async () => {
    const running = makeBlock({
      id: 'think:running-to-done',
      kind: 'thinking',
      status: 'running',
      title_text: '运行中摘要',
      detail_ref: { message_id: 'seg-done-1' },
    });
    const { rerender } = render(
      <TurnActivityRowDetail id='d-run-3' block={running} messages={[]} conversationId='conv-1' />
    );
    expect(getConversationMessageInvoke).not.toHaveBeenCalled();

    getConversationMessageInvoke.mockResolvedValueOnce({
      id: 'seg-done-1',
      msg_id: 'seg-done-1',
      type: 'thinking',
      content: { content: '完整思考正文' },
    });
    rerender(
      <TurnActivityRowDetail
        id='d-run-3'
        block={{ ...running, status: 'done' }}
        messages={[]}
        conversationId='conv-1'
      />
    );
    await waitFor(() => expect(screen.getByTestId('turn-activity-detail-text').textContent).toBe('完整思考正文'));
    expect(getConversationMessageInvoke).toHaveBeenCalledTimes(1);
    expect(getConversationMessageInvoke).toHaveBeenCalledWith({
      conversation_id: 'conv-1',
      message_id: 'seg-done-1',
    });
  });

  it('shows failure and retry after done when the detail is still missing, and retry recovers', async () => {
    getConversationMessageInvoke.mockRejectedValueOnce(new Error('404'));
    const block = makeBlock({
      id: 'think:done-404',
      kind: 'thinking',
      status: 'done',
      detail_ref: { message_id: 'seg-done-404' },
    });
    render(<TurnActivityRowDetail id='d-done-404' block={block} messages={[]} conversationId='conv-1' />);
    await waitFor(() =>
      expect(screen.getByTestId('turn-activity-row-detail').getAttribute('data-state')).toBe('error')
    );
    expect(screen.getByTestId('turn-activity-row-detail').textContent).toContain('Failed to load details');

    getConversationMessageInvoke.mockResolvedValueOnce({
      id: 'seg-done-404',
      msg_id: 'seg-done-404',
      type: 'thinking',
      content: { content: '重试恢复的思考正文' },
    });
    fireEvent.click(screen.getByTestId('turn-activity-detail-retry'));
    await waitFor(() => expect(screen.getByTestId('turn-activity-detail-text').textContent).toBe('重试恢复的思考正文'));
  });

  it('retries a running→done fetch failure with bounded backoff before showing failure', async () => {
    vi.useFakeTimers();
    getConversationMessageInvoke.mockRejectedValueOnce(new Error('404')).mockResolvedValueOnce({
      id: 'seg-retry-ok',
      msg_id: 'seg-retry-ok',
      type: 'thinking',
      content: { content: '退避重试成功正文' },
    });
    const running = makeBlock({
      id: 'think:retry-ok',
      kind: 'thinking',
      status: 'running',
      detail_ref: { message_id: 'seg-retry-ok' },
    });
    const { rerender } = render(
      <TurnActivityRowDetail id='d-retry-ok' block={running} messages={[]} conversationId='conv-1' />
    );
    rerender(
      <TurnActivityRowDetail
        id='d-retry-ok'
        block={{ ...running, status: 'done' }}
        messages={[]}
        conversationId='conv-1'
      />
    );
    await flushMicrotasks();
    expect(getConversationMessageInvoke).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('turn-activity-row-detail').getAttribute('data-state')).toBe('loading');

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    await flushMicrotasks();
    expect(getConversationMessageInvoke).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('turn-activity-detail-text').textContent).toBe('退避重试成功正文');
  });

  it('stops after bounded retries and clears timers on unmount', async () => {
    vi.useFakeTimers();
    getConversationMessageInvoke.mockRejectedValue(new Error('404'));
    const running = makeBlock({
      id: 'think:retry-bounded',
      kind: 'thinking',
      status: 'running',
      detail_ref: { message_id: 'seg-retry-bounded' },
    });
    const { rerender, unmount } = render(
      <TurnActivityRowDetail id='d-retry-bounded' block={running} messages={[]} conversationId='conv-1' />
    );
    rerender(
      <TurnActivityRowDetail
        id='d-retry-bounded'
        block={{ ...running, status: 'done' }}
        messages={[]}
        conversationId='conv-1'
      />
    );
    await flushMicrotasks();
    expect(getConversationMessageInvoke).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    await flushMicrotasks();
    expect(getConversationMessageInvoke).toHaveBeenCalledTimes(2);
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    await flushMicrotasks();
    expect(getConversationMessageInvoke).toHaveBeenCalledTimes(3);
    await act(async () => {
      vi.advanceTimersByTime(4000);
    });
    await flushMicrotasks();
    expect(getConversationMessageInvoke).toHaveBeenCalledTimes(4);
    expect(screen.getByTestId('turn-activity-row-detail').getAttribute('data-state')).toBe('error');

    unmount();
    await act(async () => {
      vi.advanceTimersByTime(30000);
    });
    await flushMicrotasks();
    expect(getConversationMessageInvoke).toHaveBeenCalledTimes(4);
  });

  it('clears a pending auto-retry timer when unmounted before it fires', async () => {
    vi.useFakeTimers();
    getConversationMessageInvoke.mockRejectedValue(new Error('404'));
    const running = makeBlock({
      id: 'think:retry-unmount',
      kind: 'thinking',
      status: 'running',
      detail_ref: { message_id: 'seg-retry-unmount' },
    });
    const { rerender, unmount } = render(
      <TurnActivityRowDetail id='d-retry-unmount' block={running} messages={[]} conversationId='conv-1' />
    );
    rerender(
      <TurnActivityRowDetail
        id='d-retry-unmount'
        block={{ ...running, status: 'done' }}
        messages={[]}
        conversationId='conv-1'
      />
    );
    await flushMicrotasks();
    expect(getConversationMessageInvoke).toHaveBeenCalledTimes(1);
    unmount();
    await act(async () => {
      vi.advanceTimersByTime(10000);
    });
    await flushMicrotasks();
    expect(getConversationMessageInvoke).toHaveBeenCalledTimes(1);
  });
});

describe('BUG-160 panel header scroll anchoring', () => {
  it('captures the panel header element before toggling via click and keyboard', async () => {
    const capture = vi.fn();
    const user = userEvent.setup();
    render(
      <TurnActivityScrollAnchorContext.Provider value={capture}>
        <TurnActivityView activity={makeActivity()} messages={[]} conversationId='conv-1' />
      </TurnActivityScrollAnchorContext.Provider>
    );
    const toggle = screen.getByTestId('turn-activity-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);
    expect(capture).toHaveBeenLastCalledWith(toggle);
    expect(capture).toHaveBeenCalledTimes(1);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('turn-activity-panel')).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(capture).toHaveBeenLastCalledWith(toggle);
    expect(capture).toHaveBeenCalledTimes(2);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('turn-activity-panel')).not.toBeInTheDocument();

    toggle.focus();
    await user.keyboard('{Enter}');
    expect(capture).toHaveBeenLastCalledWith(toggle);
    expect(capture).toHaveBeenCalledTimes(3);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    await user.keyboard('[Space]');
    expect(capture).toHaveBeenLastCalledWith(toggle);
    expect(capture).toHaveBeenCalledTimes(4);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('BUG-185 zero renderable blocks: disabled toggle and empty panel state', () => {
  it('0 blocks: disables the toggle, drops the arrow and steps chip, and clicking does not open a panel', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-20T10:00:00.000Z'));
    const now = Date.now();
    render(
      <TurnActivityView
        activity={makeActivity({
          started_at_ms: now - 8000,
          header: { title_kind: 'Working', title_source: 'Fallback', step_count: 0 },
          blocks: [],
        })}
      />
    );
    const toggle = screen.getByTestId('turn-activity-toggle');
    expect(toggle).toBeDisabled();
    expect(toggle).toHaveAttribute('aria-disabled', 'true');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('data-empty', 'true');
    expect(toggle.getAttribute('aria-controls')).toBeTruthy();
    expect(screen.getByTestId('turn-activity-header')).toHaveAttribute('data-empty', 'true');
    expect(screen.queryByTestId('turn-activity-arrow')).toBeNull();
    expect(screen.queryByTestId('turn-activity-steps-chip')).toBeNull();
    expect(screen.getByTestId('turn-activity-title')).toHaveTextContent('Working');
    expect(screen.getByTestId('turn-activity-elapsed')).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.queryByTestId('turn-activity-panel')).toBeNull();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('task_plan-only blocks: same disabled/no-arrow/no-fake-chip behavior', () => {
    render(
      <TurnActivityView
        activity={makeActivity({
          header: { title_kind: 'Working', title_source: 'Fallback', step_count: 1 },
          blocks: [makeBlock({ id: 'plan:1', seq: 1, kind: 'task_plan', title_text: 'plan' })],
        })}
      />
    );
    const toggle = screen.getByTestId('turn-activity-toggle');
    expect(toggle).toBeDisabled();
    expect(toggle).toHaveAttribute('aria-disabled', 'true');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('turn-activity-header')).toHaveAttribute('data-empty', 'true');
    expect(screen.queryByTestId('turn-activity-arrow')).toBeNull();
    expect(screen.queryByTestId('turn-activity-steps-chip')).toBeNull();
    fireEvent.click(toggle);
    expect(screen.queryByTestId('turn-activity-panel')).toBeNull();
  });

  it('blocks present: toggle is enabled, shows the arrow and opens the panel list', () => {
    render(<TurnActivityView activity={makeActivity()} />);
    const toggle = screen.getByTestId('turn-activity-toggle');
    expect(toggle).not.toBeDisabled();
    expect(toggle).not.toHaveAttribute('aria-disabled');
    expect(toggle).not.toHaveAttribute('data-empty');
    expect(screen.getByTestId('turn-activity-arrow')).toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('turn-activity-panel')).toBeInTheDocument();
    expect(screen.getByRole('list')).toBeInTheDocument();
    expect(screen.getAllByTestId('turn-activity-row')).toHaveLength(1);
  });

  it('expanded panel that loses all renderable blocks shows the empty state instead of an empty list', () => {
    const { rerender } = render(<TurnActivityView activity={makeActivity()} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    expect(screen.getByTestId('turn-activity-panel')).toBeInTheDocument();
    expect(screen.getByRole('list')).toBeInTheDocument();

    rerender(
      <TurnActivityView
        activity={makeActivity({
          header: { title_kind: 'Working', title_source: 'Fallback', step_count: 0 },
          blocks: [],
        })}
      />
    );
    expect(screen.getByTestId('turn-activity-panel')).toBeInTheDocument();
    const empty = screen.getByTestId('turn-activity-empty');
    expect(empty).toHaveAttribute('role', 'status');
    expect(empty).toHaveTextContent('conversation.turnActivity.noStepsYet');
    expect(screen.queryByTestId('turn-activity-row')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByTestId('turn-activity-arrow')).toBeNull();
    expect(screen.getByTestId('turn-activity-toggle')).toBeDisabled();
    expect(screen.getByTestId('turn-activity-toggle')).toHaveAttribute('aria-expanded', 'true');

    rerender(
      <TurnActivityView
        activity={makeActivity({
          header: { title_kind: 'Working', title_source: 'Fallback', step_count: 1 },
          blocks: [makeBlock({ id: 'plan:1', seq: 1, kind: 'task_plan', title_text: 'plan' })],
        })}
      />
    );
    expect(screen.getByTestId('turn-activity-empty')).toHaveTextContent('conversation.turnActivity.noStepsYet');
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByTestId('turn-activity-arrow')).toBeNull();
  });

  it('BUG-160: clicking a disabled zero-block toggle does not capture a scroll anchor', () => {
    const capture = vi.fn();
    render(
      <TurnActivityScrollAnchorContext.Provider value={capture}>
        <TurnActivityView
          activity={makeActivity({
            header: { title_kind: 'Working', title_source: 'Fallback', step_count: 0 },
            blocks: [],
          })}
        />
      </TurnActivityScrollAnchorContext.Provider>
    );
    const toggle = screen.getByTestId('turn-activity-toggle');
    fireEvent.click(toggle);
    expect(capture).not.toHaveBeenCalled();
    expect(screen.queryByTestId('turn-activity-panel')).toBeNull();
  });
});

describe('P5-1459 group expansion shows child rows once (no duplicated detail text)', () => {
  it('parallel_tasks group expands into children rows only, without RowDetail or empty state', () => {
    const parallelGroup = makeBlock({
      id: 'group-parallel',
      seq: 1,
      kind: 'tool_group',
      group_kind: 'parallel_tasks',
      title_kind: 'ParallelTasks',
      status: 'running',
      children: [
        makeBlock({ id: 'child-ps', seq: 2, kind: 'tool_call', status: 'done', raw_name: 'PowerShell' }),
        makeBlock({ id: 'child-read', seq: 3, kind: 'tool_call', status: 'done', raw_name: 'Read' }),
      ],
    });
    render(<TurnActivityView activity={makeActivity({ blocks: [parallelGroup] })} />);

    const { row, header } = expandGroup('group-parallel');
    expect(header.getAttribute('aria-expanded')).toBe('true');
    expect(header.getAttribute('role')).toBe('button');

    const children = within(row).getByTestId('turn-activity-children');
    const controls = header.getAttribute('aria-controls')!;
    expect(controls).toBeTruthy();
    expect(document.getElementById(controls)).toBe(children);
    expect(within(children).getAllByTestId('turn-activity-row')).toHaveLength(2);
    expect(within(children).getAllByTestId('turn-activity-row')[0].getAttribute('data-depth')).toBe('1');

    expect(within(row).queryByTestId('turn-activity-row-detail')).toBeNull();
    expect(within(row).queryByTestId('turn-activity-detail-text')).toBeNull();
    expect(within(row).queryByTestId('turn-activity-detail-empty')).toBeNull();
    expect(screen.getAllByText('PowerShell')).toHaveLength(1);
    expect(screen.getAllByText('Read')).toHaveLength(1);
  });

  it('workflow group keeps its own description/progress detail and never joins child titles', () => {
    const workflowGroup = makeBlock({
      id: 'group-workflow',
      seq: 1,
      kind: 'tool_group',
      group_kind: 'workflow',
      status: 'running',
      title_text: 'Workflow',
      description: 'Workflow summary',
      progress: { kind: 'workflow', tokens: 2000, elapsed_ms: 5000 },
      children: [makeBlock({ id: 'child-agent', seq: 2, kind: 'subagent', status: 'running', title_text: 'agent-a' })],
    });
    render(<TurnActivityView activity={makeActivity({ blocks: [workflowGroup] })} />);

    const { row, header } = expandGroup('group-workflow');
    const detail = within(row).getByTestId('turn-activity-row-detail');
    expect(header.getAttribute('aria-controls')).toBe(detail.id);
    const detailText = within(detail).getByTestId('turn-activity-detail-text');
    expect(detailText.textContent).toContain('Workflow summary');
    expect(detailText.textContent).not.toContain('agent-a');
    const children = within(row).getByTestId('turn-activity-children');
    expect(within(children).getAllByTestId('turn-activity-row')).toHaveLength(1);
    expect(screen.getAllByText('agent-a')).toHaveLength(1);
  });

  it('a group with progress but no description renders progress only, not joined child titles', () => {
    const progressOnlyGroup = makeBlock({
      id: 'group-progress',
      seq: 1,
      kind: 'tool_group',
      group_kind: 'workflow',
      status: 'running',
      title_text: 'Workflow',
      progress: { kind: 'workflow', tokens: 2000, elapsed_ms: 5000 },
      children: [
        makeBlock({ id: 'child-only', seq: 2, kind: 'subagent', status: 'running', title_text: 'child-only' }),
      ],
    });
    render(<TurnActivityView activity={makeActivity({ blocks: [progressOnlyGroup] })} />);

    const { row } = expandGroup('group-progress');
    const detail = within(row).getByTestId('turn-activity-row-detail');
    const detailText = within(detail).getByTestId('turn-activity-detail-text');
    expect(detailText.textContent).toContain('2000 tokens');
    expect(detailText.textContent).not.toContain('child-only');
    expect(screen.getAllByText('child-only')).toHaveLength(1);
  });

  it('legacy tool_group without group_kind also shows children rows only and keeps the row description', () => {
    const legacyGroup = makeBlock({
      id: 'group-legacy',
      seq: 1,
      kind: 'tool_group',
      status: 'running',
      title_text: 'Legacy group',
      children: [
        makeBlock({ id: 'legacy-a', seq: 2, kind: 'tool_call', status: 'done', raw_name: 'Alpha' }),
        makeBlock({ id: 'legacy-b', seq: 3, kind: 'tool_call', status: 'done', raw_name: 'Beta' }),
      ],
    });
    render(<TurnActivityView activity={makeActivity({ blocks: [legacyGroup] })} />);

    const { row } = expandGroup('group-legacy');
    expect(within(row).getByTestId('turn-activity-row-description').textContent).toBe('2 tool calls');
    expect(within(row).queryByTestId('turn-activity-row-detail')).toBeNull();
    expect(within(row).queryByTestId('turn-activity-detail-text')).toBeNull();
    expect(within(row).queryByTestId('turn-activity-detail-empty')).toBeNull();
    const children = within(row).getByTestId('turn-activity-children');
    expect(within(children).getAllByTestId('turn-activity-row')).toHaveLength(2);
    expect(screen.getAllByText('Alpha')).toHaveLength(1);
    expect(screen.getAllByText('Beta')).toHaveLength(1);
  });

  it('stays collapsed by default and toggles with keyboard Enter/Space', () => {
    const parallelGroup = makeBlock({
      id: 'group-keyboard',
      seq: 1,
      kind: 'tool_group',
      group_kind: 'parallel_tasks',
      status: 'running',
      title_kind: 'ParallelTasks',
      children: [makeBlock({ id: 'child-kb', seq: 2, kind: 'tool_call', status: 'done', raw_name: 'PowerShell' })],
    });
    render(<TurnActivityView activity={makeActivity({ blocks: [parallelGroup] })} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const row = findRow('group-keyboard');
    const header = within(row).getByTestId('turn-activity-row-toggle');
    expect(header.getAttribute('aria-expanded')).toBe('false');
    expect(within(row).queryByTestId('turn-activity-children')).toBeNull();
    expect(within(row).queryByTestId('turn-activity-row-detail')).toBeNull();

    header.focus();
    fireEvent.keyDown(header, { key: 'Enter' });
    expect(header.getAttribute('aria-expanded')).toBe('true');
    expect(within(row).getByTestId('turn-activity-children')).toBeInTheDocument();
    expect(within(row).queryByTestId('turn-activity-row-detail')).toBeNull();

    fireEvent.keyDown(header, { key: ' ' });
    expect(header.getAttribute('aria-expanded')).toBe('false');
    expect(within(row).queryByTestId('turn-activity-children')).toBeNull();
  });

  it('V2 subagent card still renders SubagentStepsView, not TurnActivityRowDetail', () => {
    const subagent = makeBlock({
      id: 'subagent:sa_1',
      seq: 1,
      kind: 'subagent',
      status: 'running',
      title_text: 'Researcher',
      subagent: { status: 'running' },
      children: [makeBlock({ id: 'substep:sa_1:1', seq: 2, kind: 'tool_call', status: 'done', raw_name: 'Read' })],
    });
    render(<TurnActivityView activity={makeActivity({ blocks: [subagent] })} />);
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const row = findRow('subagent:sa_1');
    fireEvent.click(within(row).getByTestId('turn-activity-row-toggle'));
    expect(within(row).getByTestId('subagent-detail-body')).toBeInTheDocument();
    expect(within(row).getByTestId('subagent-steps-list')).toBeInTheDocument();
    expect(within(row).queryByTestId('turn-activity-row-detail')).toBeNull();
  });
});
