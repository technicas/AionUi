import { describe, expect, it, vi } from 'vitest';
import type { TFunction } from 'i18next';
import { BackendHttpError } from '@/common/adapter/httpBridge';
import type { ConversationGoalDto } from '@/common/types/conversation/goalTypes';
import {
  deriveConversationGoalUiState,
  deriveGoalAnnounceText,
  deriveGoalBudgetChips,
  deriveGoalBudgetSummary,
  deriveGoalFullText,
  deriveGoalPausedDetail,
  deriveGoalPillLabel,
  deriveGoalPillTitle,
  deriveGoalPopTitle,
  deriveGoalStoppedTitle,
  goalActionErrorKey,
  goalDismissKey,
  goalErrorKey,
  goalRemainingMs,
  isStaleGoalEventEpoch,
  resolveGoalErrorKind,
} from '@/renderer/pages/conversation/goal/conversationGoalView';

const t = ((key: string, params?: Record<string, unknown>) =>
  params
    ? `${key}(${Object.entries(params)
        .map(([k, v]) => `${k}=${String(v)}`)
        .join(',')})`
    : key) as TFunction;

const units = { hour: '小时', minute: '分' };
const budget = { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 };

const makeGoal = (overrides: Partial<ConversationGoalDto> = {}): ConversationGoalDto => ({
  conversation_id: 'conv-1',
  text: 'Ship the goal feature',
  status: 'active',
  turns_used: 2,
  no_progress_count: 0,
  budget,
  epoch: 3,
  created_at: 1000,
  updated_at: 2000,
  ...overrides,
});

const httpError = (status: number, code: string) =>
  new BackendHttpError({ method: 'GET', path: '/api/conversations/c/goal', status, body: { code, error: 'x' } });

describe('deriveConversationGoalUiState', () => {
  const base = { supported: true, loading: false, error: false, goal: null, dismissedKeys: new Set<string>() };

  it('hides unsupported, loading and failed initial reads', () => {
    expect(deriveConversationGoalUiState({ ...base, supported: false })).toEqual({ kind: 'error' });
    expect(deriveConversationGoalUiState({ ...base, supported: false, goal: makeGoal() })).toEqual({ kind: 'error' });
    expect(deriveConversationGoalUiState({ ...base, loading: true })).toEqual({ kind: 'loading' });
    expect(deriveConversationGoalUiState({ ...base, error: true })).toEqual({ kind: 'error' });
    // A cached goal wins over a transient refresh error.
    expect(deriveConversationGoalUiState({ ...base, error: true, goal: makeGoal() })).toEqual({
      kind: 'active',
      goal: makeGoal(),
    });
  });

  it('maps empty and the four statuses', () => {
    expect(deriveConversationGoalUiState(base)).toEqual({ kind: 'empty' });
    for (const status of ['active', 'paused', 'completed', 'stopped'] as const) {
      const goal = makeGoal({ status });
      expect(deriveConversationGoalUiState({ ...base, goal })).toEqual({ kind: status, goal });
    }
  });

  it('collapses dismissed terminal goals only, keyed by conversation/epoch/status', () => {
    const completed = makeGoal({ status: 'completed' });
    const stopped = makeGoal({ status: 'stopped', last_stop_reason: 'max_turns' });
    expect(goalDismissKey(completed)).toBe('goal:conv-1:3:completed');
    expect(goalDismissKey(stopped)).toBe('goal:conv-1:3:stopped');

    const dismissed = new Set([goalDismissKey(completed)]);
    expect(deriveConversationGoalUiState({ ...base, goal: completed, dismissedKeys: dismissed })).toEqual({
      kind: 'collapsed',
      goal: completed,
    });
    expect(deriveConversationGoalUiState({ ...base, goal: stopped, dismissedKeys: dismissed })).toEqual({
      kind: 'stopped',
      goal: stopped,
    });
    // New epoch naturally invalidates the dismissed key.
    const nextEpoch = { ...completed, epoch: 4 };
    expect(deriveConversationGoalUiState({ ...base, goal: nextEpoch, dismissedKeys: dismissed })).toEqual({
      kind: 'completed',
      goal: nextEpoch,
    });
    // Non-terminal states are never collapsed.
    const active = makeGoal({ status: 'active' });
    expect(
      deriveConversationGoalUiState({ ...base, goal: active, dismissedKeys: new Set([goalDismissKey(active)]) })
    ).toEqual({ kind: 'active', goal: active });
  });
});

