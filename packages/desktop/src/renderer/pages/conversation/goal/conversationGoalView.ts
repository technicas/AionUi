/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { isBackendHttpError } from '@/common/adapter/httpBridge';
import {
  GOAL_ERROR_INVALID_INPUT,
  GOAL_ERROR_INVALID_STATE,
  GOAL_ERROR_NOT_FOUND,
  GOAL_ERROR_UNSUPPORTED_CONVERSATION,
  type ConversationGoalDto,
} from '@/common/types/conversation/goalTypes';
import {
  formatAutonomyHours,
  formatAutonomyRemainingMs,
  type TeamAutonomyTimeUnits,
} from '@/common/utils/autonomyTime';
import type { TFunction } from 'i18next';

/** UI states derived from the Goal snapshot (P5-1215 §3). */
export type ConversationGoalUiState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'empty' }
  | { kind: 'collapsed'; goal: ConversationGoalDto }
  | { kind: 'active'; goal: ConversationGoalDto }
  | { kind: 'paused'; goal: ConversationGoalDto }
  | { kind: 'completed'; goal: ConversationGoalDto }
  | { kind: 'stopped'; goal: ConversationGoalDto };

export type ConversationGoalUiStateInput = {
  supported: boolean;
  loading: boolean;
  error: boolean;
  goal: ConversationGoalDto | null;
  dismissedKeys: ReadonlySet<string>;
};

const isTerminalStatus = (goal: ConversationGoalDto): boolean =>
  goal.status === 'completed' || goal.status === 'stopped';

/** In-memory collapse key for terminal goals (new epoch → naturally invalidated). */
export const goalDismissKey = (goal: ConversationGoalDto): string =>
  `goal:${goal.conversation_id}:${goal.epoch}:${goal.status}`;

/**
 * F2 epoch guard (P5-1829): true when a goal event names an epoch other than the displayed goal's epoch
 * (an older or a newer budget cycle). Both sides must be known (> 0): a missing / 0 event epoch (pre-epoch
 * frames) or an unknown displayed epoch never counts as stale, so those events keep the legacy behaviour.
 */
export const isStaleGoalEventEpoch = (eventEpoch: number | undefined, currentEpoch: number | undefined): boolean =>
  typeof eventEpoch === 'number' &&
  eventEpoch > 0 &&
  typeof currentEpoch === 'number' &&
  currentEpoch > 0 &&
  eventEpoch !== currentEpoch;

/**
 * Derive the UI state from the single Goal DTO. Unsupported conversations and
 * initial loading/failed reads map to non-rendered states (no placeholder pill).
 */
export function deriveConversationGoalUiState(input: ConversationGoalUiStateInput): ConversationGoalUiState {
  const { supported, loading, error, goal, dismissedKeys } = input;
  if (!supported) return { kind: 'error' };
  if (loading) return { kind: 'loading' };
  if (error && !goal) return { kind: 'error' };
  if (!goal) return { kind: 'empty' };
  if (isTerminalStatus(goal) && dismissedKeys.has(goalDismissKey(goal))) {
    return { kind: 'collapsed', goal };
  }
  if (goal.status === 'active') return { kind: 'active', goal };
  if (goal.status === 'paused') return { kind: 'paused', goal };
  if (goal.status === 'completed') return { kind: 'completed', goal };
  return { kind: 'stopped', goal };
}

/** Remaining wall-clock budget in ms; `null` unless active/paused with a start timestamp. */
export const goalRemainingMs = (goal: ConversationGoalDto | null | undefined, now: number): number | null => {
  if (!goal) return null;
  if (goal.status !== 'active' && goal.status !== 'paused') return null;
  const started = goal.wall_clock_started_at;
  if (typeof started !== 'number' || !Number.isFinite(started)) return null;
  const budgetHours = goal.budget?.max_wall_clock_hours;
  if (typeof budgetHours !== 'number' || !Number.isFinite(budgetHours) || budgetHours <= 0) return null;
  return started + budgetHours * 3_600_000 - now;
};

