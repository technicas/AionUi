import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { Message } from '@arco-design/web-react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      switch (key) {
        case 'team.autonomy.unitHour':
          return '小时';
        case 'team.autonomy.unitMinute':
          return '分';
        case 'team.autonomy.running':
          return `自动续跑中 · 第 ${params?.current}/${params?.max} 轮`;
        case 'team.autonomy.runningIdle':
          return '自动续跑中';
        case 'team.autonomy.remainingTime':
          return `剩余 ${params?.time}`;
        case 'team.autonomy.stopShort':
          return '停止';
        case 'team.autonomy.resumeShort':
          return '继续';
        case 'team.autonomy.timeUsed':
          return `已用 ${params?.time}`;
        case 'team.autonomy.nearLimitHint':
          return '即将达到预算上限，自动续跑很快会停止。';
        case 'team.autonomy.noProgress':
          return `无进展 ${params?.count}/${params?.max}`;
        case 'team.autonomy.paused':
          return '自动续跑已暂停';
        case 'team.autonomy.pausedReasonUserStop':
          return '已手动停止';
        case 'team.autonomy.pausedReasonUserCancel':
          return '已取消当前任务';
        case 'team.autonomy.pausedHint':
          return '再次点击「开启自动续跑」可恢复；发送普通消息不会自动恢复';
        case 'team.autonomy.resume':
          return '继续自动续跑';
        case 'team.autonomy.offLabel':
          return '自动续跑已关闭';
        case 'team.autonomy.enable':
          return '开启自动续跑';
        case 'team.autonomy.enableTooltip':
          return '开启后按预算自动续跑，直到停止或预算用完';
        case 'team.autonomy.enableFailed':
          return '开启自动续跑失败，请重试';
        case 'team.autonomy.optInNotice':
          return '自动续跑已改为手动开启';
        case 'team.autonomy.optInNoticeDismiss':
          return '知道了';
        case 'team.autonomy.stop':
          return '停止自动续跑';
        case 'team.autonomy.stopTooltip':
          return '停止自动续跑；正在进行的回合会被取消';
        case 'team.autonomy.stoppedGeneric':
          return '自动续跑已停止';
        case 'team.autonomy.stoppedMaxTurns':
          return `自动续跑已停止：已达到最大续跑轮数（${params?.max} 轮）`;
        case 'team.autonomy.stoppedMaxDuration':
          return `自动续跑已停止：已达到最长续跑时长（${params?.duration}）`;
        case 'team.autonomy.stoppedNoProgress':
          return `自动续跑已停止：连续 ${params?.max} 轮没有进展`;
        case 'team.autonomy.stoppedError':
          return '自动续跑已停止：上一轮执行出错';
        case 'team.autonomy.stoppedCompleted':
          return '自动续跑已结束：任务已全部完成';
        case 'team.autonomy.dismiss':
          return '关闭此提示（下次自动续跑停止时会再次出现）';
        case 'team.autonomy.dismissToast':
          return '已关闭此提示；下次自动续跑停止时会再次提示';
        case 'team.autonomy.dismissGeneric':
          return '关闭提示';
        case 'team.autonomy.budgetTurnsProgress':
          return `已续跑 ${params?.count} / 最多 ${params?.max} 轮；到达上限会自动停止`;
        case 'team.autonomy.budgetTurnsMax':
          return `最大续跑轮数：${params?.max} 轮（到达上限自动停止）`;
        case 'team.autonomy.budgetTimeRemaining':
          return `剩余 ${params?.time}（最长续跑 ${params?.duration}，到点自动停止）`;
        case 'team.autonomy.budgetTimeMax':
          return `最长续跑时长：${params?.duration}（到点自动停止）`;
        case 'team.autonomy.budgetNoProgressProgress':
          return `连续无进展 ${params?.count} / ${params?.max} 次（连续 ${params?.max} 次无进展会自动停止）`;
        case 'team.autonomy.budgetNoProgressMax':
          return `连续无进展上限：${params?.max} 次（连续达到会自动停止）`;
        case 'team.autonomy.budgetSummary':
          return `预算：最多 ${params?.maxTurns} 轮 · 最长 ${params?.duration} · 连续无进展上限 ${params?.maxNoProgress} 次`;
        case 'team.longRunConfirm.waitingConfirm':
          return '长程模式等待确认';
        case 'team.longRunConfirm.title':
          return '开启长程模式？';
        case 'team.longRunConfirm.desc':
          return '团队会按任务板自动继续执行未完成的任务。';
        case 'team.longRunConfirm.budgetTitle':
          return '本次预算';
        case 'team.longRunConfirm.noteStop':
          return '运行期间团队页顶部标题栏会显示「自动续跑中」状态，点击可查看预算或停止。';
        case 'team.longRunConfirm.noteNoNotification':
          return '不弹桌面通知。';
        case 'team.longRunConfirm.approve':
          return '开启长程模式';
        case 'team.longRunConfirm.reject':
          return '暂不续跑';
        case 'team.longRunConfirm.approved':
          return '已开启长程模式';
        case 'team.longRunConfirm.rejected':
          return '已暂不续跑，团队不会自动继续';
        case 'team.longRunConfirm.expired':
          return '此确认已失效';
        case 'team.longRunConfirm.viewConfirm':
          return '查看';
        case 'team.longRunConfirm.confirmInConversation':
          return '请在会话中的确认卡里选择「开启长程模式」或「暂不续跑」。';
        case 'settings.teamAutoContinueMaxTurns':
          return '最大续跑轮数';
        case 'settings.teamAutoContinueMaxDuration':
          return '最长续跑时长';
        case 'settings.teamAutoContinueMaxNoProgress':
          return '连续无进展停止次数';
        case 'settings.teamAutoContinueUnitTurns':
          return '轮';
        case 'settings.teamAutoContinueUnitTimes':
          return '次';
        case 'messages.askSubmitting':
          return '提交中…';
        case 'messages.askSubmitError':
          return '提交失败，请重试';
        case 'messages.askRetry':
          return '重试';
        case 'common.close':
          return '关闭';
        default:
          return key;
      }
    },
  }),
}));

import TeamAutonomyStatus, {
  DENSITY_COMPACT_MIN,
  DENSITY_WIDE_MIN,
  densityForWidth,
  type TeamAutonomyStatusProps,
} from '@/renderer/pages/team/components/TeamAutonomyStatus';
import type { TeamAutonomyView } from '@/renderer/pages/team/hooks/teamAutonomyView';

type ConfirmCard = NonNullable<TeamAutonomyStatusProps['confirm']>['card'];

const budget = { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 };

const runningView = (overrides: Partial<Extract<TeamAutonomyView, { kind: 'running' }>> = {}): TeamAutonomyView => ({
  kind: 'running',
  current: 4,
  max: 50,
  remainingMin: 232,
  noProgress: 1,
  maxNoProgress: 3,
  budget,
  ...overrides,
});

const pausedView = (overrides: Partial<Extract<TeamAutonomyView, { kind: 'paused' }>> = {}): TeamAutonomyView => ({
  kind: 'paused',
  reason: 'user_stop',
  turnsUsed: 4,
  maxTurns: 50,
  budget,
  ...overrides,
});

const stoppedView = (overrides: Partial<Extract<TeamAutonomyView, { kind: 'stopped' }>> = {}): TeamAutonomyView => ({
  kind: 'stopped',
  reason: 'max_turns',
  budget,
  dismissKey: 'team-1:max_turns:100',
  ...overrides,
});

