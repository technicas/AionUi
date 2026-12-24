/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TurnActivityBlock } from '@/common/chat/turnActivity';
import { normalizeTurnActivityBlock } from '@/common/chat/turnActivity';

const getConversationMessageInvoke = vi.fn();

vi.mock('@/common', () => ({
  ipcBridge: {
    database: {
      getConversationMessage: { invoke: (...args: unknown[]) => getConversationMessageInvoke(...args) },
    },
  },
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
  'conversation.turnActivity.subagentSteps': '步骤',
  'conversation.turnActivity.subagentStepsAria': '{{name}} 的步骤',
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
  'conversation.turnActivity.running': '运行中',
  'conversation.turnActivity.done': '完成',
  'conversation.turnActivity.failed': '失败',
  'conversation.turnActivity.stopped': '已停止',
  'common.copy': '复制',
  'common.collapse': '收起',
  'conversation.turnActivity.backgroundTask': '后台任务',
  'conversation.turnActivity.toolCall': '工具调用',
  'conversation.turnActivity.blocked': '已阻塞',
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

import TurnActivityRow from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityRow';
import TurnActivityRowDetail from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityRowDetail';
import SubagentLiveAnnouncer from '@/renderer/pages/conversation/Messages/components/TurnActivity/SubagentLiveAnnouncer';
import {
  resetSubagentUnseenForTest,
  setSubagentRowVisible,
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
  const row = document.querySelector(`[data-subagent-id="${id}"]`);
  const observer = observers.find((entry) => row && entry.elements.includes(row));
  act(() => {
    observer?.cb(
      [
        {
          isIntersecting: ratio >= 0.5,
          intersectionRatio: ratio,
          target: row,
        } as unknown as IntersectionObserverEntry,
      ],
      {} as IntersectionObserver
    );
  });
};

const makeBlock = (overrides: Partial<TurnActivityBlock> = {}): TurnActivityBlock => {
  const normalized = normalizeTurnActivityBlock({
    id: 'subagent:sa_1',
    seq: 1,
    kind: 'subagent',
    status: 'running',
    title_text: '研究员',
    ...overrides,
  });
  if (!normalized) throw new Error('block normalization failed');
  return normalized;
};

const renderRow = (block: TurnActivityBlock) =>
  render(
    <>
      <TurnActivityRow block={block} />
      <SubagentLiveAnnouncer />
    </>
  );

const makeStep = (index: number, overrides: Record<string, unknown> = {}) => ({
  id: `substep:sa_1:${index}`,
  seq: index + 1,
  kind: 'tool_call',
  status: 'done',
  started_at_ms: 1000,
  ended_at_ms: 2200,
  raw_name: 'Read',
  label: { kind: 'read' },
  ...overrides,
});

const makeSubagentWithSteps = (
  steps: Array<Record<string, unknown>>,
  meta: Record<string, unknown> = {},
  overrides: Partial<TurnActivityBlock> = {}
) =>
  makeBlock({
    status: 'running',
    subagent: { status: 'running', ...meta },
    children: steps as unknown as TurnActivityBlock[],
    ...overrides,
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

describe('activity subagent row structure', () => {
  it('renders robot icon, verbatim name, two-line meta and data attributes', () => {
    renderRow(
      makeBlock({
        status: 'running',
        title_text: '<研究员>',
        description: '调研登录页超时修复',
        subagent: { status: 'running', turns: 3, tokens_in: 1200, tokens_out: 400 },
        children: [{ id: 'child-1', seq: 2, kind: 'tool_call', status: 'running', raw_name: 'Read' }],
      })
    );
    const row = screen.getByTestId('turn-activity-row');
    expect(row.getAttribute('data-subagent-status')).toBe('running');
    expect(row.getAttribute('data-subagent-id')).toBe('sa_1');
    const icon = screen.getByTestId('turn-activity-row-icon');
    expect(icon.getAttribute('data-kind')).toBe('subagent');
    expect(icon.querySelector('svg')).not.toBeNull();
    expect(screen.getByTestId('turn-activity-row-title').textContent).toBe('<研究员>');
    const meta = screen.getByTestId('subagent-meta-row');
    expect(meta.textContent).toContain('3 轮');
    expect(meta.textContent).toContain('1.2k / 400 tok');
    expect(meta.textContent).toContain('调研登录页超时修复');
    expect(screen.getByTestId('subagent-meta-turns').getAttribute('dir')).toBe('ltr');
    expect(screen.getByTestId('subagent-meta-tokens').getAttribute('dir')).toBe('ltr');
    const toggle = screen.getByTestId('turn-activity-row-toggle');
    expect(toggle.getAttribute('aria-label')).toContain('研究员');
    expect(toggle.getAttribute('aria-label')).toContain('子代理');
    expect(toggle.getAttribute('aria-label')).toContain('运行中');
    expect(toggle.getAttribute('aria-label')).toContain('1,200');
  });

  it('renders status pills with tones for all five statuses and keeps completed visible', () => {
    const cases: Array<[string, string, string]> = [
      ['running', '运行中', 'info'],
      ['completed', '已完成', 'success'],
      ['failed', '失败', 'danger'],
      ['interrupted', '已中断', 'neutral'],
      ['closed', '已关闭', 'neutral'],
    ];
    for (const [status, label, tone] of cases) {
      resetSubagentUnseenForTest();
      const { unmount } = renderRow(
        makeBlock({
          status:
            status === 'completed'
              ? 'done'
              : status === 'failed'
                ? 'failed'
                : status === 'running'
                  ? 'running'
                  : 'stopped',
          subagent: { status: status as 'running' | 'completed' | 'failed' | 'interrupted' | 'closed' },
        })
      );
      const pill = screen.getByTestId('subagent-status-pill');
      expect(pill.textContent, status).toContain(label);
      expect(pill.getAttribute('data-tone'), status).toBe(tone);
      expect(pill.getAttribute('title'), status).toBe(label);
      expect(pill.getAttribute('aria-label'), status).toBe(label);
      const glyph = pill.querySelector('[aria-hidden="true"]');
      expect(glyph, status).not.toBeNull();
      unmount();
    }
  });

  it('shows running elapsed only from 5s and always shows terminal elapsed', () => {
    const { rerender } = renderRow(makeBlock({ subagent: { status: 'running', elapsed_ms: 4000 } }));
    expect(screen.queryByTestId('turn-activity-row-duration')).not.toBeInTheDocument();

    rerender(
      <>
        <TurnActivityRow block={makeBlock({ subagent: { status: 'running', elapsed_ms: 6000 } })} />
        <SubagentLiveAnnouncer />
      </>
    );
    expect(screen.getByTestId('turn-activity-row-duration').textContent).toBe('6s');

    rerender(
      <>
        <TurnActivityRow block={makeBlock({ status: 'done', subagent: { status: 'completed', elapsed_ms: 12300 } })} />
        <SubagentLiveAnnouncer />
      </>
    );
    expect(screen.getByTestId('turn-activity-row-duration').textContent).toBe('12s');
  });
});

describe('activity subagent expand and excerpts', () => {
  it('is not expandable when it has neither children nor excerpts', () => {
    renderRow(makeBlock({ subagent: { status: 'running' } }));
    expect(screen.queryByTestId('turn-activity-row-toggle')).not.toBeInTheDocument();
    expect(screen.queryByTestId('turn-activity-row-arrow')).not.toBeInTheDocument();
    const header = screen.getByTestId('turn-activity-row-icon').parentElement;
    expect(header?.getAttribute('role')).toBeNull();
    expect(header?.getAttribute('tabindex')).toBeNull();
  });

  it('expands/collapses on click and keyboard, and does not render excerpts while running', () => {
    const { rerender } = renderRow(
      makeBlock({
        status: 'running',
        subagent: { status: 'running', result_excerpt: 'running excerpt should stay hidden' },
      })
    );
    expect(screen.queryByTestId('turn-activity-row-toggle')).not.toBeInTheDocument();

    rerender(
      <>
        <TurnActivityRow
          block={makeBlock({
            status: 'done',
            subagent: { status: 'completed', result_excerpt: '完成结果' },
          })}
        />
        <SubagentLiveAnnouncer />
      </>
    );
    const toggle = screen.getByTestId('turn-activity-row-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const body = document.getElementById(toggle.getAttribute('aria-controls') ?? '');
    expect(body).not.toBeNull();
    expect(screen.getByTestId('subagent-excerpt').textContent).toContain('完成结果');
    fireEvent.keyDown(toggle, { key: 'Enter' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.keyDown(toggle, { key: ' ' });
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('folds long excerpts, expands them and copies the full text', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const longText = Array.from({ length: 9 }, (_, index) => `第${index}行内容`).join('\n');
    renderRow(
      makeBlock({
        status: 'done',
        subagent: { status: 'completed', result_excerpt: longText },
      })
    );
    fireEvent.click(screen.getByTestId('turn-activity-row-toggle'));
    const more = screen.getByTestId('subagent-excerpt-more');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(more.textContent).toBe('展开全部');
    fireEvent.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(more.textContent).toBe('收起');

    const copy = screen.getByTestId('subagent-excerpt-copy');
    expect(copy.getAttribute('aria-label')).toBe('复制结果');
    fireEvent.click(copy);
    await act(async () => {
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith(longText);
    expect(copy.getAttribute('aria-label')).toBe('已复制');
    await act(async () => {
      vi.advanceTimersByTime(1600);
    });
    expect(copy.getAttribute('aria-label')).toBe('复制结果');
  });

  it('renders error excerpt before result excerpt and skips blank excerpts', () => {
    renderRow(
      makeBlock({
        status: 'failed',
        subagent: { status: 'failed', error_excerpt: '出错了', result_excerpt: '部分结果' },
      })
    );
    fireEvent.click(screen.getByTestId('turn-activity-row-toggle'));
    const excerpts = screen.getAllByTestId('subagent-excerpt');
    expect(excerpts.map((el) => el.getAttribute('data-kind'))).toEqual(['error', 'result']);
    expect(excerpts[0].getAttribute('role')).toBe('region');
    expect(excerpts[0].getAttribute('aria-label')).toBe('研究员 · 错误');
    expect(screen.getAllByTestId('subagent-excerpt-copy')[0].getAttribute('aria-label')).toBe('复制错误');
  });

  it('never renders args JSON, Input/Output or fetches raw messages for subagents', async () => {
    const block = makeBlock({
      id: 'subagent:sa_1',
      status: 'done',
      detail_ref: { call_id: 'spawn-call', message_id: 'msg-spawn' },
      subagent: { status: 'completed', result_excerpt: '仅摘要' },
    });
    const messages = [
      {
        id: 'msg-spawn',
        type: 'tool_call',
        content: {
          call_id: 'spawn-call',
          name: 'Spawn',
          input: { name: 'researcher', description: 'secret-prompt-args' },
          output: 'secret-output',
        },
      },
    ];
    const { container } = render(
      <>
        <TurnActivityRow block={block} messages={messages} conversationId='conv-1' />
        <SubagentLiveAnnouncer />
      </>
    );
    fireEvent.click(screen.getByTestId('turn-activity-row-toggle'));
    expect(getConversationMessageInvoke).not.toHaveBeenCalled();
    const text = container.textContent ?? '';
    expect(text).not.toContain('secret-prompt-args');
    expect(text).not.toContain('secret-output');
    expect(text).not.toContain('Input');
    expect(text).not.toContain('Output');
    expect(container.querySelector('[data-testid="turn-activity-tool-detail"]')).toBeNull();
    expect(container.querySelector('[data-testid="turn-activity-kv"]')).toBeNull();
    expect(container.querySelector('[data-testid="turn-activity-row-detail"]')).toBeNull();

    const detail = render(
      <TurnActivityRowDetail id='detail-subagent' block={block} messages={messages} conversationId='conv-1' />
    );
    await waitFor(() => expect(detail.container).toBeEmptyDOMElement());
    expect(getConversationMessageInvoke).not.toHaveBeenCalled();
  });
});

describe('activity subagent terminal notifications', () => {
  it('highlights completed/failed for 1.6s and not interrupted/closed', () => {
    vi.useFakeTimers();
    const first = renderRow(makeBlock({ subagent: { status: 'running' } }));
    first.rerender(
      <>
        <TurnActivityRow block={makeBlock({ status: 'done', subagent: { status: 'completed' } })} />
        <SubagentLiveAnnouncer />
      </>
    );
    const row = screen.getByTestId('turn-activity-row');
    expect(row.getAttribute('data-just-finished')).toBe('true');
    expect(row.getAttribute('data-subagent-status')).toBe('completed');
    act(() => {
      vi.advanceTimersByTime(1600);
    });
    expect(row.getAttribute('data-just-finished')).toBeNull();
    first.unmount();

    for (const status of ['failed', 'interrupted', 'closed'] as const) {
      resetSubagentUnseenForTest();
      const failed = renderRow(makeBlock({ subagent: { status: 'running' } }));
      failed.rerender(
        <>
          <TurnActivityRow
            block={makeBlock({
              status: status === 'failed' ? 'failed' : 'stopped',
              subagent: { status },
            })}
          />
          <SubagentLiveAnnouncer />
        </>
      );
      const nextRow = screen.getByTestId('turn-activity-row');
      if (status === 'failed') expect(nextRow.getAttribute('data-just-finished')).toBe('true');
      else expect(nextRow.getAttribute('data-just-finished')).toBeNull();
      failed.unmount();
    }
  });

  it('shows an unseen badge when the row is not visible and clears it on visible/expand', () => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    const firstView = renderRow(makeBlock({ subagent: { status: 'running' } }));
    firstView.rerender(
      <>
        <TurnActivityRow
          block={makeBlock({ status: 'done', subagent: { status: 'completed', result_excerpt: 'ok' } })}
        />
        <SubagentLiveAnnouncer />
      </>
    );
    const badge = screen.getByTestId('subagent-unseen-badge');
    expect(badge.textContent).toBe('新完成');
    expect(badge.getAttribute('data-tone')).toBe('done');
    expect(badge.getAttribute('data-subagent-id')).toBe('sa_1');
    expect(badge.getAttribute('aria-label')).toBe('已结束，尚未查看');
    expect(badge.getAttribute('tabindex')).toBeNull();
    expect(screen.getByTestId('turn-activity-row').getAttribute('data-unseen')).toBe('done');

    fireVisibility('sa_1', 1);
    expect(screen.queryByTestId('subagent-unseen-badge')).not.toBeInTheDocument();
    firstView.unmount();

    // Second round: clear by expanding the row.
    resetSubagentUnseenForTest();
    const second = renderRow(makeBlock({ subagent: { status: 'running' } }));
    second.rerender(
      <>
        <TurnActivityRow
          block={makeBlock({ status: 'done', subagent: { status: 'completed', result_excerpt: 'ok' } })}
        />
        <SubagentLiveAnnouncer />
      </>
    );
    expect(screen.getByTestId('subagent-unseen-badge')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('turn-activity-row-toggle'));
    expect(screen.queryByTestId('subagent-unseen-badge')).not.toBeInTheDocument();
  });

  it('does not show an unseen badge when the row is visible and focused', () => {
    const { rerender } = renderRow(makeBlock({ subagent: { status: 'running' } }));
    fireVisibility('sa_1', 1);
    rerender(
      <>
        <TurnActivityRow block={makeBlock({ status: 'done', subagent: { status: 'completed' } })} />
        <SubagentLiveAnnouncer />
      </>
    );
    expect(screen.queryByTestId('subagent-unseen-badge')).not.toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-row').getAttribute('data-just-finished')).toBe('true');
  });

  it('shows a failed unseen badge but none for interrupted/closed', () => {
    const { rerender, unmount } = renderRow(makeBlock({ subagent: { status: 'running' } }));
    rerender(
      <>
        <TurnActivityRow block={makeBlock({ status: 'failed', subagent: { status: 'failed' } })} />
        <SubagentLiveAnnouncer />
      </>
    );
    const badge = screen.getByTestId('subagent-unseen-badge');
    expect(badge.textContent).toBe('新失败');
    expect(badge.getAttribute('data-tone')).toBe('failed');
    unmount();
    for (const status of ['interrupted', 'closed'] as const) {
      resetSubagentUnseenForTest();
      const view = renderRow(makeBlock({ subagent: { status: 'running' } }));
      view.rerender(
        <>
          <TurnActivityRow block={makeBlock({ status: 'stopped', subagent: { status } })} />
          <SubagentLiveAnnouncer />
        </>
      );
      expect(screen.queryByTestId('subagent-unseen-badge')).not.toBeInTheDocument();
      view.unmount();
    }
  });

  it('does not notify or highlight for rows mounted already terminal', () => {
    renderRow(makeBlock({ status: 'done', subagent: { status: 'completed' } }));
    expect(screen.getByTestId('turn-activity-row').getAttribute('data-just-finished')).toBeNull();
    expect(screen.queryByTestId('subagent-unseen-badge')).not.toBeInTheDocument();
    expect(screen.getByTestId('subagent-live-region').textContent).toBe('');
  });

  it('announces terminal transitions once via the polite live region', () => {
    vi.useFakeTimers();
    const { rerender } = renderRow(makeBlock({ subagent: { status: 'running' } }));
    const live = screen.getByTestId('subagent-live-region');
    expect(live.getAttribute('role')).toBe('status');
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(live.getAttribute('aria-atomic')).toBe('true');
    rerender(
      <>
        <TurnActivityRow block={makeBlock({ status: 'done', subagent: { status: 'completed' } })} />
        <SubagentLiveAnnouncer />
      </>
    );
    expect(live.textContent).toBe('子代理 研究员 已完成');
    // Same-state rerender does not announce again.
    rerender(
      <>
        <TurnActivityRow block={makeBlock({ status: 'done', subagent: { status: 'completed' } })} />
        <SubagentLiveAnnouncer />
      </>
    );
    expect(live.textContent).toBe('子代理 研究员 已完成');
  });

  it('tracks multiple subagents independently', () => {
    const blockA = makeBlock({ id: 'subagent:sa_a', seq: 1, title_text: 'A', subagent: { status: 'running' } });
    const blockB = makeBlock({ id: 'subagent:sa_b', seq: 2, title_text: 'B', subagent: { status: 'running' } });
    const { rerender } = render(
      <>
        <TurnActivityRow block={blockA} />
        <TurnActivityRow block={blockB} />
        <SubagentLiveAnnouncer />
      </>
    );
    setSubagentRowVisible('sa_a', true);
    rerender(
      <>
        <TurnActivityRow block={{ ...blockA, status: 'done', subagent: { status: 'completed' } }} />
        <TurnActivityRow block={{ ...blockB, status: 'failed', subagent: { status: 'failed' } }} />
        <SubagentLiveAnnouncer />
      </>
    );
    const rows = screen.getAllByTestId('turn-activity-row');
    expect(rows[0].getAttribute('data-just-finished')).toBe('true');
    expect(rows[1].getAttribute('data-just-finished')).toBe('true');
    const badge = screen.getByTestId('subagent-unseen-badge');
    expect(badge.getAttribute('data-subagent-id')).toBe('sa_b');
    expect(badge.getAttribute('data-tone')).toBe('failed');
  });
});

describe('activity subagent legacy fallbacks', () => {
  it('keeps old roster subagent blocks unchanged (no meta row, pill, excerpt or badge)', () => {
    const block = makeBlock({
      id: 'subagent:old',
      status: 'done',
      title_text: '旧子代理',
      description: '旧描述',
      children: [],
    });
    renderRow(block);
    expect(screen.getByTestId('turn-activity-row-title').textContent).toBe('旧子代理');
    expect(screen.queryByTestId('subagent-meta-row')).not.toBeInTheDocument();
    expect(screen.queryByTestId('subagent-status-pill')).not.toBeInTheDocument();
    expect(screen.queryByTestId('subagent-unseen-badge')).not.toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-row').getAttribute('data-subagent-status')).toBeNull();
  });

  it('keeps background_task rows on the Time icon and old appearance', () => {
    renderRow(
      makeBlock({
        id: 'bg-1',
        kind: 'tool_group',
        status: 'running',
        title_text: undefined,
        subagent: undefined,
        progress: { kind: 'background_task', task_kind: 'subagent', task_id: 'sa_bg' },
      })
    );
    expect(screen.getByTestId('turn-activity-row-title').textContent).toBe('后台任务');
    expect(screen.getByTestId('turn-activity-row-icon').getAttribute('data-kind')).toBeNull();
    expect(screen.queryByTestId('subagent-meta-row')).not.toBeInTheDocument();
    expect(screen.queryByTestId('subagent-status-pill')).not.toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-row').getAttribute('data-subagent-status')).toBeNull();
  });
});

describe('activity subagent step rows (P5-1077c)', () => {
  it('renders children as non-interactive step rows with localized names, status glyphs and durations', () => {
    const block = makeSubagentWithSteps(
      [
        makeStep(0, { status: 'running', started_at_ms: 1000, ended_at_ms: undefined }),
        makeStep(1, { label: { kind: 'run' }, raw_name: 'ExecCommand', started_at_ms: 1000, ended_at_ms: 2200 }),
        makeStep(2, {
          label: undefined,
          raw_name: 'CustomTool',
          status: 'error',
          started_at_ms: 1000,
          ended_at_ms: 1200,
        }),
      ],
      { status: 'running' }
    );
    renderRow(block);
    fireEvent.click(screen.getByTestId('turn-activity-row-toggle'));

    const list = screen.getByTestId('subagent-steps-list');
    expect(list.getAttribute('role')).toBe('list');
    expect(list.getAttribute('aria-label')).toBe('研究员 的步骤');
    const rows = within(list).getAllByTestId('turn-activity-row');
    expect(rows).toHaveLength(3);
    rows.forEach((row) => {
      expect(row.getAttribute('data-subagent-step')).toBe('true');
      expect(row.getAttribute('role')).toBe('listitem');
      expect(row.getAttribute('tabindex')).toBeNull();
      expect(row.getAttribute('aria-expanded')).toBeNull();
      expect(within(row).queryByTestId('turn-activity-row-toggle')).not.toBeInTheDocument();
      expect(within(row).queryByTestId('turn-activity-row-arrow')).not.toBeInTheDocument();
    });

    expect(within(rows[0]).getByTestId('turn-activity-row-title').textContent).toBe('读取');
    expect(within(rows[0]).getByTestId('subagent-step-pulse')).toBeInTheDocument();
    expect(within(rows[0]).getByTestId('subagent-step-status').textContent).toBe('运行中');
    expect(within(rows[0]).getByTestId('turn-activity-row-icon').getAttribute('data-tone')).toBe('info');

    expect(within(rows[1]).getByTestId('turn-activity-row-title').textContent).toBe('执行命令');
    expect(within(rows[1]).getByTestId('subagent-step-status').textContent).toBe('完成');
    expect(within(rows[1]).getByTestId('turn-activity-row-duration').textContent).toBe('1s');
    expect(rows[1].getAttribute('aria-label')).toBe('执行命令 · 完成');

    expect(within(rows[2]).getByTestId('turn-activity-row-title').textContent).toBe('CustomTool');
    expect(within(rows[2]).getByTestId('turn-activity-row-title').getAttribute('data-verbatim')).toBe('true');
    expect(within(rows[2]).getByTestId('subagent-step-failed').textContent).toBe('失败');
    expect(within(rows[2]).queryByTestId('subagent-step-status')).not.toBeInTheDocument();
    expect(rows[2].getAttribute('data-step-status')).toBe('failed');
  });

  it('strips argument-like fields from step rows and never renders Input/Output/args or fetches details', () => {
    const block = makeSubagentWithSteps([
      makeStep(0, {
        label: { kind: 'run', detail: 'rm -rf secret-cmd', detail_source: 'description' },
        description: 'secret-description',
        detail_ref: { call_id: 'secret-call', message_id: 'secret-msg' },
        progress: { kind: 'background_task', task_id: 'secret-task' },
        output: 'secret-output',
      }),
    ]);
    const messages = [
      {
        id: 'secret-msg',
        type: 'tool_call',
        content: {
          call_id: 'secret-call',
          name: 'ExecCommand',
          input: { command: 'secret-cmd' },
          output: 'secret-output',
        },
      },
    ];
    const { container } = render(
      <>
        <TurnActivityRow block={block} messages={messages} conversationId='conv-1' />
        <SubagentLiveAnnouncer />
      </>
    );
    fireEvent.click(screen.getByTestId('turn-activity-row-toggle'));
    const stepRow = within(screen.getByTestId('subagent-steps-list')).getByTestId('turn-activity-row');
    expect(within(stepRow).getByTestId('turn-activity-row-title').textContent).toBe('执行命令');
    const text = container.textContent ?? '';
    expect(text).not.toContain('secret');
    expect(text).not.toContain('Input');
    expect(text).not.toContain('Output');
    expect(container.querySelector('pre')).toBeNull();
    expect(container.querySelector('[data-testid="turn-activity-tool-detail"]')).toBeNull();
    expect(container.querySelector('[data-testid="turn-activity-kv"]')).toBeNull();
    expect(getConversationMessageInvoke).not.toHaveBeenCalled();

    // Clicking a step row does nothing and cannot expand details.
    fireEvent.click(stepRow);
    expect(within(stepRow).queryByTestId('turn-activity-row-detail')).not.toBeInTheDocument();
  });

  it('folds steps beyond 30 with a button outside the list and keeps focus', () => {
    const steps = Array.from({ length: 31 }, (_, index) => makeStep(index));
    renderRow(makeSubagentWithSteps(steps));
    fireEvent.click(screen.getByTestId('turn-activity-row-toggle'));
    const list = screen.getByTestId('subagent-steps-list');
    expect(within(list).getAllByTestId('turn-activity-row')).toHaveLength(30);
    const more = screen.getByTestId('subagent-steps-more');
    expect(within(list).queryByTestId('subagent-steps-more')).not.toBeInTheDocument();
    expect(more.textContent).toBe('显示其余 1 步');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(more.getAttribute('aria-controls')).toBe(list.id);

    more.focus();
    fireEvent.click(more);
    expect(within(list).getAllByTestId('turn-activity-row')).toHaveLength(31);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(more.textContent).toBe('收起步骤');
    expect(document.activeElement).toBe(more);

    fireEvent.click(more);
    expect(within(list).getAllByTestId('turn-activity-row')).toHaveLength(30);
    expect(more.getAttribute('aria-expanded')).toBe('false');
  });

  it('shows the steps_total omitted note only when steps_total exceeds children', () => {
    const threeSteps = [makeStep(0), makeStep(1), makeStep(2)];
    const { rerender } = renderRow(makeSubagentWithSteps(threeSteps, { steps_total: 10 }));
    fireEvent.click(screen.getByTestId('turn-activity-row-toggle'));
    const note = screen.getByTestId('subagent-steps-omitted');
    expect(note.getAttribute('role')).toBe('note');
    expect(note.textContent).toContain('另有 7 步未包含');

    rerender(
      <>
        <TurnActivityRow block={makeSubagentWithSteps(threeSteps, { steps_total: 3 })} />
        <SubagentLiveAnnouncer />
      </>
    );
    expect(screen.queryByTestId('subagent-steps-omitted')).not.toBeInTheDocument();

    rerender(
      <>
        <TurnActivityRow block={makeSubagentWithSteps(threeSteps)} />
        <SubagentLiveAnnouncer />
      </>
    );
    expect(screen.queryByTestId('subagent-steps-omitted')).not.toBeInTheDocument();
  });

  it('does not render an empty step list or note when there are no children', () => {
    const block = makeBlock({
      status: 'done',
      subagent: { status: 'completed', steps_total: 5, result_excerpt: '结果摘要' },
    });
    renderRow(block);
    fireEvent.click(screen.getByTestId('turn-activity-row-toggle'));
    expect(screen.queryByTestId('subagent-steps')).not.toBeInTheDocument();
    expect(screen.queryByTestId('subagent-steps-list')).not.toBeInTheDocument();
    expect(screen.queryByTestId('subagent-steps-omitted')).not.toBeInTheDocument();
  });

  it('grows steps while running without stealing focus', () => {
    const first = renderRow(makeSubagentWithSteps([makeStep(0)], { status: 'running' }));
    const parentToggle = screen.getByTestId('turn-activity-row-toggle');
    parentToggle.focus();
    fireEvent.click(parentToggle);
    const list = screen.getByTestId('subagent-steps-list');
    expect(within(list).getAllByTestId('turn-activity-row')).toHaveLength(1);
    first.rerender(
      <>
        <TurnActivityRow block={makeSubagentWithSteps([makeStep(0), makeStep(1)], { status: 'running' })} />
        <SubagentLiveAnnouncer />
      </>
    );
    expect(within(screen.getByTestId('subagent-steps-list')).getAllByTestId('turn-activity-row')).toHaveLength(2);
    expect(document.activeElement).toBe(parentToggle);
  });

  it('renders the type chip after the row title inside rowTitleLine for typed V2 rows', () => {
    const block = makeBlock({
      status: 'done',
      subagent: { status: 'completed', agent_type: 'explore', turns: 2, tokens_in: 1200, tokens_out: 400 },
    });
    renderRow(block);
    const line = screen.getByTestId('turn-activity-row-title-line');
    const title = screen.getByTestId('turn-activity-row-title');
    const chip = screen.getByTestId('turn-activity-row-type-chip');
    expect(chip).toHaveAttribute('data-subagent-type', 'explore');
    expect(chip).toHaveAttribute('data-verbatim', 'false');
    expect(chip).toHaveAttribute('title', 'explore');
    expect(chip).toHaveTextContent('探索');
    expect(chip.tagName).toBe('SPAN');
    expect(chip).not.toHaveAttribute('tabindex');
    expect(line).toContainElement(chip);
    expect(title.parentElement).toBe(line);
    expect(line.children[0]).toBe(title);
    expect(line.children[1]).toBe(chip);
    expect(title.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const meta = screen.getByTestId('subagent-meta-row');
    expect(meta).toHaveTextContent('2 轮');
    expect(within(meta).getByTestId('subagent-meta-tokens')).toBeInTheDocument();
  });

  it.each([
    ['verifier', '验证'],
    ['fork', 'Fork'],
  ] as const)('renders the localized %s chip on a V2 row', (agentType, label) => {
    const block = makeBlock({ status: 'done', subagent: { status: 'completed', agent_type: agentType } });
    renderRow(block);
    const chip = screen.getByTestId('turn-activity-row-type-chip');
    expect(chip).toHaveAttribute('data-subagent-type', agentType);
    expect(chip).toHaveAttribute('data-verbatim', 'false');
    expect(chip).toHaveTextContent(label);
  });

  it('renders custom types verbatim with title on a V2 row', () => {
    const block = makeBlock({
      status: 'done',
      subagent: { status: 'completed', agent_type: 'my-custom-agent' },
    });
    renderRow(block);
    const chip = screen.getByTestId('turn-activity-row-type-chip');
    expect(chip).toHaveAttribute('data-verbatim', 'true');
    expect(chip).toHaveTextContent('my-custom-agent');
    expect(chip).toHaveAttribute('title', 'my-custom-agent');
  });

  it.each([undefined, 'general'])('keeps the V2 DOM unchanged without a chip for agent_type %s', (agentType) => {
    const subagent: Record<string, unknown> = { status: 'completed', turns: 2 };
    if (agentType !== undefined) subagent.agent_type = agentType;
    const block = makeBlock({ status: 'done', subagent: subagent as never });
    renderRow(block);
    expect(screen.queryByTestId('turn-activity-row-type-chip')).toBeNull();
    expect(screen.queryByTestId('turn-activity-row-title-line')).toBeNull();
    const title = screen.getByTestId('turn-activity-row-title');
    expect(title.parentElement).toBe(screen.getByTestId('subagent-meta-row').parentElement);
  });

  it('includes the type label in the V2 row aria-label after the name', () => {
    const block = makeBlock({
      status: 'done',
      subagent: { status: 'completed', agent_type: 'fork', result_excerpt: 'done' },
    });
    renderRow(block);
    const toggle = screen.getByTestId('turn-activity-row-toggle');
    expect(toggle.getAttribute('aria-label')).toContain('研究员 · Fork · 子代理 · 已完成');
  });

  it('does not render a type chip on non-V2 classic rows', () => {
    const block = makeBlock({
      id: 'tool:1',
      kind: 'tool_call',
      status: 'done',
      raw_name: 'Bash',
      title_text: 'Bash',
      subagent: { status: 'completed', agent_type: 'explore' },
    });
    renderRow(block);
    expect(screen.queryByTestId('turn-activity-row-type-chip')).toBeNull();
    expect(screen.queryByTestId('turn-activity-row-title-line')).toBeNull();
  });
});