// ── Error mapping ──────────────────────────────────────────────────────────
export type GoalErrorKind = 'invalid-input' | 'unsupported' | 'invalid-state' | 'not-found' | 'generic';
export type GoalActionKind = 'stop' | 'resume' | 'delete';

export const GOAL_ERROR_MESSAGE_KEYS = {
  'invalid-input': 'conversation.goal.errorInvalidInput',
  unsupported: 'conversation.goal.errorUnsupported',
  'invalid-state': 'conversation.goal.errorInvalidState',
  'not-found': 'conversation.goal.errorNotFound',
  generic: 'conversation.goal.errorGeneric',
} as const;

export const resolveGoalErrorKind = (error: unknown): GoalErrorKind => {
  const code = isBackendHttpError(error) ? error.code : '';
  if (code === GOAL_ERROR_INVALID_INPUT) return 'invalid-input';
  if (code === GOAL_ERROR_UNSUPPORTED_CONVERSATION) return 'unsupported';
  if (code === GOAL_ERROR_INVALID_STATE) return 'invalid-state';
  if (code === GOAL_ERROR_NOT_FOUND) return 'not-found';
  return 'generic';
};

export const goalErrorKey = (kind: GoalErrorKind): string => GOAL_ERROR_MESSAGE_KEYS[kind];

export const goalActionErrorKey = (kind: GoalErrorKind, action: GoalActionKind): string => {
  if (kind !== 'generic') return GOAL_ERROR_MESSAGE_KEYS[kind];
  if (action === 'stop') return 'conversation.goal.stopFailed';
  if (action === 'resume') return 'conversation.goal.resumeFailed';
  return 'conversation.goal.deleteFailed';
};

// ── Text derivation ────────────────────────────────────────────────────────
export const deriveGoalPillLabel = (t: TFunction, goal: ConversationGoalDto): string => {
  if (goal.status === 'active') {
    return goal.turns_used > 0 && goal.budget.max_turns > 0
      ? t('conversation.goal.pillActive', { current: goal.turns_used, max: goal.budget.max_turns })
      : t('conversation.goal.pillActiveIdle');
  }
  if (goal.status === 'paused') return t('conversation.goal.paused');
  if (goal.status === 'completed') return t('conversation.goal.completed');
  return t('conversation.goal.stoppedGeneric');
};

export const deriveGoalStoppedTitle = (
  t: TFunction,
  goal: ConversationGoalDto,
  units: TeamAutonomyTimeUnits
): string => {
  switch (goal.last_stop_reason) {
    case 'max_turns':
      return t('conversation.goal.stoppedMaxTurns', { max: goal.budget.max_turns });
    case 'max_wall_clock':
      return t('conversation.goal.stoppedMaxDuration', {
        duration: formatAutonomyHours(goal.budget.max_wall_clock_hours, units) ?? '',
      });
    case 'no_progress':
      return t('conversation.goal.stoppedNoProgress', { max: goal.budget.max_no_progress });
    case 'error_terminal':
      return t('conversation.goal.stoppedError');
    default:
      return t('conversation.goal.stoppedGeneric');
  }
};

export const deriveGoalPausedDetail = (t: TFunction, goal: ConversationGoalDto): string | null => {
  if (goal.status !== 'paused') return null;
  const reason = goal.pause_reason ?? goal.last_stop_reason;
  const reasonText =
    reason === 'user_stop'
      ? t('conversation.goal.pausedReasonUserStop')
      : reason === 'user_cancel'
        ? t('conversation.goal.pausedReasonUserCancel')
        : null;
  return [reasonText, t('conversation.goal.pausedHint')].filter(Boolean).join(' · ');
};

export const deriveGoalPopTitle = (t: TFunction, goal: ConversationGoalDto, units: TeamAutonomyTimeUnits): string => {
  if (goal.status === 'active') return deriveGoalPillLabel(t, goal);
  if (goal.status === 'paused') return t('conversation.goal.paused');
  if (goal.status === 'completed') return t('conversation.goal.completed');
  return deriveGoalStoppedTitle(t, goal, units);
};