const offView = (overrides: Partial<Extract<TeamAutonomyView, { kind: 'off' }>> = {}): TeamAutonomyView => ({
  kind: 'off',
  teamId: 'team-1',
  budget,
  ...overrides,
});

/** P5-1600 Q9: mark the one-time opt-in notice as seen for a team. */
const markOptInSeen = (teamId = 'team-1') => localStorage.setItem(`team.autonomy.optInNoticeSeen.${teamId}`, '1');

const confirmValue = (card: ConfirmCard, overrides: Partial<NonNullable<TeamAutonomyStatusProps['confirm']>> = {}) => ({
  card,
  onDecision: vi.fn(),
  onRetry: vi.fn(),
  ...overrides,
});

const pendingCard = (overrides: Partial<NonNullable<ConfirmCard>> = {}): ConfirmCard => ({
  requestId: 'req-1',
  reason: 'long task',
  requestedAt: 123,
  budget,
  status: 'pending',
  submitting: null,
  error: false,
  ...overrides,
});

const noopStop = vi.fn(async () => undefined);
const noopResume = vi.fn(async () => undefined);
const noopEnable = vi.fn(async () => undefined);

let resizeCallback: ResizeObserverCallback | null = null;
let resizeTarget: Element | null = null;
let resolveStop: () => void = () => {};
class ResizeObserverMock {
  constructor(callback: ResizeObserverCallback) {
    resizeCallback = callback;
  }
  observe(target: Element) {
    resizeTarget = target;
  }
  unobserve() {}
  disconnect() {}
}

const emitWidth = (width: number, options: { contentWidth?: number; withBorderBox?: boolean } = {}) => {
  const contentWidth = options.contentWidth ?? width - 32;
  act(() => {
    resizeCallback?.(
      [
        {
          contentRect: { width: contentWidth },
          borderBoxSize: options.withBorderBox === false ? [] : [{ inlineSize: width, blockSize: 48 }],
          target: resizeTarget,
        } as unknown as ResizeObserverEntry,
      ],
      {} as ResizeObserver
    );
  });
};

const statusEl = () => screen.getByTestId('team-autonomy-status');

const setViewport = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
};

const anchorRect = (left: number, top: number) =>
  ({
    left,
    top,
    right: left + 160,
    bottom: top + 26,
    width: 160,
    height: 26,
    x: left,
    y: top,
    toJSON: () => ({}),
  }) as DOMRect;

const renderStatus = (
  view: TeamAutonomyView,
  options: {
    confirm?: TeamAutonomyStatusProps['confirm'];
    onStop?: TeamAutonomyStatusProps['onStop'];
    onResume?: TeamAutonomyStatusProps['onResume'];
    onEnable?: TeamAutonomyStatusProps['onEnable'];
    onViewConfirm?: TeamAutonomyStatusProps['onViewConfirm'];
    densityWidth?: number | null;
  } = {}
) => {
  const ui = (
    <TeamAutonomyStatus
      view={view}
      confirm={options.confirm}
      onStop={options.onStop ?? noopStop}
      onResume={options.onResume ?? noopResume}
      onEnable={options.onEnable ?? noopEnable}
      onViewConfirm={options.onViewConfirm}
    />
  );
  const width = options.densityWidth === undefined ? 1000 : options.densityWidth;
  const result = width === null ? render(ui) : render(<div className='chat-layout-header'>{ui}</div>);
  if (width !== null) emitWidth(width);
  return result;
};

const openPopover = async () => {
  fireEvent.click(screen.getByTestId('team-autonomy-trigger'));
  return screen.findByTestId('team-autonomy-popover');
};

