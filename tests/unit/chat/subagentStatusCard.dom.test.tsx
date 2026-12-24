/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessageToolCall, IMessageToolGroup } from '@/common/chat/chatLib';
import type { NormalizedToolCall } from '@/common/chat/normalizeToolCall';

const getConversationMessageInvoke = vi.fn();

vi.mock('@/common', () => ({
  ipcBridge: {
    database: {
      getConversationMessage: { invoke: (...args: unknown[]) => getConversationMessageInvoke(...args) },
    },
  },
}));

vi.mock('@/renderer/components/media/LocalImageView', () => ({
  __esModule: true,
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    <img src={src} alt={alt} className={className} data-testid='local-image' />
  ),
}));

vi.mock('@/renderer/utils/file/download', () => ({
  downloadFileFromPath: vi.fn().mockResolvedValue(undefined),
}));

const TEMPLATES: Record<string, string> = {
  'conversation.turnActivity.subagent': '子代理',
  'conversation.turnActivity.subagentTypeExplore': '探索',
  'conversation.turnActivity.subagentTypeVerifier': '验证',
  'conversation.turnActivity.subagentTypeFork': 'Fork',
  'conversation.turnActivity.subagentStatusRunning': '运行中',
  'conversation.turnActivity.subagentStatusCompleted': '已完成',
  'conversation.turnActivity.subagentStatusFailed': '失败',
  'conversation.turnActivity.subagentStatusInterrupted': '已中断',
  'conversation.turnActivity.subagentStatusClosed': '已关闭',
  'conversation.turnActivity.subagentTurns_one': '{{count}} 轮',
  'conversation.turnActivity.subagentTurns_other': '{{count}} 轮',
  'conversation.turnActivity.subagentTokens': '{{input}} / {{output}} tok',
  'conversation.turnActivity.subagentTokensFull': '输入 {{input}}，输出 {{output}} tokens',
  'conversation.turnActivity.subagentResult': '结果',
  'conversation.turnActivity.subagentError': '错误',
  'conversation.turnActivity.subagentCopyResult': '复制结果',
  'conversation.turnActivity.subagentCopyError': '复制错误',
  'conversation.turnActivity.subagentUnseenDone': '新完成',
  'conversation.turnActivity.subagentUnseenFailed': '新失败',
  'conversation.turnActivity.subagentUnseenAria': '已结束，尚未查看',
  'conversation.turnActivity.subagentAnnounceCompleted': '子代理 {{name}} 已完成',
  'conversation.turnActivity.subagentAnnounceFailed': '子代理 {{name}} 失败',
  'conversation.turnActivity.subagentAnnounceInterrupted': '子代理 {{name}} 已中断',
  'conversation.turnActivity.subagentAnnounceClosed': '子代理 {{name}} 已关闭',
  'conversation.turnActivity.expandAll': '展开全部',
  'conversation.turnActivity.copied': '已复制',
  'conversation.turnActivity.showDetails': '显示详情',
  'conversation.turnActivity.hideDetails': '隐藏详情',
  'conversation.toolSteps.workflow.subagent': '子代理 {{taskId}}',
  'conversation.toolSteps.input': 'Input',
  'conversation.toolSteps.output': 'Output',
  'common.copy': '复制',
  'common.collapse': '收起',
  'conversation.turnActivity.toolCall': '工具调用',
  'conversation.turnActivity.blocked': '已阻塞',
  'conversation.turnActivity.running': '运行中',
  'conversation.turnActivity.done': '完成',
  'conversation.turnActivity.failed': '失败',
  'conversation.turnActivity.stopped': '已停止',
  'conversation.turnActivity.subagentSteps': '步骤',
  'conversation.turnActivity.subagentStepsAria': '{{name}} 的步骤',
  'conversation.turnActivity.subagentStepsMore_one': '显示其余 {{count}} 步',
  'conversation.turnActivity.subagentStepsMore_other': '显示其余 {{count}} 步',
  'conversation.turnActivity.subagentStepsShowLess': '收起步骤',
  'conversation.turnActivity.subagentStepsOmitted_one': '另有 {{count}} 步未包含',
  'conversation.turnActivity.subagentStepsOmitted_other': '另有 {{count}} 步未包含',
  'conversation.turnActivity.subagentStepAria': '{{tool}} · {{status}}',
  'conversation.toolSteps.label.readEmpty': '读取',
  'conversation.toolSteps.label.writeEmpty': '写入',
  'conversation.toolSteps.label.editEmpty': '编辑',
  'conversation.toolSteps.label.runEmpty': '执行命令',
  'conversation.toolSteps.label.searchEmpty': '搜索',
  'conversation.toolSteps.label.globEmpty': '匹配文件',
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      let template: string | undefined;
      if (typeof options?.count === 'number') {
        template = TEMPLATES[`${key}_${options.count === 1 ? 'one' : 'other'}`] ?? TEMPLATES[key];
      }
      template = template ?? TEMPLATES[key] ?? (options?.defaultValue as string | undefined) ?? key;
      return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(options?.[name] ?? ''));
    },
  }),
}));