describe('goalRemainingMs', () => {
  const NOW = 1_800_000_000_000;

  it('returns remaining wall-clock time only for active/paused with a start timestamp', () => {
    const active = makeGoal({ wall_clock_started_at: NOW - 8 * 60_000 });
    expect(goalRemainingMs(active, NOW)).toBe((4 * 60 - 8) * 60_000);
    expect(goalRemainingMs({ ...active, status: 'paused' }, NOW)).toBe((4 * 60 - 8) * 60_000);
    expect(goalRemainingMs({ ...active, status: 'completed' }, NOW)).toBeNull();
    expect(goalRemainingMs({ ...active, status: 'stopped' }, NOW)).toBeNull();
    expect(goalRemainingMs({ ...active, wall_clock_started_at: undefined }, NOW)).toBeNull();
    expect(goalRemainingMs({ ...active, budget: { ...budget, max_wall_clock_hours: 0 } }, NOW)).toBeNull();
    expect(goalRemainingMs(null, NOW)).toBeNull();
  });

  it('clamps to zero once the deadline has passed', () => {
    const expired = makeGoal({ wall_clock_started_at: NOW - 5 * 3_600_000 });
    expect(goalRemainingMs(expired, NOW)).toBe(-3_600_000);
    const chips = deriveGoalBudgetChips(t, expired, units, NOW);
    expect(chips.find((chip) => chip.key === 'time')?.value).toBe('0分');
  });
});

describe('goal error mapping', () => {
  it('maps backend codes and falls back to generic', () => {
    expect(resolveGoalErrorKind(httpError(400, 'GOAL_INVALID_INPUT'))).toBe('invalid-input');
    expect(resolveGoalErrorKind(httpError(409, 'GOAL_UNSUPPORTED_CONVERSATION'))).toBe('unsupported');
    expect(resolveGoalErrorKind(httpError(409, 'GOAL_INVALID_STATE'))).toBe('invalid-state');
    expect(resolveGoalErrorKind(httpError(404, 'GOAL_NOT_FOUND'))).toBe('not-found');
    expect(resolveGoalErrorKind(httpError(500, 'OTHER'))).toBe('generic');
    expect(resolveGoalErrorKind(new Error('network'))).toBe('generic');
    expect(goalErrorKey('unsupported')).toBe('conversation.goal.errorUnsupported');
    expect(goalActionErrorKey('generic', 'stop')).toBe('conversation.goal.stopFailed');
    expect(goalActionErrorKey('generic', 'resume')).toBe('conversation.goal.resumeFailed');
    expect(goalActionErrorKey('generic', 'delete')).toBe('conversation.goal.deleteFailed');
    expect(goalActionErrorKey('not-found', 'delete')).toBe('conversation.goal.errorNotFound');
  });
});

