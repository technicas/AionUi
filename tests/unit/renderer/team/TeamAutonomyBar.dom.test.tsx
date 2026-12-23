import React from 'react';
import { Message } from '@arco-design/web-react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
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
        case 'team.autonomy.noProgress':
          return `无进展 ${params?.count}/${params?.max}`;
        case 'team.autonomy.paused':
          return '自动续跑已暂停';
        case 'team.autonomy.pausedReasonUserStop':
          return '已手动停止';
        case 'team.autonomy.pausedReasonUserCancel':
          return '已取消当前任务';
        case 'team.autonomy.continuedCount':
          return `已续跑 ${params?.count} 轮`;
        case 'team.autonomy.pausedHint':
          return '发送新消息可继续';
        case 'team.autonomy.resume':
          return '继续自动续跑';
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
        case 'team.longRunConfirm.waitingConfirm':
          return '长程模式等待确认';
        case 'team.longRunConfirm.viewConfirm':
          return '查看';
        default:
          return key;
      }
    },
  }),
}));

import TeamAutonomyBar from '@/renderer/pages/team/components/TeamAutonomyBar';
import type { TeamAutonomyView } from '@/renderer/pages/team/hooks/teamAutonomyView';

const budget = { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 };

const noopStop = vi.fn(async () => undefined);
const noopResume = vi.fn(async () => undefined);

const renderBar = (view: TeamAutonomyView, onStop = noopStop, onResume = noopResume, onViewConfirm = vi.fn()) =>
  render(<TeamAutonomyBar view={view} onStop={onStop} onResume={onResume} onViewConfirm={onViewConfirm} />);