import MessageToolCall from '@/renderer/pages/conversation/Messages/components/MessageToolCall';
import MessageToolGroupSummary from '@/renderer/pages/conversation/Messages/components/MessageToolGroupSummary';
import SubagentStatusCard from '@/renderer/pages/conversation/Messages/components/Subagent/SubagentStatusCard';
import SubagentLiveAnnouncer from '@/renderer/pages/conversation/Messages/components/TurnActivity/SubagentLiveAnnouncer';
import {
  markSubagentUnseen,
  resetSubagentUnseenForTest,
} from '@/renderer/pages/conversation/Messages/components/TurnActivity/subagentUnseenStore';

type IOCallback = (entries: IntersectionObserverEntry[], observer: IntersectionObserver) => void;
const observers: Array<{ cb: IOCallback; elements: Element[] }> = [];

class MockIntersectionObserver {
  cb: IOCallback;
  elements: Element[] = [];
  constructor(cb: IOCallback) {
    this.cb = cb;
    observers.push({ cb, elements: this.elements });
  }
  observe(element: Element) {
    this.elements.push(element);
  }
  unobserve() {}
  disconnect() {}
}

const fireVisibility = (id: string, ratio: number) => {
  const card = document.querySelector(`[data-subagent-id="${id}"]`);
  const observer = observers.find((entry) => card && entry.elements.includes(card));
  act(() => {
    observer?.cb(
      [
        {
          isIntersecting: ratio >= 0.5,
          intersectionRatio: ratio,
          target: card,
        } as unknown as IntersectionObserverEntry,
      ],
      {} as IntersectionObserver
    );
  });
};

const makeToolCallMessage = (content: IMessageToolCall['content']): IMessageToolCall => ({
  id: 'msg-1',
  conversation_id: 'conv-1',
  type: 'tool_call',
  content,
});

const makeItem = (overrides: Partial<NormalizedToolCall> = {}): NormalizedToolCall => ({
  key: 'call-1',
  name: 'Spawn',
  status: 'running',
  subagent: { subagent_id: 'sa_1', name: '研究员', status: 'running' },
  ...overrides,
});

const makeClassicItem = (steps: unknown[], meta: Record<string, unknown> = {}) =>
  makeItem({
    status: 'running',
    subagent: {
      subagent_id: 'sa_1',
      name: '研究员',
      status: 'running',
      ...meta,
      steps,
    } as unknown as NormalizedToolCall['subagent'],
  });

