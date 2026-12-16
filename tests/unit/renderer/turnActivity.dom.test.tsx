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
import TurnActivityPanel, {
  computeActivityWindow,
} from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityPanel';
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
    expect(rows).toHaveLength(12);
    expect(rows.map((row) => row.getAttribute('data-block-kind'))).toEqual([
      'thinking',
      'text_note',
      'tool_call',
      'tool_group',
      'tool_group',
      'task_plan',
      'subagent',
      'background_task',
      'permission',
      'status',
      'error',
      'future_kind',
    ]);
    const titles = screen.getAllByTestId('turn-activity-row-title').map((el) => el.textContent);
    expect(titles).toEqual([
      'think',
      'note',
      'Bash',
      'par',
      'wf',
      'plan',
      'sub',
      'bg',
      'perm',
      'stat',
      'boom',
      'future',
    ]);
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
    const text = screen.getByTestId('turn-activity-detail-text').textContent ?? '';
    expect(text).toContain('✓ read readme');
    expect(text).toContain('○ write patch');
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

  it('marks >50 blocks for content-visibility and windows >200 blocks with scroll updates', () => {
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
    Object.defineProperty(list, 'scrollHeight', { configurable: true, value: 260 * 32 });
    Object.defineProperty(list, 'clientHeight', { configurable: true, value: 360 });
    // L6: first mount of a >200 block panel targets the latest steps (tail), not the top.
    const initialStart = Number(list.getAttribute('data-window-start'));
    expect(initialStart).toBeGreaterThan(0);
    expect(list.getAttribute('data-window-end')).toBe('260');
    expect(screen.getByText('row-259')).toBeInTheDocument();
    expect(screen.queryByText('row-0')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('turn-activity-row').length).toBeLessThan(260);

    list.scrollTop = 4000;
    fireEvent.scroll(list);
    const scrolledStart = Number(list.getAttribute('data-window-start'));
    expect(scrolledStart).toBeGreaterThan(0);
    expect(scrolledStart).toBeLessThan(initialStart);
    const visibleAfter = screen.getAllByTestId('turn-activity-row');
    expect(visibleAfter.length).toBeLessThan(260);
    expect(visibleAfter.length).toBeGreaterThan(0);
    huge.unmount();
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

describe('P5-819 L1 window clamp and expanded-height resilience', () => {
  it('clamps start/end into [0,total] and guarantees a non-empty window at boundaries', () => {
    expect(computeActivityWindow(0, 0, 360)).toEqual({ start: 0, end: 0 });
    expect(computeActivityWindow(5, 0, 360)).toEqual({ start: 0, end: 5 });
    expect(computeActivityWindow(220, 0, 360)).toEqual({ start: 0, end: 20 });
    // Inputs from P5-817: oversized scrollTop / exactly at estimated end.
    expect(computeActivityWindow(220, 7800, 360)).toEqual({ start: 200, end: 220 });
    expect(computeActivityWindow(220, 7296, 360)).toEqual({ start: 200, end: 220 });
    expect(computeActivityWindow(220, -500, 360).start).toBe(0);
    expect(computeActivityWindow(220, 0, 100000)).toEqual({ start: 0, end: 220 });
    expect(computeActivityWindow(220, Number.NaN, 360).start).toBe(0);
    for (const scrollTop of [-100, 0, 100, 4000, 7040, 7296, 7800, 99999]) {
      for (const viewportHeight of [0, 360, 120, 2000]) {
        const { start, end } = computeActivityWindow(220, scrollTop, viewportHeight);
        expect(start).toBeGreaterThanOrEqual(0);
        expect(end).toBeLessThanOrEqual(220);
        expect(end).toBeGreaterThan(start);
      }
    }
  });

  it('keeps a non-empty clamped window when an expanded row makes scrollTop exceed the estimate', () => {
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
    Object.defineProperty(list, 'scrollHeight', { configurable: true, value: 260 * 32 });
    Object.defineProperty(list, 'clientHeight', { configurable: true, value: 360 });
    expect(screen.getByText('exp-row-259')).toBeInTheDocument();

    // Expand a visible tail row (its height grows past the 32px estimate).
    const toggles = screen.getAllByTestId('turn-activity-row-toggle');
    fireEvent.click(toggles[toggles.length - 1]);
    expect(screen.getAllByTestId('turn-activity-row-detail').length).toBeGreaterThan(0);

    // Simulate the browser reporting scrollTop far beyond the fixed-height estimate.
    list.scrollTop = 99999;
    fireEvent.scroll(list);
    const start = Number(list.getAttribute('data-window-start'));
    const end = Number(list.getAttribute('data-window-end'));
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeLessThanOrEqual(260);
    expect(end).toBeGreaterThan(start);
    expect(screen.getAllByTestId('turn-activity-row').length).toBeGreaterThan(0);
    const topSpacer = list.querySelector('[data-testid="turn-activity-window-top"]') as HTMLElement | null;
    const bottomSpacer = list.querySelector('[data-testid="turn-activity-window-bottom"]') as HTMLElement | null;
    if (topSpacer) expect(topSpacer.style.height.endsWith('px')).toBe(true);
    if (bottomSpacer) expect(bottomSpacer.style.height.endsWith('px')).toBe(true);
    expect(list.innerHTML).not.toContain('height: -');
  });
});