describe('TeamAutonomyBar', () => {
  beforeEach(() => {
    noopStop.mockClear();
    noopResume.mockClear();
    vi.spyOn(Message, 'info').mockImplementation(() => ({}) as never);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('renders nothing for the hidden view (zero height)', () => {
    const { container } = renderBar({ kind: 'hidden' });
    expect(container).toBeEmptyDOMElement();
  });

  it('renders running: main line, remaining time and no-progress detail, stop button', () => {
    renderBar({
      kind: 'running',
      current: 4,
      max: 50,
      remainingMin: 232,
      noProgress: 1,
      maxNoProgress: 3,
    });
    expect(screen.getByTestId('team-autonomy-main')).toHaveTextContent('自动续跑中 · 第 4/50 轮');
    const detail = screen.getByTestId('team-autonomy-detail');
    expect(detail).toHaveTextContent('剩余 3小时 52分');
    expect(detail).toHaveTextContent('无进展 1/3');
    expect(detail).toHaveAttribute('aria-live', 'off');
    expect(screen.getByTestId('team-autonomy-stop')).toHaveTextContent('停止自动续跑');
    expect(screen.getByTestId('team-autonomy-stop')).toHaveAttribute('title', '停止自动续跑；正在进行的回合会被取消');
    expect(screen.queryByTestId('team-autonomy-resume')).toBeNull();
  });

  it('omits the no-progress detail when count is 0', () => {
    renderBar({ kind: 'running', current: 2, max: 50, remainingMin: null, noProgress: 0, maxNoProgress: 3 });
    expect(screen.getByTestId('team-autonomy-main')).toHaveTextContent('自动续跑中 · 第 2/50 轮');
    expect(screen.queryByTestId('team-autonomy-detail')).toBeNull();
    expect(screen.queryByText(/无进展/)).toBeNull();
  });

  it('falls back to runningIdle when max_turns is invalid (dirty budget)', () => {
    renderBar({ kind: 'running', current: 3, max: 0, remainingMin: null, noProgress: 0, maxNoProgress: 3 });
    expect(screen.getByTestId('team-autonomy-main')).toHaveTextContent('自动续跑中');
  });

  it('refreshes the remaining time every 30s (not every second)', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    renderBar({ kind: 'running', current: 1, max: 50, remainingMin: 60, noProgress: 0, maxNoProgress: 3 });
    expect(screen.getByTestId('team-autonomy-detail')).toHaveTextContent('剩余 1小时');

    await act(async () => {
      vi.advanceTimersByTime(29_000);
    });
    expect(screen.getByTestId('team-autonomy-detail')).toHaveTextContent('剩余 1小时');

    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    // 59m30s → ceil 60 → still 1小时; one more 30s tick crosses to 59分.
    expect(screen.getByTestId('team-autonomy-detail')).toHaveTextContent('剩余 1小时');

    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByTestId('team-autonomy-detail')).toHaveTextContent('剩余 59分');
  });

  it('keeps the live region to the main line only (countdown does not re-announce)', () => {
    renderBar({ kind: 'running', current: 4, max: 50, remainingMin: 60, noProgress: 1, maxNoProgress: 3 });
    const live = screen.getByRole('status');
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveAttribute('aria-atomic', 'true');
    expect(live).toHaveTextContent(/^自动续跑中 · 第 4\/50 轮$/);
  });

  it('shows loading + aria-busy on the bar while stopping and calls onStop once', async () => {
    let resolveStop: () => void = () => {};
    const onStop = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveStop = resolve;
        })
    );
    renderBar({ kind: 'running', current: 1, max: 50, remainingMin: null, noProgress: 0, maxNoProgress: 3 }, onStop);
    const stop = screen.getByTestId('team-autonomy-stop');
    fireEvent.click(stop);
    fireEvent.click(stop);
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('team-autonomy-bar')).toHaveAttribute('aria-busy', 'true');
    expect(stop).toBeDisabled();
    await act(async () => {
      resolveStop();
    });
    expect(screen.getByTestId('team-autonomy-bar')).not.toHaveAttribute('aria-busy');
  });

  it('paused: shows reason, turns, hint and resume; calls onResume on click', async () => {
    const onResume = vi.fn(async () => undefined);
    renderBar({ kind: 'paused', reason: 'user_stop', turnsUsed: 4, maxTurns: 50 }, noopStop, onResume);
    expect(screen.getByTestId('team-autonomy-main')).toHaveTextContent('自动续跑已暂停');
    const detail = screen.getByTestId('team-autonomy-detail');
    expect(detail).toHaveTextContent('已手动停止');
    expect(detail).toHaveTextContent('已续跑 4 轮');
    expect(detail).toHaveTextContent('发送新消息可继续');
    expect(screen.queryByTestId('team-autonomy-stop')).toBeNull();
    // live region includes the pause reason
    expect(screen.getByRole('status')).toHaveTextContent('自动续跑已暂停 · 已手动停止');

    const resume = screen.getByTestId('team-autonomy-resume');
    expect(resume).toHaveTextContent('继续自动续跑');
    await act(async () => {
      fireEvent.click(resume);
    });
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('paused: user_cancel label and unknown reason omitted', () => {
    const { rerender } = renderBar({ kind: 'paused', reason: 'user_cancel', turnsUsed: 2, maxTurns: 50 });
    expect(screen.getByTestId('team-autonomy-detail')).toHaveTextContent('已取消当前任务');
    rerender(
      <TeamAutonomyBar
        view={{ kind: 'paused', reason: 'other', turnsUsed: 2, maxTurns: 50 }}
        onStop={noopStop}
        onResume={noopResume}
      />
    );
    expect(screen.getByTestId('team-autonomy-detail')).toHaveTextContent('已续跑 2 轮 · 发送新消息可继续');
    expect(screen.getByTestId('team-autonomy-detail')).not.toHaveTextContent('已手动停止');
  });

  it('pending_confirm: waiting variant with Review button', () => {
    const onViewConfirm = vi.fn();
    renderBar({ kind: 'pending_confirm', requestId: 'r1', reason: 'long' }, noopStop, noopResume, onViewConfirm);
    expect(screen.getByTestId('team-autonomy-main')).toHaveTextContent('长程模式等待确认');
    expect(screen.queryByTestId('team-autonomy-stop')).toBeNull();
    fireEvent.click(screen.getByTestId('team-autonomy-view-confirm'));
    expect(onViewConfirm).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ reason: 'goal_complete' as const }, '自动续跑已结束：任务已全部完成'],
    [{ reason: 'max_turns' as const }, '自动续跑已停止：已达到最大续跑轮数（50 轮）'],
    [{ reason: 'max_wall_clock' as const }, '自动续跑已停止：已达到最长续跑时长（4小时）'],
    [{ reason: 'no_progress' as const }, '自动续跑已停止：连续 3 轮没有进展'],
    [{ reason: 'error_terminal' as const }, '自动续跑已停止：上一轮执行出错'],
    [{ reason: 'unknown' as const }, '自动续跑已停止'],
  ])('stopped: %o renders reason text without action button', (reasonPart, expectedText) => {
    renderBar({ kind: 'stopped', ...reasonPart, budget, dismissKey: 'team-1:r:1' });
    expect(screen.getByTestId('team-autonomy-main')).toHaveTextContent(expectedText);
    expect(screen.queryByTestId('team-autonomy-stop')).toBeNull();
    expect(screen.queryByTestId('team-autonomy-resume')).toBeNull();
    expect(screen.getByTestId('team-autonomy-dismiss')).toHaveAttribute(
      'aria-label',
      '关闭此提示（下次自动续跑停止时会再次出现）'
    );
    expect(screen.getByTestId('team-autonomy-dismiss')).toHaveAttribute(
      'title',
      '关闭此提示（下次自动续跑停止时会再次出现）'
    );
  });

  it('stopped: dismissing hides the bar and shows the dismissToast info message', () => {
    renderBar({ kind: 'stopped', reason: 'max_turns', budget, dismissKey: 'team-1:max_turns:100' });
    fireEvent.click(screen.getByTestId('team-autonomy-dismiss'));
    expect(screen.queryByTestId('team-autonomy-bar')).toBeNull();
    expect(Message.info).toHaveBeenCalledTimes(1);
    expect(Message.info).toHaveBeenCalledWith('已关闭此提示；下次自动续跑停止时会再次提示');
  });

  it('stopped: dismiss hides the bar for the same dismissKey, a new key shows it again', () => {
    const view: TeamAutonomyView = { kind: 'stopped', reason: 'max_turns', budget, dismissKey: 'team-1:max_turns:100' };
    const { rerender } = renderBar(view);
    fireEvent.click(screen.getByTestId('team-autonomy-dismiss'));
    expect(screen.queryByTestId('team-autonomy-bar')).toBeNull();

    rerender(<TeamAutonomyBar view={view} onStop={noopStop} onResume={noopResume} />);
    expect(screen.queryByTestId('team-autonomy-bar')).toBeNull();

    rerender(
      <TeamAutonomyBar
        view={{ kind: 'stopped', reason: 'max_turns', budget, dismissKey: 'team-1:max_turns:200' }}
        onStop={noopStop}
        onResume={noopResume}
      />
    );
    expect(screen.getByTestId('team-autonomy-bar')).toBeInTheDocument();
  });

  it('uses the warning tint only for paused', () => {
    const { rerender } = renderBar({
      kind: 'running',
      current: 1,
      max: 50,
      remainingMin: null,
      noProgress: 0,
      maxNoProgress: 3,
    });
    expect(screen.getByTestId('team-autonomy-bar').className).not.toMatch(/barPaused/);
    rerender(
      <TeamAutonomyBar
        view={{ kind: 'paused', reason: 'user_stop', turnsUsed: 1, maxTurns: 50 }}
        onStop={noopStop}
        onResume={noopResume}
      />
    );
    expect(screen.getByTestId('team-autonomy-bar').className).toMatch(/barPaused/);
  });
});
