/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
import TurnActivityPanel from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityPanel';
import TurnActivityRowDetail from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityRowDetail';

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
});

describe('TurnActivityPanel auto-follow', () => {
  it('follows appends only while pinned to the bottom; scroll-up shows newSteps', () => {
    const initialBlocks = [
      makeBlock({ id: 'b1', seq: 1, kind: 'thinking', title_text: 'one' }),
      makeBlock({ id: 'b2', seq: 2, kind: 'thinking', title_text: 'two' }),
    ];
    const { rerender } = render(
      <TurnActivityPanel
        id='panel-1'
        headerId='header-1'
        activity={makeActivity({ revision: 1, blocks: initialBlocks })}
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
          blocks: [...initialBlocks, makeBlock({ id: 'b3', seq: 3, kind: 'thinking', title_text: 'three' })],
        })}
      />
    );
    const newSteps = screen.getByTestId('turn-activity-new-steps');
    expect(newSteps).toBeInTheDocument();
    expect(list.scrollTop).toBe(0);

    fireEvent.click(newSteps);
    expect(list.scrollTop).toBe(700);
    expect(screen.queryByTestId('turn-activity-new-steps')).not.toBeInTheDocument();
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