describe('goal text derivation', () => {
  it('derives pill labels per status and idle fallbacks', () => {
    expect(deriveGoalPillLabel(t, makeGoal())).toBe('conversation.goal.pillActive(current=2,max=50)');
    expect(deriveGoalPillLabel(t, makeGoal({ turns_used: 0 }))).toBe('conversation.goal.pillActiveIdle');
    expect(deriveGoalPillLabel(t, makeGoal({ budget: { ...budget, max_turns: 0 } }))).toBe(
      'conversation.goal.pillActiveIdle'
    );
    expect(deriveGoalPillLabel(t, makeGoal({ status: 'paused' }))).toBe('conversation.goal.paused');
    expect(deriveGoalPillLabel(t, makeGoal({ status: 'completed' }))).toBe('conversation.goal.completed');
    expect(deriveGoalPillLabel(t, makeGoal({ status: 'stopped' }))).toBe('conversation.goal.stoppedGeneric');
  });

  it('derives stopped titles and paused details', () => {
    expect(deriveGoalStoppedTitle(t, makeGoal({ status: 'stopped', last_stop_reason: 'max_turns' }), units)).toBe(
      'conversation.goal.stoppedMaxTurns(max=50)'
    );
    expect(deriveGoalStoppedTitle(t, makeGoal({ status: 'stopped', last_stop_reason: 'max_wall_clock' }), units)).toBe(
      'conversation.goal.stoppedMaxDuration(duration=4小时)'
    );
    expect(deriveGoalStoppedTitle(t, makeGoal({ status: 'stopped', last_stop_reason: 'no_progress' }), units)).toBe(
      'conversation.goal.stoppedNoProgress(max=3)'
    );
    expect(deriveGoalStoppedTitle(t, makeGoal({ status: 'stopped', last_stop_reason: 'error_terminal' }), units)).toBe(
      'conversation.goal.stoppedError'
    );
    expect(deriveGoalStoppedTitle(t, makeGoal({ status: 'stopped' }), units)).toBe('conversation.goal.stoppedGeneric');

    expect(deriveGoalPausedDetail(t, makeGoal({ status: 'paused', pause_reason: 'user_stop' }))).toBe(
      'conversation.goal.pausedReasonUserStop · conversation.goal.pausedHint'
    );
    expect(deriveGoalPausedDetail(t, makeGoal({ status: 'paused', pause_reason: 'user_cancel' }))).toBe(
      'conversation.goal.pausedReasonUserCancel · conversation.goal.pausedHint'
    );
    expect(deriveGoalPausedDetail(t, makeGoal({ status: 'paused' }))).toBe('conversation.goal.pausedHint');
    expect(deriveGoalPausedDetail(t, makeGoal({ status: 'active' }))).toBeNull();
  });

  it('derives popover titles, summary, full text and announcements', () => {
    const active = makeGoal();
    expect(deriveGoalPopTitle(t, active, units)).toBe('conversation.goal.pillActive(current=2,max=50)');
    expect(deriveGoalPopTitle(t, makeGoal({ status: 'paused' }), units)).toBe('conversation.goal.paused');
    expect(deriveGoalPopTitle(t, makeGoal({ status: 'completed' }), units)).toBe('conversation.goal.completed');
    expect(deriveGoalPopTitle(t, makeGoal({ status: 'stopped', last_stop_reason: 'no_progress' }), units)).toBe(
      'conversation.goal.stoppedNoProgress(max=3)'
    );
    expect(deriveGoalBudgetSummary(t, active, units)).toBe(
      'conversation.goal.budgetSummary(maxTurns=50,duration=4小时,maxNoProgress=3)'
    );
    expect(deriveGoalBudgetSummary(t, makeGoal({ budget: { ...budget, max_turns: 0 } }), units)).toBeNull();
    const paused = makeGoal({ status: 'paused', pause_reason: 'user_stop' });
    expect(deriveGoalFullText(t, paused)).toBe(
      'conversation.goal.paused · conversation.goal.pausedReasonUserStop · conversation.goal.pausedHint'
    );
    expect(deriveGoalAnnounceText(t, active, units)).toBe(
      'conversation.goal.pillActive(current=2,max=50) · conversation.goal.budgetSummary(maxTurns=50,duration=4小时,maxNoProgress=3)'
    );
    expect(deriveGoalPillTitle(t, active, units)).toBe(
      'conversation.goal.pillActive(current=2,max=50) · conversation.goal.budgetSummary(maxTurns=50,duration=4小时,maxNoProgress=3)'
    );
  });
});

