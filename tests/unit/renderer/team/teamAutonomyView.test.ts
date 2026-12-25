import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamAutonomyStateResponse } from '@/common/types/team/teamTypes';
import {
  AUTONOMY_NEAR_LIMIT_MINUTES,
  AUTONOMY_NEAR_LIMIT_TURNS_LEFT,
  confirmDismissKey,
  deriveTeamAutonomyBarState,
  deriveTeamAutonomyView,
  formatAutonomyHours,
  formatAutonomyRemainingMs,
  isAutonomyNearLimit,
  isTeamAutonomyTerminalStopReason,
  type TeamAutonomyView,
} from '@/renderer/pages/team/hooks/teamAutonomyView';

const NOW = 1_800_000_000_000;

const baseState = (overrides: Partial<TeamAutonomyStateResponse> = {}): TeamAutonomyStateResponse => ({
  team_id: 'team-1',
  enabled: true,
  paused: false,
  long_running_mode: false,
  turns_used: 0,
  no_progress_count: 0,
  budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
  updated_at: 1234,
  ...overrides,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('deriveTeamAutonomyView (design §7.1.6 matrix)', () => {
  it('hides without a snapshot or when the session stopped', () => {
    expect(deriveTeamAutonomyView(null)).toEqual({ kind: 'hidden' });
    expect(deriveTeamAutonomyView(undefined)).toEqual({ kind: 'hidden' });
    expect(deriveTeamAutonomyView(baseState({ long_running_mode: true }), { sessionStopped: true })).toEqual({
      kind: 'hidden',
    });
  });

  it('off: a team that is not explicitly enabled shows the off entry by default (P5-1600)', () => {
    expect(deriveTeamAutonomyView(baseState({ enabled: false }))).toEqual({
      kind: 'off',
      teamId: 'team-1',
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    });
    expect(deriveTeamAutonomyView(baseState({ enabled: false, global_enabled: true }))).toEqual({
      kind: 'off',
      teamId: 'team-1',
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    });
  });

  it('hides when the global auto-continue switch is off, even with a pending request (P5-1600)', () => {
    expect(deriveTeamAutonomyView(baseState({ enabled: false, global_enabled: false }))).toEqual({ kind: 'hidden' });
    expect(deriveTeamAutonomyView(baseState({ enabled: true, global_enabled: false }))).toEqual({ kind: 'hidden' });
    expect(
      deriveTeamAutonomyView(
        baseState({
          enabled: false,
          global_enabled: false,
          pending_long_running_request: { request_id: 'r1', requested_at: NOW },
          pending_request_id: 'r1',
        })
      )
    ).toEqual({ kind: 'hidden' });
  });

  it('pending_confirm beats off so a Leader long-running request is visible while the team is off (P5-1600)', () => {
    expect(
      deriveTeamAutonomyView(
        baseState({
          enabled: false,
          pending_long_running_request: { request_id: 'r1', reason: 'long task', requested_at: NOW },
          pending_request_id: 'r1',
        })
      )
    ).toEqual({ kind: 'pending_confirm', requestId: 'r1', reason: 'long task' });
    expect(deriveTeamAutonomyView(baseState({ enabled: false, pending_request_id: 'r2' }))).toEqual({
      kind: 'pending_confirm',
      requestId: 'r2',
      reason: undefined,
    });
  });

  it('off: keeps the last stop reason after a user stop (enabled=false + paused) (P5-1600)', () => {
    expect(
      deriveTeamAutonomyView(
        baseState({
          enabled: false,
          paused: true,
          pause_reason: 'user_stop',
          last_stop_reason: 'user_stop',
          turns_used: 4,
          updated_at: 321,
        })
      )
    ).toEqual({
      kind: 'off',
      teamId: 'team-1',
      lastStopReason: 'user_stop',
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
      dismissKey: 'team-1:user_stop:321',
    });
  });

  it.each(['goal_complete', 'max_turns', 'max_wall_clock', 'no_progress', 'error_terminal'] as const)(
    'off: keeps the terminal stop reason %s with a dismiss key (P5-1600)',
    (reason) => {
      expect(deriveTeamAutonomyView(baseState({ enabled: false, last_stop_reason: reason, updated_at: 999 }))).toEqual({
        kind: 'off',
        teamId: 'team-1',
        lastStopReason: reason,
        budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
        dismissKey: `team-1:${reason}:999`,
      });
    }
  );

  it('off: omits long_running_declined and maps unknown stop reasons to unknown (P5-1600)', () => {
    expect(deriveTeamAutonomyView(baseState({ enabled: false, last_stop_reason: 'long_running_declined' }))).toEqual({
      kind: 'off',
      teamId: 'team-1',
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    });
    expect(
      deriveTeamAutonomyView(
        baseState({
          enabled: false,
          last_stop_reason: 'mystery_reason' as unknown as TeamAutonomyStateResponse['last_stop_reason'],
          updated_at: 88,
        })
      )
    ).toEqual({
      kind: 'off',
      teamId: 'team-1',
      lastStopReason: 'unknown',
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
      dismissKey: 'team-1:mystery_reason:88',
    });
  });

  it('off: hides when the team session stopped, even when a stop reason is recorded (P5-1600)', () => {
    expect(
      deriveTeamAutonomyView(baseState({ enabled: false, last_stop_reason: 'max_turns' }), { sessionStopped: true })
    ).toEqual({ kind: 'hidden' });
  });

  it('hides for an ordinary idle team conversation', () => {
    expect(deriveTeamAutonomyView(baseState())).toEqual({ kind: 'hidden' });
  });

  it('running: long_running_mode armed with turns_used=0', () => {
    expect(deriveTeamAutonomyView(baseState({ long_running_mode: true }))).toEqual({
      kind: 'running',
      current: 0,
      max: 50,
      remainingMin: null,
      noProgress: 0,
      maxNoProgress: 3,
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    });
  });

  it('running: wall-clock epoch started with turns_used=0 and long_running_mode=false (P5-1544)', () => {
    expect(
      deriveTeamAutonomyView(
        baseState({ turns_used: 0, long_running_mode: false, wall_clock_started_at: NOW - 120_000 })
      )
    ).toEqual({
      kind: 'running',
      current: 0,
      max: 50,
      remainingMin: 238,
      noProgress: 0,
      maxNoProgress: 3,
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    });
  });

  it('stays hidden when the wall clock has not started and nothing else is engaged', () => {
    expect(deriveTeamAutonomyView(baseState({ turns_used: 0, long_running_mode: false }))).toEqual({ kind: 'hidden' });
    expect(
      deriveTeamAutonomyView(baseState({ turns_used: 0, long_running_mode: false, wall_clock_started_at: Number.NaN }))
    ).toEqual({ kind: 'hidden' });
  });

  it('treats wall_clock_started_at=0 as a started wall-clock epoch', () => {
    const view = deriveTeamAutonomyView(
      baseState({ turns_used: 0, long_running_mode: false, wall_clock_started_at: 0 })
    );
    expect(view.kind).toBe('running');
    if (view.kind === 'running') {
      expect(view.current).toBe(0);
      expect(view.remainingMin).toBe(0);
    }
  });

  it('running: turns used with wall clock remaining and no-progress count', () => {
    const view = deriveTeamAutonomyView(
      baseState({
        long_running_mode: true,
        turns_used: 3,
        no_progress_count: 1,
        wall_clock_started_at: NOW - 8 * 60_000,
      })
    );
    expect(view).toEqual({
      kind: 'running',
      current: 3,
      max: 50,
      remainingMin: 240 - 8,
      noProgress: 1,
      maxNoProgress: 3,
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    });
  });

  it('running: clamps remainingMin at 0 when the deadline passed', () => {
    const view = deriveTeamAutonomyView(baseState({ turns_used: 1, wall_clock_started_at: NOW - 5 * 3_600_000 }));
    expect(view.kind).toBe('running');
    if (view.kind === 'running') expect(view.remainingMin).toBe(0);
  });

  it('running: invalid wall_clock_started_at yields remainingMin null', () => {
    const view = deriveTeamAutonomyView(baseState({ turns_used: 1, wall_clock_started_at: Number.NaN }));
    expect(view.kind).toBe('running');
    if (view.kind === 'running') expect(view.remainingMin).toBeNull();
  });

  it('paused: user_stop with turns used', () => {
    expect(
      deriveTeamAutonomyView(
        baseState({
          paused: true,
          pause_reason: 'user_stop',
          last_stop_reason: 'user_stop',
          turns_used: 4,
          no_progress_count: 1,
        })
      )
    ).toEqual({
      kind: 'paused',
      reason: 'user_stop',
      turnsUsed: 4,
      maxTurns: 50,
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    });
  });

  it('paused: user_cancel with long_running_mode still set', () => {
    expect(
      deriveTeamAutonomyView(
        baseState({
          paused: true,
          pause_reason: 'user_cancel',
          last_stop_reason: 'user_cancel',
          long_running_mode: true,
          turns_used: 2,
        })
      )
    ).toEqual({
      kind: 'paused',
      reason: 'user_cancel',
      turnsUsed: 2,
      maxTurns: 50,
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    });
  });

  it('paused: pause_reason user_stop without paused flag still counts as paused', () => {
    expect(deriveTeamAutonomyView(baseState({ pause_reason: 'user_stop', turns_used: 1 }))).toEqual({
      kind: 'paused',
      reason: 'user_stop',
      turnsUsed: 1,
      maxTurns: 50,
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    });
  });

  it('paused: unknown/missing reason is preserved as undefined', () => {
    expect(deriveTeamAutonomyView(baseState({ paused: true, turns_used: 2 }))).toEqual({
      kind: 'paused',
      reason: undefined,
      turnsUsed: 2,
      maxTurns: 50,
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    });
  });

  it('hides for long_running_declined (feedback lives on the confirm card)', () => {
    expect(
      deriveTeamAutonomyView(baseState({ long_running_mode: true, last_stop_reason: 'long_running_declined' }))
    ).toEqual({ kind: 'hidden' });
  });

  it.each([
    ['goal_complete', 9],
    ['max_turns', 50],
    ['max_wall_clock', 12],
    ['no_progress', 7],
    ['error_terminal', 2],
  ] as const)('stopped: %s maps to a terminal notice', (reason, turns) => {
    const state = baseState({
      long_running_mode: true,
      last_stop_reason: reason,
      turns_used: turns,
      updated_at: 999,
    });
    expect(deriveTeamAutonomyView(state)).toEqual({
      kind: 'stopped',
      reason,
      budget: state.budget,
      dismissKey: `team-1:${reason}:999`,
    });
    expect(isTeamAutonomyTerminalStopReason(reason)).toBe(true);
  });

  it('stopped: unknown stop reason falls back to the generic notice', () => {
    const state = baseState({
      last_stop_reason: 'mystery_reason' as unknown as TeamAutonomyStateResponse['last_stop_reason'],
      updated_at: 77,
    });
    expect(deriveTeamAutonomyView(state)).toEqual({
      kind: 'stopped',
      reason: 'unknown',
      budget: state.budget,
      dismissKey: 'team-1:mystery_reason:77',
    });
    expect(isTeamAutonomyTerminalStopReason('mystery_reason')).toBe(false);
  });

  it('pending_confirm from pending_long_running_request (with reason)', () => {
    expect(
      deriveTeamAutonomyView(
        baseState({
          long_running_mode: true,
          pending_long_running_request: { request_id: 'r1', reason: 'long task', requested_at: NOW },
          pending_request_id: 'r1',
        })
      )
    ).toEqual({ kind: 'pending_confirm', requestId: 'r1', reason: 'long task' });
  });

  it('pending_confirm from pending_request_id alone', () => {
    expect(deriveTeamAutonomyView(baseState({ pending_request_id: 'r2' }))).toEqual({
      kind: 'pending_confirm',
      requestId: 'r2',
      reason: undefined,
    });
  });

  it('pending_confirm beats paused', () => {
    expect(
      deriveTeamAutonomyView(
        baseState({
          paused: true,
          pause_reason: 'user_stop',
          long_running_mode: true,
          pending_request_id: 'r1',
          pending_long_running_request: { request_id: 'r1', requested_at: NOW },
        })
      )
    ).toEqual({ kind: 'pending_confirm', requestId: 'r1', reason: undefined });
  });

  it('paused beats a terminal stop reason written alongside it', () => {
    expect(
      deriveTeamAutonomyView(baseState({ paused: true, pause_reason: 'user_stop', last_stop_reason: 'max_turns' }))
    ).toEqual({
      kind: 'paused',
      reason: 'user_stop',
      turnsUsed: 0,
      maxTurns: 50,
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    });
  });
});

describe('autonomy duration formatters', () => {
  const zh = { hour: '小时', minute: '分' };
  const en = { hour: 'h', minute: 'm' };

  it('formats remaining time with ceil minutes and whole-hour collapse', () => {
    expect(formatAutonomyRemainingMs(null, zh)).toBeNull();
    expect(formatAutonomyRemainingMs(Number.NaN, zh)).toBeNull();
    expect(formatAutonomyRemainingMs(-1, zh)).toBe('0分');
    expect(formatAutonomyRemainingMs(0, zh)).toBe('0分');
    expect(formatAutonomyRemainingMs(52 * 60_000, zh)).toBe('52分');
    expect(formatAutonomyRemainingMs(59 * 60_000 + 1, zh)).toBe('1小时');
    expect(formatAutonomyRemainingMs(3 * 3_600_000 + 52 * 60_000, zh)).toBe('3小时 52分');
    expect(formatAutonomyRemainingMs(4 * 3_600_000, zh)).toBe('4小时');
    expect(formatAutonomyRemainingMs(3 * 3_600_000 + 52 * 60_000, en)).toBe('3h 52m');
    expect(formatAutonomyRemainingMs(30_000, zh)).toBe('1分');
  });

  it('formats whole-hour budgets', () => {
    expect(formatAutonomyHours(4, zh)).toBe('4小时');
    expect(formatAutonomyHours(4, en)).toBe('4h');
    expect(formatAutonomyHours(Number.NaN, zh)).toBeNull();
    expect(formatAutonomyHours(null, zh)).toBeNull();
  });
});

describe('deriveTeamAutonomyBarState (P5-1172 §2.2 matrix)', () => {
  const cardBudget = { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 };
  const card = (overrides: Record<string, unknown> = {}) => ({
    requestId: 'req-1',
    budget: cardBudget,
    status: 'pending' as const,
    submitting: null,
    error: false,
    ...overrides,
  });
  const runningView = {
    kind: 'running' as const,
    current: 2,
    max: 50,
    remainingMin: 60,
    noProgress: 0,
    maxNoProgress: 3,
    budget: cardBudget,
  };
  const pausedView = { kind: 'paused' as const, reason: 'user_stop', turnsUsed: 2, maxTurns: 50, budget: cardBudget };
  const stoppedView = {
    kind: 'stopped' as const,
    reason: 'max_turns' as const,
    budget: cardBudget,
    dismissKey: 'team-1:max_turns:9',
  };
  const offView = {
    kind: 'off' as const,
    teamId: 'team-1',
    lastStopReason: 'max_turns' as const,
    budget: cardBudget,
    dismissKey: 'team-1:max_turns:9',
  };

  it('returns hidden without a view state or confirm card', () => {
    expect(deriveTeamAutonomyBarState({ kind: 'hidden' }, null)).toEqual({ kind: 'hidden' });
  });

  it('pending card maps to pending with its snapshot fields and beats every view state', () => {
    const pendingCard = card({ reason: 'long task', submitting: 'approve', error: true });
    for (const view of [runningView, pausedView, stoppedView]) {
      expect(deriveTeamAutonomyBarState(view, pendingCard)).toEqual({
        kind: 'pending',
        requestId: 'req-1',
        reason: 'long task',
        budget: cardBudget,
        submitting: 'approve',
        error: true,
      });
    }
  });

  it('pending_confirm view without a card falls back to pending with a null budget', () => {
    expect(deriveTeamAutonomyBarState({ kind: 'pending_confirm', requestId: 'r2', reason: 'long' }, null)).toEqual({
      kind: 'pending',
      requestId: 'r2',
      reason: 'long',
      budget: null,
      submitting: null,
      error: false,
    });
  });

  it('pending view wins over an approved card (pending has top priority)', () => {
    expect(
      deriveTeamAutonomyBarState({ kind: 'pending_confirm', requestId: 'r3' }, card({ status: 'approved' }))
    ).toMatchObject({ kind: 'pending', requestId: 'r3' });
  });

  it('approved card is a transition state until running arrives', () => {
    const approved = card({ status: 'approved' });
    expect(deriveTeamAutonomyBarState({ kind: 'hidden' }, approved)).toEqual({ kind: 'approved' });
    expect(deriveTeamAutonomyBarState(pausedView, approved)).toEqual({ kind: 'approved' });
    expect(deriveTeamAutonomyBarState(stoppedView, approved)).toEqual({ kind: 'approved' });
    expect(deriveTeamAutonomyBarState(runningView, approved)).toEqual(runningView);
  });

  it('returns running and paused views directly (budget included)', () => {
    expect(deriveTeamAutonomyBarState(runningView, null)).toEqual(runningView);
    expect(deriveTeamAutonomyBarState(pausedView, null)).toEqual(pausedView);
  });

  it('rejected card yields a rejected receipt with confirm dismiss key unless a higher state wins', () => {
    const rejected = card({ status: 'rejected' });
    expect(deriveTeamAutonomyBarState({ kind: 'hidden' }, rejected)).toEqual({
      kind: 'rejected',
      requestId: 'req-1',
      dismissKey: 'confirm:req-1:rejected',
    });
    expect(deriveTeamAutonomyBarState(runningView, rejected)).toEqual(runningView);
    expect(deriveTeamAutonomyBarState(pausedView, rejected)).toEqual(pausedView);
    expect(deriveTeamAutonomyBarState(stoppedView, rejected)).toEqual({
      kind: 'rejected',
      requestId: 'req-1',
      dismissKey: 'confirm:req-1:rejected',
    });
  });

  it('expired card yields an expired receipt and beats stopped', () => {
    const expired = card({ status: 'expired' });
    expect(deriveTeamAutonomyBarState({ kind: 'hidden' }, expired)).toEqual({
      kind: 'expired',
      requestId: 'req-1',
      dismissKey: 'confirm:req-1:expired',
    });
    expect(deriveTeamAutonomyBarState(stoppedView, expired)).toEqual({
      kind: 'expired',
      requestId: 'req-1',
      dismissKey: 'confirm:req-1:expired',
    });
  });

  it('stopped view yields stopped when no higher card state applies', () => {
    expect(deriveTeamAutonomyBarState(stoppedView, null)).toEqual(stoppedView);
    expect(deriveTeamAutonomyBarState(stoppedView, card({ status: 'approved' }))).toEqual({ kind: 'approved' });
  });

  it('off view yields off when no confirm card applies and loses to pending/approved/rejected/expired cards (P5-1600)', () => {
    expect(deriveTeamAutonomyBarState(offView, null)).toEqual(offView);
    expect(deriveTeamAutonomyBarState(offView, card())).toMatchObject({ kind: 'pending', requestId: 'req-1' });
    expect(deriveTeamAutonomyBarState(offView, card({ status: 'approved' }))).toEqual({ kind: 'approved' });
    expect(deriveTeamAutonomyBarState(offView, card({ status: 'rejected' }))).toEqual({
      kind: 'rejected',
      requestId: 'req-1',
      dismissKey: 'confirm:req-1:rejected',
    });
    expect(deriveTeamAutonomyBarState(offView, card({ status: 'expired' }))).toEqual({
      kind: 'expired',
      requestId: 'req-1',
      dismissKey: 'confirm:req-1:expired',
    });
  });

  it('builds confirm dismiss keys from requestId and status', () => {
    expect(confirmDismissKey('abc', 'rejected')).toBe('confirm:abc:rejected');
    expect(confirmDismissKey('abc', 'expired')).toBe('confirm:abc:expired');
  });
});

describe('isAutonomyNearLimit', () => {
  type RunningView = Extract<TeamAutonomyView, { kind: 'running' }>;
  const running = (overrides: Partial<RunningView> = {}): RunningView => ({
    kind: 'running',
    current: 4,
    max: 50,
    remainingMin: 60,
    noProgress: 0,
    maxNoProgress: 3,
    budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
    ...overrides,
  });

  it('exports the design thresholds', () => {
    expect(AUTONOMY_NEAR_LIMIT_MINUTES).toBe(10);
    expect(AUTONOMY_NEAR_LIMIT_TURNS_LEFT).toBe(1);
  });

  it('triggers on remaining time at or below 10 minutes and ignores null', () => {
    expect(isAutonomyNearLimit(running({ remainingMin: 10 }))).toBe(true);
    expect(isAutonomyNearLimit(running({ remainingMin: 5 }))).toBe(true);
    expect(isAutonomyNearLimit(running({ remainingMin: 0 }))).toBe(true);
    expect(isAutonomyNearLimit(running({ remainingMin: 11 }))).toBe(false);
    expect(isAutonomyNearLimit(running({ remainingMin: null }))).toBe(false);
  });

  it('triggers with one turn left only once the run has started', () => {
    expect(isAutonomyNearLimit(running({ current: 49, max: 50 }))).toBe(true);
    expect(isAutonomyNearLimit(running({ current: 50, max: 50 }))).toBe(true);
    expect(isAutonomyNearLimit(running({ current: 48, max: 50 }))).toBe(false);
    expect(isAutonomyNearLimit(running({ current: 0, max: 50 }))).toBe(false);
    expect(isAutonomyNearLimit(running({ current: 0, max: 0 }))).toBe(false);
  });

  it('triggers one stall away from the no-progress limit with the >=1 guard', () => {
    expect(isAutonomyNearLimit(running({ noProgress: 2, maxNoProgress: 3 }))).toBe(true);
    expect(isAutonomyNearLimit(running({ noProgress: 1, maxNoProgress: 3 }))).toBe(false);
    expect(isAutonomyNearLimit(running({ noProgress: 0, maxNoProgress: 3 }))).toBe(false);
    expect(isAutonomyNearLimit(running({ noProgress: 1, maxNoProgress: 1 }))).toBe(true);
    expect(isAutonomyNearLimit(running({ noProgress: 0, maxNoProgress: 1 }))).toBe(false);
    expect(isAutonomyNearLimit(running({ noProgress: 0, maxNoProgress: 0 }))).toBe(false);
  });

  it('combines the three signals and returns false when all are safe', () => {
    expect(isAutonomyNearLimit(running({ remainingMin: 11, current: 4, max: 50, noProgress: 0 }))).toBe(false);
    expect(isAutonomyNearLimit(running({ remainingMin: 11, current: 49, max: 50, noProgress: 0 }))).toBe(true);
  });

  it('uses the live remaining minutes override for the time threshold', () => {
    expect(isAutonomyNearLimit(running({ remainingMin: 12 }), 9)).toBe(true);
    expect(isAutonomyNearLimit(running({ remainingMin: 5 }), 15)).toBe(false);
    expect(isAutonomyNearLimit(running({ remainingMin: null }), 9)).toBe(true);
    expect(isAutonomyNearLimit(running({ remainingMin: null }), null)).toBe(false);
  });
});