export const deriveGoalBudgetSummary = (
  t: TFunction,
  goal: ConversationGoalDto,
  units: TeamAutonomyTimeUnits
): string | null => {
  const budget = goal.budget;
  if (budget.max_turns <= 0 || budget.max_no_progress <= 0) return null;
  if (!(budget.max_wall_clock_hours > 0)) return null;
  const duration = formatAutonomyHours(budget.max_wall_clock_hours, units);
  if (!duration) return null;
  return t('conversation.goal.budgetSummary', {
    maxTurns: budget.max_turns,
    duration,
    maxNoProgress: budget.max_no_progress,
  });
};

export const deriveGoalFullText = (t: TFunction, goal: ConversationGoalDto): string => {
  const label = deriveGoalPillLabel(t, goal);
  const detail = deriveGoalPausedDetail(t, goal);
  return detail ? `${label} · ${detail}` : label;
};

export const deriveGoalAnnounceText = (t: TFunction, goal: ConversationGoalDto, units: TeamAutonomyTimeUnits): string =>
  [deriveGoalFullText(t, goal), deriveGoalBudgetSummary(t, goal, units)].filter(Boolean).join(' · ');

export const deriveGoalPillTitle = (t: TFunction, goal: ConversationGoalDto, units: TeamAutonomyTimeUnits): string => {
  const full = deriveGoalFullText(t, goal);
  const summary = deriveGoalBudgetSummary(t, goal, units);
  return summary ? `${full} · ${summary}` : full;
};

export type GoalBudgetChip = {
  key: 'turns' | 'time' | 'no-progress';
  testId: string;
  value: string;
  title: string;
};

/** Popover budget chips (active/paused: remaining+progress; terminal: turns+no-progress). */
export const deriveGoalBudgetChips = (
  t: TFunction,
  goal: ConversationGoalDto,
  units: TeamAutonomyTimeUnits,
  now: number
): GoalBudgetChip[] => {
  const chips: GoalBudgetChip[] = [];
  const budget = goal.budget;
  const maxTurns = budget.max_turns;
  const maxNoProgress = budget.max_no_progress;
  const duration =
    maxTurns > 0 && budget.max_wall_clock_hours > 0
      ? (formatAutonomyHours(budget.max_wall_clock_hours, units) ?? '')
      : '';
  const remaining = goalRemainingMs(goal, now);
  const remainingText = remaining !== null ? formatAutonomyRemainingMs(remaining, units) : null;
  const isOpen = goal.status === 'active' || goal.status === 'paused';

  if (isOpen && goal.status === 'paused' && maxTurns > 0) {
    chips.push({
      key: 'turns',
      testId: 'goal-budget-turns',
      value: `${goal.turns_used}/${maxTurns}`,
      title: t('conversation.goal.budgetTurnsProgress', { count: goal.turns_used, max: maxTurns }),
    });
  }
  if (isOpen && remainingText) {
    chips.push({
      key: 'time',
      testId: 'goal-budget-time',
      value: remainingText,
      title: t('conversation.goal.budgetTimeRemaining', { time: remainingText, duration }),
    });
  }
  if (!isOpen && maxTurns > 0) {
    chips.push({
      key: 'turns',
      testId: 'goal-budget-turns',
      value: `${goal.turns_used}/${maxTurns}`,
      title: t('conversation.goal.budgetTurnsProgress', { count: goal.turns_used, max: maxTurns }),
    });
  }
  if (goal.no_progress_count >= 1 && maxNoProgress > 0) {
    chips.push({
      key: 'no-progress',
      testId: 'goal-budget-no-progress',
      value: `${goal.no_progress_count}/${maxNoProgress}`,
      title: t('conversation.goal.budgetNoProgressProgress', {
        count: goal.no_progress_count,
        max: maxNoProgress,
      }),
    });
  }
  return chips;
};