describe('deriveGoalBudgetChips', () => {
  const NOW = 1_800_000_000_000;

  it('active: remaining time and no-progress only', () => {
    const goal = makeGoal({ wall_clock_started_at: NOW - 8 * 60_000, no_progress_count: 1 });
    const chips = deriveGoalBudgetChips(t, goal, units, NOW);
    expect(chips.map((chip) => chip.key)).toEqual(['time', 'no-progress']);
    expect(chips[0]).toMatchObject({
      testId: 'goal-budget-time',
      value: '3小时 52分',
      title: 'conversation.goal.budgetTimeRemaining(time=3小时 52分,duration=4小时)',
    });
    expect(chips[1]).toMatchObject({
      testId: 'goal-budget-no-progress',
      value: '1/3',
      title: 'conversation.goal.budgetNoProgressProgress(count=1,max=3)',
    });
  });

  it('active: omits time without a start timestamp and no-progress at zero', () => {
    expect(deriveGoalBudgetChips(t, makeGoal({ no_progress_count: 0 }), units, NOW)).toEqual([]);
  });

  it('paused: turns, optional time, and no-progress progress', () => {
    const goal = makeGoal({
      status: 'paused',
      turns_used: 4,
      wall_clock_started_at: NOW - 60_000,
      no_progress_count: 2,
    });
    const chips = deriveGoalBudgetChips(t, goal, units, NOW);
    expect(chips.map((chip) => chip.key)).toEqual(['turns', 'time', 'no-progress']);
    expect(chips[0]).toMatchObject({
      testId: 'goal-budget-turns',
      value: '4/50',
      title: 'conversation.goal.budgetTurnsProgress(count=4,max=50)',
    });
    expect(chips[2]).toMatchObject({ value: '2/3' });

    const withoutStart = deriveGoalBudgetChips(
      t,
      makeGoal({ status: 'paused', turns_used: 4, no_progress_count: 0 }),
      units,
      NOW
    );
    expect(withoutStart.map((chip) => chip.key)).toEqual(['turns']);
  });

  it('terminal: turns and no-progress progress without time', () => {
    const completed = makeGoal({ status: 'completed', turns_used: 7, no_progress_count: 1 });
    const chips = deriveGoalBudgetChips(t, completed, units, NOW);
    expect(chips.map((chip) => chip.key)).toEqual(['turns', 'no-progress']);
    expect(chips[0]).toMatchObject({ value: '7/50' });
    expect(chips[1]).toMatchObject({ value: '1/3' });

    expect(
      deriveGoalBudgetChips(t, makeGoal({ status: 'stopped', turns_used: 0, no_progress_count: 0 }), units, NOW)
    ).toEqual([expect.objectContaining({ key: 'turns', value: '0/50' })]);
  });
});

describe('goal pure helpers do not throw on dirty budgets', () => {
  it('handles missing budget fields', () => {
    const dirty = makeGoal({ budget: { max_turns: -1, max_wall_clock_hours: Number.NaN, max_no_progress: 0 } });
    expect(deriveGoalBudgetSummary(t, dirty, units)).toBeNull();
    expect(deriveGoalBudgetChips(t, dirty, units, Date.now())).toEqual([]);
    expect(vi.isMockFunction(vi.fn())).toBe(true);
  });
});

describe('isStaleGoalEventEpoch (F2 epoch guard)', () => {
  it('flags only events whose epoch is known (> 0) and differs from a known displayed epoch', () => {
    const cases: Array<[number | undefined, number | undefined, boolean]> = [
      [undefined, 2, false],
      [0, 2, false],
      [2, 2, false],
      [1, 2, true],
      [3, 2, true],
      [1, undefined, false],
      [1, 0, false],
    ];
    for (const [eventEpoch, currentEpoch, expected] of cases) {
      expect(isStaleGoalEventEpoch(eventEpoch, currentEpoch), `(${String(eventEpoch)}, ${String(currentEpoch)})`).toBe(
        expected
      );
    }
  });
});