describe('TeamAutonomyStatus', () => {
  beforeEach(() => {
    noopStop.mockClear();
    noopResume.mockClear();
    noopEnable.mockClear();
    localStorage.clear();
    resizeCallback = null;
    global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;
    vi.spyOn(Message, 'info').mockImplementation(() => ({}) as never);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('renders nothing for the hidden view', () => {
    const { container } = renderStatus({ kind: 'hidden' }, { densityWidth: null });
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByTestId('team-autonomy-status')).toBeNull();
  });

  it('maps density thresholds (wide >= 920, compact 760-919, icon < 760)', () => {
    expect(densityForWidth(1000)).toBe('wide');
    expect(densityForWidth(DENSITY_WIDE_MIN)).toBe('wide');
    expect(densityForWidth(DENSITY_WIDE_MIN - 1)).toBe('compact');
    expect(densityForWidth(DENSITY_COMPACT_MIN)).toBe('compact');
    expect(densityForWidth(DENSITY_COMPACT_MIN - 1)).toBe('icon');
    expect(densityForWidth(Number.NaN)).toBe('icon');
  });

  it('uses the header border-box width for ResizeObserver thresholds (920 wide / 760 compact / 759 icon)', () => {
    renderStatus(runningView(), { densityWidth: 1000 });
    expect(statusEl()).toHaveAttribute('data-density', 'wide');
    // contentRect is 32px narrower than borderBoxSize (header px-16px).
    emitWidth(920, { contentWidth: 888 });
    expect(statusEl()).toHaveAttribute('data-density', 'wide');
    emitWidth(919, { contentWidth: 887 });
    expect(statusEl()).toHaveAttribute('data-density', 'compact');
    emitWidth(760, { contentWidth: 728 });
    expect(statusEl()).toHaveAttribute('data-density', 'compact');
    emitWidth(759, { contentWidth: 727 });
    expect(statusEl()).toHaveAttribute('data-density', 'icon');
  });

  it('falls back to target.getBoundingClientRect().width when borderBoxSize is unavailable', () => {
    renderStatus(runningView(), { densityWidth: 1000 });
    const status = screen.getByTestId('team-autonomy-status');
    const header = status.closest('.chat-layout-header') as HTMLElement;
    header.getBoundingClientRect = () =>
      ({ width: 920, height: 48, top: 0, left: 0, right: 920, bottom: 48, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    emitWidth(920, { contentWidth: 888, withBorderBox: false });
    expect(status).toHaveAttribute('data-density', 'wide');
    header.getBoundingClientRect = () =>
      ({ width: 760, height: 48, top: 0, left: 0, right: 760, bottom: 48, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    emitWidth(760, { contentWidth: 728, withBorderBox: false });
    expect(status).toHaveAttribute('data-density', 'compact');
  });

  it('running pill is solid primary with a slow-spin icon and the stop button is solid danger', () => {
    const cssPath = path.resolve(
      process.cwd(),
      'packages/desktop/src/renderer/pages/team/components/TeamAutonomyStatus.module.css'
    );
    const css = fs.readFileSync(cssPath, 'utf-8');
    expect(css).toMatch(/\.pillStrong\s*\{[^}]*height:\s*30px/);
    expect(css).toMatch(/\.pillStrong\s*\{[^}]*font-size:\s*13px/);
    expect(css).toMatch(/\.pillRunning\s*\{[^}]*background:\s*rgb\(var\(--primary-6\)\)/);
    expect(css).toMatch(/\.pillRunning\s*\{[^}]*color:\s*#fff/);
    expect(css).toMatch(/\.pillRunning\s*\{[^}]*box-shadow:\s*0 0 0 3px rgba\(var\(--primary-6\), 0\.16\)/);
    expect(css).toMatch(/\.pillRunning:hover\s*\{[^}]*opacity:\s*0\.92/);
    expect(css).toMatch(
      /\.pillRunning \.pillIcon :global\(\.i-icon\)\s*\{[^}]*animation:\s*autonomy-spin 5s linear infinite/
    );
    expect(css).toMatch(/\.pillPaused\s*\{[^}]*background:\s*rgba\(var\(--warning-6\), 0\.16\)/);
    expect(css).toMatch(/\.stopBtn\s*\{[^}]*background:\s*rgb\(var\(--danger-6\)\)/);
    expect(css).toMatch(/\.resumeBtn\s*\{[^}]*background:\s*rgb\(var\(--primary-6\)\)/);
    expect(css).toMatch(/\.timeBarFill\s*\{[^}]*transition:\s*width 300ms ease/);
    expect(css).toMatch(/\.nearDot\s*\{[^}]*background:\s*rgb\(var\(--warning-6\)\)/);
  });

  it('pending: pill and read-only popover with details, hint and only the review action', async () => {
    const confirm = confirmValue(pendingCard());
    renderStatus({ kind: 'pending_confirm', requestId: 'req-1', reason: 'long task' }, { confirm });
    const status = screen.getByTestId('team-autonomy-status');
    expect(status).toHaveAttribute('data-kind', 'pending');
    expect(status).toHaveAttribute('data-density', 'wide');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('type', 'button');
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-label', '长程模式等待确认');
    expect(trigger).toHaveTextContent('长程模式等待确认');
    expect(trigger.getAttribute('title')).toContain('预算：最多 50 轮 · 最长 4小时 · 连续无进展上限 3 次');
    // Pending is status-only in the title bar at every density (BUG-198).
    expect(screen.queryByTestId('team-autonomy-approve')).toBeNull();

    const popover = await openPopover();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger.getAttribute('aria-controls')).toBe(popover.id);
    expect(popover).toHaveAttribute('role', 'dialog');
    expect(popover).toHaveAttribute('aria-modal', 'false');
    expect(screen.getByTestId('team-autonomy-popover-title')).toHaveTextContent('长程模式等待确认');
    expect(screen.getByTestId('team-autonomy-details')).toHaveTextContent('开启长程模式？');
    expect(screen.getByTestId('team-autonomy-details')).toHaveTextContent('团队会按任务板自动继续执行未完成的任务。');
    const budgetRows = screen.getByTestId('team-autonomy-details-budget');
    expect(budgetRows).toHaveTextContent('本次预算');
    expect(budgetRows).toHaveTextContent('最大续跑轮数');
    expect(budgetRows).toHaveTextContent('50 轮');
    expect(budgetRows).toHaveTextContent('最长续跑时长');
    expect(budgetRows).toHaveTextContent('4小时');
    expect(budgetRows).toHaveTextContent('连续无进展停止次数');
    expect(budgetRows).toHaveTextContent('3 次');
    expect(screen.getByTestId('team-autonomy-details')).toHaveTextContent(
      '运行期间团队页顶部标题栏会显示「自动续跑中」状态，点击可查看预算或停止。'
    );
    expect(screen.getByTestId('team-autonomy-details')).toHaveTextContent('不弹桌面通知。');
    expect(screen.getByTestId('team-autonomy-budget-turns')).toHaveAttribute(
      'title',
      '最大续跑轮数：50 轮（到达上限自动停止）'
    );
    expect(screen.getByTestId('team-autonomy-budget-time')).toHaveAttribute(
      'title',
      '最长续跑时长：4小时（到点自动停止）'
    );
    expect(screen.getByTestId('team-autonomy-budget-no-progress')).toHaveAttribute(
      'title',
      '连续无进展上限：3 次（连续达到会自动停止）'
    );
    expect(screen.getByText('请在会话中的确认卡里选择「开启长程模式」或「暂不续跑」。')).toBeInTheDocument();
    expect(screen.getByTestId('team-autonomy-popover-review')).toHaveTextContent('查看');
    expect(screen.queryByTestId('team-autonomy-popover-approve')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-popover-reject')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-error')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-retry')).toBeNull();

    expect(screen.getByTestId('team-autonomy-live')).toHaveTextContent(
      '长程模式等待确认 · 预算：最多 50 轮 · 最长 4小时 · 连续无进展上限 3 次'
    );
  });

  it('pending: review closes the popover and invokes onViewConfirm', async () => {
    const onViewConfirm = vi.fn();
    const confirm = confirmValue(pendingCard());
    renderStatus({ kind: 'pending_confirm', requestId: 'req-1' }, { confirm, onViewConfirm });
    expect(screen.queryByTestId('team-autonomy-approve')).toBeNull();
    await openPopover();
    fireEvent.click(screen.getByTestId('team-autonomy-popover-review'));
    expect(onViewConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('team-autonomy-popover')).toBeNull();
    expect(confirm.onDecision).not.toHaveBeenCalled();
  });

  it('pending submitting: popover stays read-only and neither root nor popover is aria-busy', async () => {
    const confirm = confirmValue(pendingCard({ submitting: 'approve' }));
    renderStatus({ kind: 'pending_confirm', requestId: 'req-1' }, { confirm });
    const status = screen.getByTestId('team-autonomy-status');
    expect(status).not.toHaveAttribute('aria-busy');
    expect(status).toHaveAttribute('data-kind', 'pending');
    expect(screen.queryByTestId('team-autonomy-approve')).toBeNull();
    const popover = await openPopover();
    expect(popover).not.toHaveAttribute('aria-busy');
    expect(screen.getByTestId('team-autonomy-details-budget')).toHaveTextContent('50 轮');
    expect(screen.getByTestId('team-autonomy-popover-review')).toBeInTheDocument();
    expect(screen.queryByTestId('team-autonomy-popover-approve')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-popover-reject')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-error')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-retry')).toBeNull();
  });

  it('pending error: popover shows no error or retry controls and root is not aria-busy', async () => {
    const confirm = confirmValue(pendingCard({ error: true }));
    renderStatus({ kind: 'pending_confirm', requestId: 'req-1' }, { confirm });
    expect(screen.getByTestId('team-autonomy-status')).not.toHaveAttribute('aria-busy');
    await openPopover();
    expect(screen.queryByTestId('team-autonomy-error')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-retry')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-popover-approve')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-popover-reject')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByTestId('team-autonomy-popover-review')).toBeInTheDocument();
  });

  it('approved: non-interactive status pill with a single live-region announcement', () => {
    renderStatus({ kind: 'hidden' }, { confirm: confirmValue(pendingCard({ status: 'approved' })) });
    const status = screen.getByTestId('team-autonomy-status');
    expect(status).toHaveAttribute('data-kind', 'approved');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(trigger.tagName).toBe('SPAN');
    expect(trigger).not.toHaveAttribute('role');
    expect(trigger).not.toHaveAttribute('aria-label');
    expect(trigger).not.toHaveAttribute('aria-haspopup');
    expect(trigger).toHaveTextContent('已开启长程模式');
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByTestId('team-autonomy-live')).toHaveTextContent('已开启长程模式');
    fireEvent.click(trigger);
    expect(screen.queryByTestId('team-autonomy-popover')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-stop')).toBeNull();
  });

  it('approved: icon density keeps the label readable through sr-only text', () => {
    renderStatus({ kind: 'hidden' }, { confirm: confirmValue(pendingCard({ status: 'approved' })), densityWidth: 740 });
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-density', 'icon');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(trigger).not.toHaveAttribute('role');
    expect(trigger).not.toHaveAttribute('aria-label');
    expect(trigger.textContent).toBe('已开启长程模式');
    expect(trigger.querySelector('.sr-only')?.textContent).toBe('已开启长程模式');
    expect(trigger).toHaveAccessibleName('已开启长程模式');
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('running: strong pill, labelled stop button and time block in the popover', async () => {
    renderStatus(runningView());
    const status = screen.getByTestId('team-autonomy-status');
    expect(status).toHaveAttribute('data-kind', 'running');
    expect(status).not.toHaveAttribute('data-near-limit');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(trigger).toHaveTextContent('自动续跑中');
    expect(trigger).not.toHaveTextContent('第 4/50 轮');
    expect(screen.getByTestId('team-autonomy-pill-time')).toHaveTextContent('剩余 3小时 52分');
    expect(trigger).toHaveAttribute('aria-label', '自动续跑中 · 第 4/50 轮 · 剩余 3小时 52分');
    expect(screen.queryByTestId('team-autonomy-near-dot')).toBeNull();
    const stop = screen.getByTestId('team-autonomy-stop');
    expect(stop).toHaveTextContent('停止');
    expect(stop).toHaveAttribute('aria-label', '停止自动续跑');
    expect(stop).toHaveAttribute('title', '停止自动续跑；正在进行的回合会被取消');
    expect(stop.querySelector('svg')).not.toBeNull();
    expect(screen.getByTestId('team-autonomy-live')).toHaveTextContent('预算：最多 50 轮 · 最长 4小时');
    expect(screen.getByTestId('team-autonomy-live')).not.toHaveTextContent('剩余');

    const popover = await openPopover();
    expect(popover).toHaveAttribute('data-state', 'running');
    expect(screen.queryByTestId('team-autonomy-popover-approve')).toBeNull();
    const block = screen.getByTestId('team-autonomy-time-block');
    expect(block).not.toHaveAttribute('data-near-limit');
    expect(screen.getByTestId('team-autonomy-time-remaining')).toHaveTextContent('剩余 3小时 52分');
    expect(screen.getByTestId('team-autonomy-time-remaining')).toHaveAttribute(
      'title',
      '剩余 3小时 52分（最长续跑 4小时，到点自动停止）'
    );
    expect(screen.getByTestId('team-autonomy-time-budget')).toHaveTextContent('本次预算 4小时');
    expect(screen.getByTestId('team-autonomy-time-used')).toHaveTextContent('已用 8分');
    const bar = screen.getByTestId('team-autonomy-time-bar');
    expect(bar).toHaveAttribute('role', 'progressbar');
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '3');
    expect(bar).toHaveAttribute('aria-valuetext', '已用 8分 · 本次预算 4小时');
    expect(screen.queryByTestId('team-autonomy-budget-time')).toBeNull();
    const noProgressChip = screen.getByTestId('team-autonomy-budget-no-progress');
    expect(noProgressChip).toHaveTextContent('1/3');
    expect(noProgressChip).toHaveAttribute('title', '连续无进展 1 / 3 次（连续 3 次无进展会自动停止）');
    const popStop = screen.getByTestId('team-autonomy-popover-stop');
    expect(popStop).toHaveTextContent('停止自动续跑');
    expect(popStop.className).toMatch(/stopBtn/);
    expect(screen.queryByTestId('team-autonomy-near-limit')).toBeNull();
  });

  it('running: omits pill time and time block when remainingMin is null, and zero no-progress chip', async () => {
    renderStatus(runningView({ remainingMin: null, noProgress: 0 }));
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(screen.queryByTestId('team-autonomy-pill-time')).toBeNull();
    expect(trigger).not.toHaveTextContent('剩余');
    expect(trigger).toHaveAttribute('aria-label', '自动续跑中 · 第 4/50 轮');
    expect(screen.getByTestId('team-autonomy-stop')).toBeInTheDocument();
    await openPopover();
    expect(screen.queryByTestId('team-autonomy-time-block')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-budget-time')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-budget-no-progress')).toBeNull();
  });

  it('running: falls back to runningIdle when max_turns is invalid', () => {
    renderStatus(runningView({ current: 3, max: 0, remainingMin: null, noProgress: 0 }));
    expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑中');
  });

  it('running: current=0 (wall clock started, no turn used yet) shows the running-idle pill with budget and time', async () => {
    renderStatus(runningView({ current: 0, max: 50, remainingMin: 60, noProgress: 0 }));
    const status = screen.getByTestId('team-autonomy-status');
    expect(status).toHaveAttribute('data-kind', 'running');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(trigger).toHaveTextContent('自动续跑中');
    expect(trigger).not.toHaveTextContent('第 0/50 轮');
    expect(screen.getByTestId('team-autonomy-pill-time')).toHaveTextContent('剩余 1小时');
    expect(trigger).toHaveAttribute('aria-label', '自动续跑中 · 剩余 1小时');
    expect(screen.getByTestId('team-autonomy-live')).toHaveTextContent('预算：最多 50 轮 · 最长 4小时');
    const popover = await openPopover();
    expect(popover).toHaveAttribute('data-state', 'running');
    expect(screen.getByTestId('team-autonomy-time-remaining')).toHaveTextContent('剩余 1小时');
    expect(screen.getByTestId('team-autonomy-time-budget')).toHaveTextContent('本次预算 4小时');
    expect(screen.getByTestId('team-autonomy-popover-stop')).toBeInTheDocument();
  });

  it('paused: pill, inline resume, detail and three chips in the popover', async () => {
    renderStatus(pausedView());
    expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑已暂停');
    const resume = screen.getByTestId('team-autonomy-resume');
    expect(resume).toHaveTextContent('继续');
    expect(resume).toHaveAttribute('aria-label', '继续自动续跑');
    expect(resume).toHaveAttribute('title', '继续自动续跑');
    expect(screen.getByTestId('team-autonomy-live')).toHaveTextContent(
      '自动续跑已暂停 · 已手动停止 · 再次点击「开启自动续跑」可恢复；发送普通消息不会自动恢复 · 预算：最多 50 轮 · 最长 4小时 · 连续无进展上限 3 次'
    );

    const popover = await openPopover();
    expect(popover).toHaveAttribute('data-state', 'paused');
    expect(screen.getByTestId('team-autonomy-popover-detail')).toHaveTextContent(
      '已手动停止 · 再次点击「开启自动续跑」可恢复；发送普通消息不会自动恢复'
    );
    const turns = screen.getByTestId('team-autonomy-budget-turns');
    expect(turns).toHaveTextContent('4/50');
    expect(turns).toHaveAttribute('title', '已续跑 4 / 最多 50 轮；到达上限会自动停止');
    expect(screen.getByTestId('team-autonomy-budget-time')).toHaveTextContent('4小时');
    expect(screen.getByTestId('team-autonomy-budget-no-progress')).toHaveTextContent('3');
    expect(screen.getByTestId('team-autonomy-popover-resume')).toHaveTextContent('继续自动续跑');
  });

  it('paused: user_cancel label and unknown reason omitted', async () => {
    const { rerender } = renderStatus(pausedView({ reason: 'user_cancel', turnsUsed: 2 }));
    await openPopover();
    expect(screen.getByTestId('team-autonomy-popover-detail')).toHaveTextContent(
      '已取消当前任务 · 再次点击「开启自动续跑」可恢复；发送普通消息不会自动恢复'
    );
    rerender(
      <div className='chat-layout-header'>
        <TeamAutonomyStatus
          onEnable={noopEnable}
          view={pausedView({ reason: 'other', turnsUsed: 2 })}
          onStop={noopStop}
          onResume={noopResume}
        />
      </div>
    );
    expect(screen.getByTestId('team-autonomy-popover-detail')).toHaveTextContent(
      '再次点击「开启自动续跑」可恢复；发送普通消息不会自动恢复'
    );
    expect(screen.getByTestId('team-autonomy-popover-detail')).not.toHaveTextContent('已手动停止');
  });

  it.each([
    ['goal_complete' as const, '自动续跑已结束：任务已全部完成'],
    ['max_turns' as const, '自动续跑已停止：已达到最大续跑轮数（50 轮）'],
    ['max_wall_clock' as const, '自动续跑已停止：已达到最长续跑时长（4小时）'],
    ['no_progress' as const, '自动续跑已停止：连续 3 轮没有进展'],
    ['error_terminal' as const, '自动续跑已停止：上一轮执行出错'],
    ['unknown' as const, '自动续跑已停止'],
  ])('stopped %s: pill uses stoppedGeneric, reason in title and popover', async (reason, expectedReason) => {
    renderStatus(stoppedView({ reason }));
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'stopped');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(trigger).toHaveTextContent('自动续跑已停止');
    expect(trigger.getAttribute('title')).toBe(expectedReason);
    expect(trigger).toHaveAttribute('aria-label', expectedReason);
    const dismiss = screen.getByTestId('team-autonomy-dismiss');
    expect(dismiss).toHaveAttribute('aria-label', '关闭此提示（下次自动续跑停止时会再次出现）');
    expect(dismiss).toHaveAttribute('title', '关闭此提示（下次自动续跑停止时会再次出现）');

    const popover = await openPopover();
    expect(screen.getByTestId('team-autonomy-popover-title')).toHaveTextContent(expectedReason);
    expect(screen.queryByTestId('team-autonomy-budget')).toBeNull();
    expect(popover).toHaveTextContent('关闭此提示（下次自动续跑停止时会再次出现）');
    expect(screen.getByTestId('team-autonomy-popover-dismiss')).toHaveTextContent('关闭');
  });

  it('stopped: dismiss hides for the same dismissKey, shows a toast, and a new key reappears', () => {
    const view = stoppedView({ dismissKey: 'team-1:max_turns:100' });
    const { rerender } = renderStatus(view);
    fireEvent.click(screen.getByTestId('team-autonomy-dismiss'));
    expect(screen.queryByTestId('team-autonomy-status')).toBeNull();
    expect(Message.info).toHaveBeenCalledTimes(1);
    expect(Message.info).toHaveBeenCalledWith('已关闭此提示；下次自动续跑停止时会再次提示');

    rerender(
      <div className='chat-layout-header'>
        <TeamAutonomyStatus onEnable={noopEnable} view={view} onStop={noopStop} onResume={noopResume} />
      </div>
    );
    expect(screen.queryByTestId('team-autonomy-status')).toBeNull();

    rerender(
      <div className='chat-layout-header'>
        <TeamAutonomyStatus
          onEnable={noopEnable}
          view={stoppedView({ dismissKey: 'team-1:max_turns:200' })}
          onStop={noopStop}
          onResume={noopResume}
        />
      </div>
    );
    expect(screen.getByTestId('team-autonomy-status')).toBeInTheDocument();
  });

  it('stopped: popover dismiss button also dismisses with the toast', async () => {
    renderStatus(stoppedView());
    await openPopover();
    fireEvent.click(screen.getByTestId('team-autonomy-popover-dismiss'));
    expect(screen.queryByTestId('team-autonomy-status')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-popover')).toBeNull();
    expect(Message.info).toHaveBeenCalledWith('已关闭此提示；下次自动续跑停止时会再次提示');
  });

  it('rejected/expired receipts: inline dismiss uses dismissGeneric, hides by confirm key without toast', async () => {
    const rejectedConfirm = confirmValue(pendingCard({ status: 'rejected' }));
    const { rerender } = renderStatus({ kind: 'hidden' }, { confirm: rejectedConfirm });
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'rejected');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(trigger).toHaveTextContent('已暂不续跑，团队不会自动继续');
    const dismiss = screen.getByTestId('team-autonomy-dismiss');
    expect(dismiss).toHaveAttribute('aria-label', '关闭提示');
    expect(dismiss).toHaveAttribute('title', '关闭提示');
    fireEvent.click(dismiss);
    expect(screen.queryByTestId('team-autonomy-status')).toBeNull();
    expect(Message.info).not.toHaveBeenCalled();

    rerender(
      <div className='chat-layout-header'>
        <TeamAutonomyStatus
          onEnable={noopEnable}
          view={{ kind: 'hidden' }}
          confirm={rejectedConfirm}
          onStop={noopStop}
          onResume={noopResume}
        />
      </div>
    );
    expect(screen.queryByTestId('team-autonomy-status')).toBeNull();

    rerender(
      <div className='chat-layout-header'>
        <TeamAutonomyStatus
          onEnable={noopEnable}
          view={{ kind: 'hidden' }}
          confirm={confirmValue(pendingCard({ status: 'expired' }))}
          onStop={noopStop}
          onResume={noopResume}
        />
      </div>
    );
    emitWidth(1000);
    const expired = screen.getByTestId('team-autonomy-status');
    expect(expired).toHaveAttribute('data-kind', 'expired');
    expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('此确认已失效');
    await openPopover();
    expect(screen.getByTestId('team-autonomy-popover-dismiss')).toHaveTextContent('关闭');
    fireEvent.click(screen.getByTestId('team-autonomy-popover-dismiss'));
    expect(screen.queryByTestId('team-autonomy-status')).toBeNull();
    expect(Message.info).not.toHaveBeenCalled();
  });

  it('density wide/compact/icon keeps pending status-only with no inline action', async () => {
    const { rerender } = renderStatus({ kind: 'pending_confirm', requestId: 'req-1' }, { densityWidth: 1000 });
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-density', 'wide');
    expect(screen.queryByTestId('team-autonomy-approve')).toBeNull();
    expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('长程模式等待确认');

    emitWidth(840);
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-density', 'compact');
    expect(screen.queryByTestId('team-autonomy-approve')).toBeNull();
    expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('长程模式等待确认');

    emitWidth(740);
    const status = screen.getByTestId('team-autonomy-status');
    expect(status).toHaveAttribute('data-density', 'icon');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(trigger.textContent).toBe('');
    expect(trigger).toHaveAttribute('aria-label', '长程模式等待确认');
    expect(screen.queryByTestId('team-autonomy-approve')).toBeNull();

    const popover = await openPopover();
    expect(popover).toBeInTheDocument();
    expect(screen.getByTestId('team-autonomy-popover-review')).toBeInTheDocument();
    expect(screen.queryByTestId('team-autonomy-popover-approve')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-popover-reject')).toBeNull();

    rerender(
      <div className='chat-layout-header'>
        <TeamAutonomyStatus onEnable={noopEnable} view={runningView()} onStop={noopStop} onResume={noopResume} />
      </div>
    );
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-density', 'icon');
    const stop = screen.getByTestId('team-autonomy-stop');
    expect(stop).toHaveTextContent('');
    expect(stop).toHaveAttribute('aria-label', '停止自动续跑');
  });

  it('keeps the stop button and labels across wide, compact and icon densities', async () => {
    renderStatus(runningView(), { densityWidth: 1000 });
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-density', 'wide');
    expect(screen.getByTestId('team-autonomy-pill-time')).toHaveTextContent('剩余 3小时 52分');
    expect(screen.getByTestId('team-autonomy-stop')).toHaveTextContent('停止');

    emitWidth(840);
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-density', 'compact');
    expect(screen.queryByTestId('team-autonomy-pill-time')).toBeNull();
    expect(screen.getByTestId('team-autonomy-trigger')).toHaveAttribute(
      'aria-label',
      '自动续跑中 · 第 4/50 轮 · 剩余 3小时 52分'
    );
    expect(screen.getByTestId('team-autonomy-stop')).toHaveTextContent('停止');

    emitWidth(740);
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-density', 'icon');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(trigger.textContent).toBe('');
    expect(trigger).toHaveAttribute('aria-label', '自动续跑中 · 第 4/50 轮 · 剩余 3小时 52分');
    const stop = screen.getByTestId('team-autonomy-stop');
    expect(stop).toHaveTextContent('');
    expect(stop).toHaveAttribute('aria-label', '停止自动续跑');
    await openPopover();
    expect(screen.getByTestId('team-autonomy-popover-stop')).toBeInTheDocument();
    expect(screen.getByTestId('team-autonomy-time-block')).toBeInTheDocument();
  });

  it('paused: keeps the labelled resume button at icon density', () => {
    renderStatus(pausedView(), { densityWidth: 740 });
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-density', 'icon');
    const resume = screen.getByTestId('team-autonomy-resume');
    expect(resume).toHaveTextContent('');
    expect(resume).toHaveAttribute('aria-label', '继续自动续跑');
  });

  it('mobile portal (no .chat-layout-header ancestor) always falls back to icon density', () => {
    renderStatus(runningView(), { densityWidth: null });
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-density', 'icon');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(trigger.textContent).toBe('');
    expect(trigger).toHaveAttribute('aria-label', '自动续跑中 · 第 4/50 轮 · 剩余 3小时 52分');
    expect(screen.getByTestId('team-autonomy-stop')).toHaveAttribute('aria-label', '停止自动续跑');
  });

  it('popover opens focused, closes on Escape and restores focus, and closes on outside pointerdown', async () => {
    renderStatus(runningView());
    const trigger = screen.getByTestId('team-autonomy-trigger');
    const popover = await openPopover();
    await waitFor(() => expect(popover).toHaveFocus());
    expect(screen.getByTestId('team-autonomy-popover-title').id).toBe(popover.getAttribute('aria-labelledby'));

    fireEvent.keyDown(popover, { key: 'Escape' });
    expect(screen.queryByTestId('team-autonomy-popover')).toBeNull();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();

    await openPopover();
    act(() => {
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    });
    expect(screen.queryByTestId('team-autonomy-popover')).toBeNull();

    await openPopover();
    fireEvent.click(screen.getByTestId('team-autonomy-popover-close'));
    expect(screen.queryByTestId('team-autonomy-popover')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(screen.getByTestId('team-autonomy-status')).toBeInTheDocument();
  });

  it('positions the popover at the anchor on open and recomputes on resize', () => {
    const originalWidth = window.innerWidth;
    const originalHeight = window.innerHeight;
    try {
      setViewport(1024, 768);
      renderStatus(runningView());
      const trigger = screen.getByTestId('team-autonomy-trigger');
      trigger.getBoundingClientRect = () => anchorRect(700, 10);
      fireEvent.click(trigger);
      const popover = screen.getByTestId('team-autonomy-popover');
      expect(popover.style.left).toBe('676px');
      expect(popover.style.top).toBe('42px');
      expect(popover.style.left).not.toBe('8px');
      expect(popover.style.top).not.toBe('60px');

      setViewport(1400, 768);
      trigger.getBoundingClientRect = () => anchorRect(1000, 500);
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      expect(popover.style.left).toBe('1000px');
      expect(popover.style.top).toBe('54px');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalHeight });
    }
  });

  it('clicking the trigger toggles the popover closed without dismissing', async () => {
    renderStatus(runningView());
    const trigger = screen.getByTestId('team-autonomy-trigger');
    await openPopover();
    fireEvent.click(trigger);
    expect(screen.queryByTestId('team-autonomy-popover')).toBeNull();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('stops with single-flight guard and aria-busy while in flight', async () => {
    resolveStop = () => {};
    const onStop = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveStop = resolve;
        })
    );
    renderStatus(runningView(), { onStop });
    const stop = screen.getByTestId('team-autonomy-stop');
    fireEvent.click(stop);
    fireEvent.click(stop);
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(stop).toBeDisabled();
    expect(stop).toHaveAttribute('data-loading', 'true');
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('aria-busy', 'true');
    await act(async () => {
      resolveStop();
    });
    expect(screen.getByTestId('team-autonomy-status')).not.toHaveAttribute('aria-busy');
  });

  it('resumes through the inline icon button', async () => {
    const onResume = vi.fn(async () => undefined);
    renderStatus(pausedView(), { onResume });
    await act(async () => {
      fireEvent.click(screen.getByTestId('team-autonomy-resume'));
    });
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('refreshes the visible time and aria-label every 30s without re-announcing the live region', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    renderStatus(runningView({ current: 1, remainingMin: 60, noProgress: 0 }));
    const trigger = screen.getByTestId('team-autonomy-trigger');
    fireEvent.click(trigger);
    expect(screen.getByTestId('team-autonomy-time-remaining')).toHaveTextContent('剩余 1小时');
    expect(screen.getByTestId('team-autonomy-time-used')).toHaveTextContent('已用 3小时');
    expect(screen.getByTestId('team-autonomy-pill-time')).toHaveTextContent('剩余 1小时');
    const liveText = screen.getByTestId('team-autonomy-live').textContent;
    expect(trigger.getAttribute('aria-label')).toBe('自动续跑中 · 第 1/50 轮 · 剩余 1小时');

    await act(async () => {
      vi.advanceTimersByTime(29_000);
    });
    expect(screen.getByTestId('team-autonomy-time-remaining')).toHaveTextContent('剩余 1小时');
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    expect(screen.getByTestId('team-autonomy-time-remaining')).toHaveTextContent('剩余 1小时');
    expect(trigger.getAttribute('aria-label')).toBe('自动续跑中 · 第 1/50 轮 · 剩余 1小时');
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByTestId('team-autonomy-time-remaining')).toHaveTextContent('剩余 59分');
    expect(screen.getByTestId('team-autonomy-pill-time')).toHaveTextContent('剩余 59分');
    expect(screen.getByTestId('team-autonomy-time-used')).toHaveTextContent('已用 3小时 1分');
    expect(trigger.getAttribute('aria-label')).toBe('自动续跑中 · 第 1/50 轮 · 剩余 59分');
    expect(screen.getByTestId('team-autonomy-live').textContent).toBe(liveText);
  });

  it('nearLimit: remaining time within 10min shows amber dot, hint and warning time block', async () => {
    renderStatus(runningView({ remainingMin: 5 }));
    const status = screen.getByTestId('team-autonomy-status');
    expect(status).toHaveAttribute('data-near-limit', 'true');
    const dot = screen.getByTestId('team-autonomy-near-dot');
    expect(dot).toHaveAttribute('aria-hidden', 'true');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(trigger.getAttribute('aria-label')).toContain('即将达到预算上限，自动续跑很快会停止。');
    expect(trigger.getAttribute('title')).toContain('即将达到预算上限，自动续跑很快会停止。');

    await openPopover();
    expect(screen.getByTestId('team-autonomy-time-block')).toHaveAttribute('data-near-limit', 'true');
    const remaining = screen.getByTestId('team-autonomy-time-remaining');
    expect(remaining).toHaveTextContent('剩余 5分');
    expect(remaining.className).toMatch(/timeRemainingNear/);
    expect(screen.getByTestId('team-autonomy-time-bar')).toHaveAttribute('aria-valuenow', '98');
    expect(screen.getByTestId('team-autonomy-near-limit')).toHaveTextContent('即将达到预算上限，自动续跑很快会停止。');
    expect(screen.getByTestId('team-autonomy-live')).not.toHaveTextContent('即将达到预算上限');
  });

  it('nearLimit and aria follow the ticking countdown without a fresh snapshot', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    renderStatus(runningView({ current: 4, remainingMin: 12, noProgress: 0 }));
    const status = screen.getByTestId('team-autonomy-status');
    const trigger = screen.getByTestId('team-autonomy-trigger');
    expect(status).not.toHaveAttribute('data-near-limit');
    expect(screen.queryByTestId('team-autonomy-near-dot')).toBeNull();
    expect(trigger.getAttribute('aria-label')).toBe('自动续跑中 · 第 4/50 轮 · 剩余 12分');
    expect(trigger.getAttribute('title')).not.toContain('即将达到预算上限');
    const liveText = screen.getByTestId('team-autonomy-live').textContent;

    await act(async () => {
      vi.advanceTimersByTime(180_000);
    });
    expect(screen.getByTestId('team-autonomy-pill-time')).toHaveTextContent('剩余 9分');
    expect(status).toHaveAttribute('data-near-limit', 'true');
    expect(screen.getByTestId('team-autonomy-near-dot')).toBeInTheDocument();
    expect(trigger.getAttribute('aria-label')).toBe(
      '自动续跑中 · 第 4/50 轮 · 剩余 9分 · 即将达到预算上限，自动续跑很快会停止。'
    );
    expect(trigger.getAttribute('title')).toContain('即将达到预算上限，自动续跑很快会停止。');
    expect(screen.getByTestId('team-autonomy-live').textContent).toBe(liveText);
    expect(screen.getByTestId('team-autonomy-live')).not.toHaveTextContent('即将达到预算上限');

    fireEvent.click(trigger);
    expect(screen.getByTestId('team-autonomy-time-block')).toHaveAttribute('data-near-limit', 'true');
    const remaining = screen.getByTestId('team-autonomy-time-remaining');
    expect(remaining).toHaveTextContent('剩余 9分');
    expect(remaining.className).toMatch(/timeRemainingNear/);
    expect(screen.getByTestId('team-autonomy-near-limit')).toHaveTextContent('即将达到预算上限，自动续跑很快会停止。');
  });

  it('nearLimit: remaining minute boundary reaches 0 without negative text', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    renderStatus(runningView({ current: 4, remainingMin: 0, noProgress: 0 }));
    const status = screen.getByTestId('team-autonomy-status');
    expect(status).toHaveAttribute('data-near-limit', 'true');
    expect(screen.getByTestId('team-autonomy-pill-time')).toHaveTextContent('剩余 0分');
  });

  it('nearLimit: one turn left or one stall away triggers the dot; safe values do not', () => {
    const { rerender } = renderStatus(runningView({ remainingMin: 232, current: 49, max: 50, noProgress: 0 }));
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-near-limit', 'true');

    rerender(
      <div className='chat-layout-header'>
        <TeamAutonomyStatus
          onEnable={noopEnable}
          view={runningView({ remainingMin: null, current: 4, max: 50, noProgress: 2, maxNoProgress: 3 })}
          onStop={noopStop}
          onResume={noopResume}
        />
      </div>
    );
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-near-limit', 'true');

    rerender(
      <div className='chat-layout-header'>
        <TeamAutonomyStatus
          onEnable={noopEnable}
          view={runningView({ remainingMin: 11, current: 4, max: 50, noProgress: 0 })}
          onStop={noopStop}
          onResume={noopResume}
        />
      </div>
    );
    expect(screen.getByTestId('team-autonomy-status')).not.toHaveAttribute('data-near-limit');
    expect(screen.queryByTestId('team-autonomy-near-dot')).toBeNull();
  });

  it('status root is programmatically focusable and has a focus-visible ring for receipt handoff', () => {
    renderStatus({ kind: 'hidden' }, { confirm: confirmValue(pendingCard({ status: 'rejected' })) });
    const status = screen.getByTestId('team-autonomy-status');
    expect(status).toHaveAttribute('tabindex', '-1');
    status.focus();
    expect(status).toHaveFocus();
    const cssPath = path.resolve(
      process.cwd(),
      'packages/desktop/src/renderer/pages/team/components/TeamAutonomyStatus.module.css'
    );
    const css = fs.readFileSync(cssPath, 'utf-8');
    expect(css).toMatch(/\.st:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--brand\)/);
  });

  it('pending to running auto-closes the popover; running to paused keeps it open and updates content', async () => {
    const confirm = confirmValue(pendingCard());
    const { rerender } = renderStatus({ kind: 'pending_confirm', requestId: 'req-1' }, { confirm });
    await openPopover();
    await waitFor(() => expect(screen.getByTestId('team-autonomy-popover')).toHaveFocus());

    rerender(
      <div className='chat-layout-header'>
        <TeamAutonomyStatus
          onEnable={noopEnable}
          view={runningView()}
          confirm={confirmValue(pendingCard({ status: 'approved' }))}
          onStop={noopStop}
          onResume={noopResume}
        />
      </div>
    );
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'running');
    expect(screen.queryByTestId('team-autonomy-popover')).toBeNull();
    expect(screen.getByTestId('team-autonomy-trigger')).toHaveFocus();

    await openPopover();
    rerender(
      <div className='chat-layout-header'>
        <TeamAutonomyStatus onEnable={noopEnable} view={pausedView()} onStop={noopStop} onResume={noopResume} />
      </div>
    );
    expect(screen.getByTestId('team-autonomy-popover')).toHaveAttribute('data-state', 'paused');
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'paused');
    expect(screen.getByTestId('team-autonomy-popover-resume')).toBeInTheDocument();
  });

  it('pending to rejected auto-closes the popover and focuses the receipt pill', async () => {
    const confirm = confirmValue(pendingCard());
    const { rerender } = renderStatus({ kind: 'pending_confirm', requestId: 'req-1' }, { confirm });
    await openPopover();
    await waitFor(() => expect(screen.getByTestId('team-autonomy-popover')).toHaveFocus());
    rerender(
      <div className='chat-layout-header'>
        <TeamAutonomyStatus
          onEnable={noopEnable}
          view={{ kind: 'hidden' }}
          confirm={confirmValue(pendingCard({ status: 'rejected' }))}
          onStop={noopStop}
          onResume={noopResume}
        />
      </div>
    );
    expect(screen.queryByTestId('team-autonomy-popover')).toBeNull();
    expect(screen.getByTestId('team-autonomy-status')).toHaveAttribute('data-kind', 'rejected');
    expect(screen.getByTestId('team-autonomy-trigger')).toHaveFocus();
  });

  describe('off: explicit auto-continue opt-in (P5-1600)', () => {
    it('renders the compact off pill with the enable button, single-flights and sets aria-busy', async () => {
      markOptInSeen();
      let release: () => void = () => {};
      const onEnable = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            release = resolve;
          })
      );
      renderStatus(offView(), { onEnable });
      const status = statusEl();
      expect(status).toHaveAttribute('data-kind', 'off');
      expect(status).toHaveAttribute('data-density', 'wide');
      const trigger = screen.getByTestId('team-autonomy-trigger');
      expect(trigger).toHaveTextContent('自动续跑已关闭');
      expect(trigger).toHaveAttribute('aria-label', '自动续跑已关闭');
      const enable = screen.getByTestId('team-autonomy-enable');
      expect(enable).toHaveTextContent('开启自动续跑');
      expect(enable).toHaveAttribute('aria-label', '开启自动续跑');
      expect(enable).toHaveAttribute('title', '开启后按预算自动续跑，直到停止或预算用完');

      fireEvent.click(enable);
      fireEvent.click(enable);
      expect(onEnable).toHaveBeenCalledTimes(1);
      expect(enable).toBeDisabled();
      expect(enable).toHaveAttribute('data-loading', 'true');
      expect(status).toHaveAttribute('aria-busy', 'true');
      await act(async () => {
        release();
      });
      await waitFor(() => expect(enable).not.toBeDisabled());
      expect(status).not.toHaveAttribute('aria-busy');
      expect(onEnable).toHaveBeenCalledTimes(1);
    });

    it('keeps the enable button as an icon button at icon density', () => {
      markOptInSeen();
      renderStatus(offView(), { densityWidth: 740 });
      expect(statusEl()).toHaveAttribute('data-density', 'icon');
      const enable = screen.getByTestId('team-autonomy-enable');
      expect(enable).toHaveTextContent('');
      expect(enable).toHaveAttribute('aria-label', '开启自动续跑');
    });

    it('off popover: off title, enable tooltip copy, budget chips and the popover enable action', async () => {
      markOptInSeen();
      const onEnable = vi.fn(async () => undefined);
      renderStatus(offView(), { onEnable });
      const popover = await openPopover();
      expect(popover).toHaveAttribute('data-state', 'off');
      expect(screen.getByTestId('team-autonomy-popover-title')).toHaveTextContent('自动续跑已关闭');
      expect(screen.getByTestId('team-autonomy-popover-detail')).toHaveTextContent(
        '开启后按预算自动续跑，直到停止或预算用完'
      );
      expect(screen.getByTestId('team-autonomy-budget-turns')).toHaveTextContent('50');
      expect(screen.getByTestId('team-autonomy-budget-time')).toHaveTextContent('4小时');
      expect(screen.getByTestId('team-autonomy-budget-no-progress')).toHaveTextContent('3');
      expect(screen.queryByTestId('team-autonomy-popover-dismiss')).toBeNull();
      fireEvent.click(screen.getByTestId('team-autonomy-popover-enable'));
      await waitFor(() => expect(onEnable).toHaveBeenCalledTimes(1));
    });

    it.each([
      ['goal_complete' as const, '自动续跑已结束：任务已全部完成'],
      ['max_turns' as const, '自动续跑已停止：已达到最大续跑轮数（50 轮）'],
      ['max_wall_clock' as const, '自动续跑已停止：已达到最长续跑时长（4小时）'],
      ['no_progress' as const, '自动续跑已停止：连续 3 轮没有进展'],
      ['error_terminal' as const, '自动续跑已停止：上一轮执行出错'],
      ['user_stop' as const, '自动续跑已停止'],
      ['user_cancel' as const, '自动续跑已停止'],
      ['unknown' as const, '自动续跑已停止'],
    ])('off %s: shows the stop reason with enable and dismiss actions', async (reason, expectedReason) => {
      markOptInSeen();
      renderStatus(offView({ lastStopReason: reason, dismissKey: 'team-1:max_turns:100' }));
      expect(statusEl()).toHaveAttribute('data-kind', 'off');
      const trigger = screen.getByTestId('team-autonomy-trigger');
      expect(trigger).toHaveTextContent('自动续跑已停止');
      expect(trigger).toHaveAttribute('title', expectedReason);
      expect(trigger).toHaveAttribute('aria-label', expectedReason);
      expect(screen.getByTestId('team-autonomy-enable')).toBeInTheDocument();
      const dismiss = screen.getByTestId('team-autonomy-dismiss');
      expect(dismiss).toHaveAttribute('aria-label', '关闭此提示（下次自动续跑停止时会再次出现）');

      const popover = await openPopover();
      expect(screen.getByTestId('team-autonomy-popover-title')).toHaveTextContent(expectedReason);
      expect(screen.getByTestId('team-autonomy-popover-enable')).toBeInTheDocument();
      expect(screen.getByTestId('team-autonomy-popover-dismiss')).toBeInTheDocument();
      expect(popover).toHaveTextContent('开启后按预算自动续跑，直到停止或预算用完');
    });

    it('off: dismissing the stop reason falls back to the plain off entry and keeps the enable action', () => {
      markOptInSeen();
      const view = offView({ lastStopReason: 'max_turns', dismissKey: 'team-1:max_turns:100' });
      const { rerender } = renderStatus(view);
      expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑已停止');
      fireEvent.click(screen.getByTestId('team-autonomy-dismiss'));
      expect(Message.info).toHaveBeenCalledWith('已关闭此提示；下次自动续跑停止时会再次提示');
      expect(statusEl()).toHaveAttribute('data-kind', 'off');
      expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑已关闭');
      expect(screen.getByTestId('team-autonomy-enable')).toBeInTheDocument();
      expect(screen.queryByTestId('team-autonomy-dismiss')).toBeNull();

      rerender(
        <div className='chat-layout-header'>
          <TeamAutonomyStatus onEnable={noopEnable} view={view} onStop={noopStop} onResume={noopResume} />
        </div>
      );
      expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑已关闭');

      rerender(
        <div className='chat-layout-header'>
          <TeamAutonomyStatus
            onEnable={noopEnable}
            view={offView({ lastStopReason: 'max_turns', dismissKey: 'team-1:max_turns:200' })}
            onStop={noopStop}
            onResume={noopResume}
          />
        </div>
      );
      expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑已停止');
      expect(screen.getByTestId('team-autonomy-dismiss')).toBeInTheDocument();
    });

    it('off: shows the one-time opt-in notice, "got it" records it and swaps to the off pill', () => {
      renderStatus(offView());
      expect(localStorage.getItem('team.autonomy.optInNoticeSeen.team-1')).toBeNull();
      expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑已改为手动开启');
      expect(screen.getByTestId('team-autonomy-enable')).toBeInTheDocument();
      const dismiss = screen.getByTestId('team-autonomy-opt-in-dismiss');
      expect(dismiss).toHaveTextContent('知道了');
      expect(dismiss).toHaveAttribute('aria-label', '知道了');

      fireEvent.click(dismiss);
      expect(localStorage.getItem('team.autonomy.optInNoticeSeen.team-1')).toBe('1');
      expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑已关闭');
      expect(screen.queryByTestId('team-autonomy-opt-in-dismiss')).toBeNull();
      expect(noopEnable).not.toHaveBeenCalled();
    });

    it('off: hides the one-time opt-in notice when the team already has the seen key', () => {
      markOptInSeen();
      renderStatus(offView());
      expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑已关闭');
      expect(screen.queryByTestId('team-autonomy-opt-in-dismiss')).toBeNull();
      expect(screen.queryByText('自动续跑已改为手动开启')).toBeNull();
    });

    it('off: enabling also records the opt-in notice as seen for that team', async () => {
      const onEnable = vi.fn(async () => undefined);
      renderStatus(offView(), { onEnable });
      expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑已改为手动开启');
      await act(async () => {
        fireEvent.click(screen.getByTestId('team-autonomy-enable'));
      });
      expect(onEnable).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem('team.autonomy.optInNoticeSeen.team-1')).toBe('1');
      await waitFor(() => expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑已关闭'));
      expect(screen.queryByTestId('team-autonomy-opt-in-dismiss')).toBeNull();
    });

    it('off: tracks the one-time opt-in notice per team id', () => {
      markOptInSeen('team-2');
      renderStatus(offView({ teamId: 'team-1' }));
      expect(screen.getByTestId('team-autonomy-trigger')).toHaveTextContent('自动续跑已改为手动开启');
      expect(screen.getByTestId('team-autonomy-opt-in-dismiss')).toBeInTheDocument();
    });
  });
});