beforeEach(() => {
  resetSubagentUnseenForTest();
  getConversationMessageInvoke.mockReset();
  observers.length = 0;
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('classic subagent card', () => {
  it('renders SubagentStatusCard from MessageToolCall content.subagent without args JSON', () => {
    const message = makeToolCallMessage({
      call_id: 'call-1',
      name: 'Spawn',
      args: { name: '研究员', description: 'secret-args-payload' },
      input: { name: '研究员', description: 'secret-args-payload' },
      description: 'secret-description',
      status: 'completed',
      subagent: {
        subagent_id: 'sa_1',
        name: '研究员',
        status: 'completed',
        turns: 3,
        tokens_in: 1200,
        tokens_out: 400,
        result_excerpt: '调研完成',
      },
    });
    const { container } = render(<MessageToolCall message={message} />);
    expect(screen.getByTestId('subagent-status-card')).toBeInTheDocument();
    expect(screen.getByTestId('subagent-card-name').textContent).toBe('研究员');
    expect(screen.getByTestId('subagent-card-meta').textContent).toContain('3 轮');
    expect(screen.getByTestId('subagent-card-meta').textContent).toContain('1.2k / 400 tok');
    expect(screen.getByTestId('subagent-status-pill').textContent).toContain('已完成');
    const text = container.textContent ?? '';
    expect(text).not.toContain('secret-args-payload');
    expect(text).not.toContain('secret-description');
    expect(text).not.toContain('Input');
    expect(text).not.toContain('Output');
  });

  it('branches subagent items in MessageToolGroupSummary and keeps normal tools intact', () => {
    const message: IMessageToolGroup = {
      id: 'group-1',
      conversation_id: 'conv-1',
      type: 'tool_group',
      content: [
        {
          call_id: 'call-sub',
          name: 'ExecCommand',
          description: '后台任务描述',
          status: 'Success',
          render_output_as_markdown: false,
          progress: {
            kind: 'background_task',
            task_kind: 'subagent',
            task_id: 'sa_9',
            description: '先执行命令',
            elapsed_ms: 3200,
          },
          confirmationDetails: {
            type: 'exec',
            title: 'Exec',
            rootCommand: 'echo',
            command: 'echo secret-group-args',
          },
        },
        {
          call_id: 'call-plain',
          name: 'Read',
          description: '读取文件',
          status: 'Success',
          render_output_as_markdown: false,
          result_display: 'plain output',
        },
      ],
    };
    const { container } = render(<MessageToolGroupSummary messages={[message]} />);
    fireEvent.click(screen.getByText(/View Steps/));
    expect(screen.getByTestId('subagent-status-card')).toBeInTheDocument();
    expect(screen.getByTestId('subagent-status-card').getAttribute('data-subagent-minimal')).toBe('true');
    expect(screen.getByText('先执行命令')).toBeInTheDocument();
    expect(screen.getByText('Read')).toBeInTheDocument();
    const text = container.textContent ?? '';
    expect(text).not.toContain('secret-group-args');
    expect(text).not.toContain('Input');
  });

  it('renders a non-expandable minimal card for legacy background_task subagent progress', () => {
    const item = makeItem({
      subagent: undefined,
      status: 'running',
      progress: undefined,
      groupEntryProgress: {
        label: 'worker',
        model: 'm',
        done: false,
        tokens: 10,
        tool_calls: 1,
        duration_ms: 3200,
      },
    });
    // background_task lives on tool_call progress, not groupEntryProgress.
    const progressItem: NormalizedToolCall = {
      ...item,
      progress: {
        kind: 'background_task',
        task_kind: 'subagent',
        task_id: 'sa_7',
        description: '后台子代理',
        elapsed_ms: 3200,
      },
    };
    render(<SubagentStatusCard item={progressItem} />);
    const card = screen.getByTestId('subagent-status-card');
    expect(card.getAttribute('data-subagent-minimal')).toBe('true');
    expect(screen.queryByTestId('subagent-status-card-toggle')).not.toBeInTheDocument();
    expect(screen.getByTestId('subagent-card-name').textContent).toBe('后台子代理');
    expect(screen.getByTestId('subagent-status-pill').textContent).toContain('运行中');
    expect(screen.getByTestId('subagent-card-elapsed').textContent).toBe('3s');
    expect(screen.queryByTestId('subagent-card-body')).not.toBeInTheDocument();
  });

  it('uses a button header with aria wiring and shows error before result when expanded', () => {
    const item = makeItem({
      status: 'failed',
      subagent: {
        subagent_id: 'sa_1',
        name: '研究员',
        status: 'failed',
        error_excerpt: '出错了',
        result_excerpt: '部分结果',
      },
    });
    render(<SubagentStatusCard item={item} />);
    const toggle = screen.getByTestId('subagent-status-card-toggle');
    expect(toggle.tagName).toBe('BUTTON');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toContain('研究员');
    expect(toggle.getAttribute('aria-label')).toContain('失败');
    const controls = toggle.getAttribute('aria-controls');
    expect(controls).toBeTruthy();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(controls ?? '')).not.toBeNull();
    const excerpts = screen.getAllByTestId('subagent-excerpt');
    expect(excerpts.map((el) => el.getAttribute('data-kind'))).toEqual(['error', 'result']);
  });

  it('is not a button when there is no excerpt content', () => {
    render(
      <SubagentStatusCard item={makeItem({ subagent: { subagent_id: 'sa_1', name: '研究员', status: 'completed' } })} />
    );
    expect(screen.queryByTestId('subagent-status-card-toggle')).not.toBeInTheDocument();
    expect(screen.getByTestId('subagent-status-card-header').getAttribute('role')).toBeNull();
  });

  it('shares the unseen store and clears the badge on expand or when visible', () => {
    const item = makeItem({
      status: 'completed',
      subagent: { subagent_id: 'sa_1', name: '研究员', status: 'completed', result_excerpt: 'ok' },
    });
    markSubagentUnseen('sa_1', 'completed');
    const { unmount } = render(<SubagentStatusCard item={item} />);
    const badge = screen.getByTestId('subagent-unseen-badge');
    expect(badge.textContent).toBe('新完成');
    fireEvent.click(screen.getByTestId('subagent-status-card-toggle'));
    expect(screen.queryByTestId('subagent-unseen-badge')).not.toBeInTheDocument();
    unmount();

    resetSubagentUnseenForTest();
    markSubagentUnseen('sa_1', 'completed');
    render(<SubagentStatusCard item={item} />);
    expect(screen.getByTestId('subagent-unseen-badge')).toBeInTheDocument();
    fireVisibility('sa_1', 1);
    expect(screen.queryByTestId('subagent-unseen-badge')).not.toBeInTheDocument();
  });

  it('highlights and announces terminal edges but not rows mounted terminal', () => {
    vi.useFakeTimers();
    const running = makeItem({ subagent: { subagent_id: 'sa_1', name: '研究员', status: 'running' } });
    const { rerender } = render(
      <>
        <SubagentStatusCard item={running} />
        <SubagentLiveAnnouncer />
      </>
    );
    const live = screen.getByTestId('subagent-live-region');
    rerender(
      <>
        <SubagentStatusCard
          item={makeItem({
            status: 'completed',
            subagent: { subagent_id: 'sa_1', name: '研究员', status: 'completed' },
          })}
        />
        <SubagentLiveAnnouncer />
      </>
    );
    const card = screen.getByTestId('subagent-status-card');
    expect(card.getAttribute('data-just-finished')).toBe('true');
    expect(live.textContent).toBe('子代理 研究员 已完成');
    act(() => {
      vi.advanceTimersByTime(1600);
    });
    expect(card.getAttribute('data-just-finished')).toBeNull();
  });

  it('does not fetch, highlight or announce when mounted already completed', () => {
    render(
      <>
        <SubagentStatusCard
          item={makeItem({
            status: 'completed',
            subagent: { subagent_id: 'sa_1', name: '研究员', status: 'completed' },
          })}
        />
        <SubagentLiveAnnouncer />
      </>
    );
    expect(screen.getByTestId('subagent-status-card').getAttribute('data-just-finished')).toBeNull();
    expect(screen.getByTestId('subagent-live-region').textContent).toBe('');
    expect(getConversationMessageInvoke).not.toHaveBeenCalled();
  });

  it('keeps the normal tool call path unchanged', () => {
    const message = makeToolCallMessage({
      call_id: 'call-plain',
      name: 'Read',
      args: { file_path: 'a.txt' },
      input: { file_path: 'a.txt' },
      status: 'completed',
    });
    render(<MessageToolCall message={message} />);
    expect(screen.queryByTestId('subagent-status-card')).not.toBeInTheDocument();
    expect(screen.getByText('Read')).toBeInTheDocument();
  });

  it('never loads full messages for subagent cards', () => {
    const item = makeItem({
      status: 'completed',
      subagent: { subagent_id: 'sa_1', name: '研究员', status: 'completed', result_excerpt: '结果' },
    });
    const { container } = render(<SubagentStatusCard item={item} />);
    fireEvent.click(screen.getByTestId('subagent-status-card-toggle'));
    expect(getConversationMessageInvoke).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="turn-activity-tool-detail"]')).toBeNull();
  });
});

describe('classic subagent step list (P5-1077c)', () => {
  it('renders steps before excerpts without args or input/output', () => {
    const item = makeClassicItem(
      [
        { step_index: 0, tool_name: 'Read', status: 'running', elapsed_ms: 1100, label: { kind: 'read' } },
        {
          step_index: 1,
          tool_name: 'ExecCommand',
          status: 'done',
          elapsed_ms: 2200,
          label: { kind: 'run', detail: 'secret-cmd', detail_source: 'description' },
        },
        { step_index: 2, tool_name: 'Edit', status: 'error', elapsed_ms: 300 },
      ],
      { status: 'failed', error_excerpt: '出错了', result_excerpt: '部分结果' }
    );
    const { container } = render(<SubagentStatusCard item={item} />);
    const toggle = screen.getByTestId('subagent-status-card-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    const body = screen.getByTestId('subagent-card-body');
    const list = screen.getByTestId('subagent-step-list');
    expect(list.getAttribute('role')).toBe('list');
    expect(list.getAttribute('aria-label')).toBe('研究员 的步骤');
    const stepRows = within(list).getAllByTestId('subagent-step-row');
    expect(stepRows).toHaveLength(3);
    expect(within(stepRows[0]).getByText('读取')).toBeInTheDocument();
    expect(within(stepRows[0]).getByText('运行中')).toBeInTheDocument();
    expect(stepRows[0].getAttribute('data-step-status')).toBe('running');
    expect(within(stepRows[0]).getByText('1s')).toBeInTheDocument();

    expect(within(stepRows[1]).getByText('执行命令')).toBeInTheDocument();
    expect(stepRows[1].getAttribute('aria-label')).toBe('执行命令 · 完成');
    expect(stepRows[1].getAttribute('data-step-status')).toBe('done');

    expect(stepRows[2].getAttribute('data-step-status')).toBe('failed');
    expect(within(stepRows[2]).getByText('失败')).toBeInTheDocument();
    expect(within(stepRows[2]).getByText('编辑')).toBeInTheDocument();

    const excerpts = within(body).getAllByTestId('subagent-excerpt');
    expect(excerpts.map((el) => el.getAttribute('data-kind'))).toEqual(['error', 'result']);
    // Steps come before the excerpts in DOM order.
    expect(list.compareDocumentPosition(excerpts[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const text = container.textContent ?? '';
    expect(text).not.toContain('secret-cmd');
    expect(text).not.toContain('Input');
    expect(text).not.toContain('Output');
    expect(container.querySelector('pre')).toBeNull();
    expect(container.querySelector('[data-testid="turn-activity-tool-detail"]')).toBeNull();
    expect(getConversationMessageInvoke).not.toHaveBeenCalled();
  });

  it('uses tool_name fallback mapped to localized names and keeps unknown tools verbatim', () => {
    const item = makeClassicItem([
      { step_index: 0, tool_name: 'Grep', status: 'done' },
      { step_index: 1, tool_name: 'McpFoo', status: 'pending' },
      { step_index: 2, status: 'done' },
    ]);
    render(<SubagentStatusCard item={item} />);
    fireEvent.click(screen.getByTestId('subagent-status-card-toggle'));
    const rows = screen.getAllByTestId('subagent-step-row');
    expect(within(rows[0]).getByText('搜索')).toBeInTheDocument();
    expect(within(rows[1]).getByText('McpFoo')).toBeInTheDocument();
    expect(rows[1].getAttribute('data-step-status')).toBe('pending');
    expect(within(rows[2]).getByText('工具调用')).toBeInTheDocument();
  });

  it('folds >30 steps, shows the omitted note and toggles show fewer', () => {
    const steps = Array.from({ length: 31 }, (_, index) => ({
      step_index: index,
      tool_name: 'Read',
      status: 'done',
      label: { kind: 'read' },
    }));
    const item = makeClassicItem(steps, { steps_total: 45 });
    render(<SubagentStatusCard item={item} />);
    fireEvent.click(screen.getByTestId('subagent-status-card-toggle'));
    const list = screen.getByTestId('subagent-step-list');
    expect(within(list).getAllByTestId('subagent-step-row')).toHaveLength(30);
    const note = screen.getByTestId('subagent-steps-omitted');
    expect(note.getAttribute('role')).toBe('note');
    expect(note.textContent).toContain('另有 14 步未包含');
    const more = screen.getByTestId('subagent-steps-more');
    expect(within(list).queryByTestId('subagent-steps-more')).not.toBeInTheDocument();
    expect(more.textContent).toBe('显示其余 1 步');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(more.getAttribute('aria-controls')).toBe(list.id);

    more.focus();
    fireEvent.click(more);
    expect(within(list).getAllByTestId('subagent-step-row')).toHaveLength(31);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(more.textContent).toBe('收起步骤');
    expect(document.activeElement).toBe(more);

    fireEvent.click(more);
    expect(within(list).getAllByTestId('subagent-step-row')).toHaveLength(30);
  });

  it('stays non-expandable when steps and excerpts are both empty', () => {
    render(<SubagentStatusCard item={makeClassicItem([], { status: 'completed' })} />);
    expect(screen.queryByTestId('subagent-status-card-toggle')).not.toBeInTheDocument();
    expect(screen.getByTestId('subagent-status-card-header').getAttribute('role')).toBeNull();
  });

  it('renders a built-in type chip replacing kindLabel on a full card', () => {
    const item = makeItem({
      subagent: {
        subagent_id: 'sa_1',
        name: '研究员',
        status: 'running',
        agent_type: 'fork',
      } as unknown as NormalizedToolCall['subagent'],
    });
    render(<SubagentStatusCard item={item} />);
    const chip = screen.getByTestId('subagent-type-chip');
    expect(chip.tagName).toBe('SPAN');
    expect(chip).toHaveAttribute('data-subagent-type', 'fork');
    expect(chip).toHaveAttribute('data-verbatim', 'false');
    expect(chip).toHaveAttribute('title', 'fork');
    expect(chip).toHaveTextContent('Fork');
    expect(chip).not.toHaveAttribute('tabindex');
    expect(chip).not.toHaveAttribute('role');
    const titleRow = screen.getByTestId('subagent-card-name').parentElement as HTMLElement;
    expect(titleRow.children).toHaveLength(2);
    expect(titleRow.children[1]).toBe(chip);
    expect(within(titleRow).queryByText('子代理')).toBeNull();
  });

  it.each([
    ['explore', '探索'],
    ['verifier', '验证'],
    ['fork', 'Fork'],
  ] as const)('renders the localized %s chip', (agentType, label) => {
    const item = makeItem({
      subagent: {
        subagent_id: 'sa_1',
        name: '研究员',
        status: 'running',
        agent_type: agentType,
      } as unknown as NormalizedToolCall['subagent'],
    });
    render(<SubagentStatusCard item={item} />);
    const chip = screen.getByTestId('subagent-type-chip');
    expect(chip).toHaveAttribute('data-subagent-type', agentType);
    expect(chip).toHaveAttribute('data-verbatim', 'false');
    expect(chip).toHaveTextContent(label);
    expect(chip).toHaveAttribute('title', agentType);
  });

  it('renders a custom type verbatim in the neutral chip with the raw slug as title', () => {
    const item = makeItem({
      subagent: {
        subagent_id: 'sa_1',
        name: '研究员',
        status: 'running',
        agent_type: 'code-reviewer-with-a-long-name',
      } as unknown as NormalizedToolCall['subagent'],
    });
    render(<SubagentStatusCard item={item} />);
    const chip = screen.getByTestId('subagent-type-chip');
    expect(chip).toHaveAttribute('data-verbatim', 'true');
    expect(chip).toHaveTextContent('code-reviewer-with-a-long-name');
    expect(chip).toHaveAttribute('title', 'code-reviewer-with-a-long-name');
  });

  it.each([undefined, 'general'])('keeps kindLabel and renders no chip for agent_type %s', (agentType) => {
    const subagent: Record<string, unknown> = { subagent_id: 'sa_1', name: '研究员', status: 'running' };
    if (agentType !== undefined) subagent.agent_type = agentType;
    const item = makeItem({ subagent: subagent as unknown as NormalizedToolCall['subagent'] });
    render(<SubagentStatusCard item={item} />);
    expect(screen.queryByTestId('subagent-type-chip')).toBeNull();
    const titleRow = screen.getByTestId('subagent-card-name').parentElement as HTMLElement;
    expect(titleRow.children).toHaveLength(2);
    expect(titleRow.children[1]).toHaveTextContent('子代理');
    expect(screen.getByTestId('subagent-status-card-header')).toHaveAttribute('aria-label', '研究员 · 子代理 · 运行中');
  });

  it('renders the type chip on a legacy minimal card from progress.subagent.agent_type', () => {
    const item = makeItem({
      subagent: undefined,
      progress: {
        kind: 'background_task',
        task_kind: 'subagent',
        task_id: 'sa_9',
        description: 'legacy worker',
        subagent: { agent_type: 'explore' },
      },
    });
    render(<SubagentStatusCard item={item} />);
    expect(screen.getByTestId('subagent-status-card')).toHaveAttribute('data-subagent-minimal', 'true');
    const chip = screen.getByTestId('subagent-type-chip');
    expect(chip).toHaveAttribute('data-subagent-type', 'explore');
    expect(chip).toHaveTextContent('探索');
    const titleRow = screen.getByTestId('subagent-card-name').parentElement as HTMLElement;
    expect(titleRow.children).toHaveLength(2);
    expect(titleRow.children[1]).toBe(chip);
    expect(within(titleRow).queryByText('子代理')).toBeNull();
  });

  it('includes the type label in the header aria-label after the name', () => {
    const item = makeItem({
      subagent: {
        subagent_id: 'sa_1',
        name: '研究员',
        status: 'running',
        agent_type: 'verifier',
      } as unknown as NormalizedToolCall['subagent'],
    });
    render(<SubagentStatusCard item={item} />);
    expect(screen.getByTestId('subagent-status-card-header')).toHaveAttribute(
      'aria-label',
      '研究员 · 验证 · 子代理 · 运行中'
    );
  });
});
