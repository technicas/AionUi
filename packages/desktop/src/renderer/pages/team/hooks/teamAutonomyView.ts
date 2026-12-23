/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  TeamAutonomyBudget,
  TeamAutonomyStateResponse,
  TeamAutonomyStopReason,
} from '@/common/types/team/teamTypes';

export type TeamAutonomyUiState = 'hidden' | 'pending_confirm' | 'paused' | 'stopped' | 'running';

export type TeamLongRunConfirmStatus = 'pending' | 'approved' | 'rejected' | 'expired';
export type TeamLongRunConfirmSubmitting = 'approve' | 'reject' | null;

/** Structural view of the confirm-card snapshot consumed by `deriveTeamAutonomyBarState`. */
export type TeamAutonomyConfirmSnapshot = {
  requestId: string;
  reason?: string;
  budget: TeamAutonomyBudget;
  status: TeamLongRunConfirmStatus;
  submitting: TeamLongRunConfirmSubmitting;
  error: boolean;
};

export type TeamAutonomyView =
  | { kind: 'hidden' }
  | { kind: 'pending_confirm'; requestId: string; reason?: string }
  | { kind: 'paused'; reason?: string; turnsUsed: number; maxTurns: number; budget: TeamAutonomyBudget }
  | { kind: 'stopped'; reason: TeamAutonomyStopReason | 'unknown'; budget: TeamAutonomyBudget; dismissKey: string }
  | {
      kind: 'running';
      current: number;
      max: number;
      remainingMin: number | null;
      noProgress: number;
      maxNoProgress: number;
      budget: TeamAutonomyBudget;
    };

/** Merged top status bar states (design P5-1168 §2.2): one entry for the whole long-running lifecycle. */
export type TeamAutonomyBarState =
  | { kind: 'hidden' }
  | {
      kind: 'pending';
      requestId: string;
      reason?: string;
      budget: TeamAutonomyBudget | null;
      submitting: TeamLongRunConfirmSubmitting;
      error: boolean;
    }
  | { kind: 'approved' }
  | { kind: 'rejected'; requestId: string; dismissKey: string }
  | { kind: 'expired'; requestId: string; dismissKey: string }
  | Extract<TeamAutonomyView, { kind: 'running' }>
  | Extract<TeamAutonomyView, { kind: 'paused' }>
  | Extract<TeamAutonomyView, { kind: 'stopped' }>;

/** In-memory dismiss key for the rejected / expired receipt bars. */
export const confirmDismissKey = (requestId: string, status: 'rejected' | 'expired'): string =>
  `confirm:${requestId}:${status}`;

/**
 * P5-1168 §2.2: derive the eight bar states from the autonomy view and the
 * confirm-card snapshot. Priority: pending → approved transition → running →
 * paused → rejected → expired → stopped → hidden. Pure.
 */
export function deriveTeamAutonomyBarState(
  view: TeamAutonomyView,
  card: TeamAutonomyConfirmSnapshot | null | undefined
): TeamAutonomyBarState {
  if (card?.status === 'pending') {
    return {
      kind: 'pending',
      requestId: card.requestId,
      ...(card.reason !== undefined ? { reason: card.reason } : {}),
      budget: card.budget,
      submitting: card.submitting,
      error: card.error,
    };
  }
  if (view.kind === 'pending_confirm') {
    return {
      kind: 'pending',
      requestId: view.requestId,
      ...(view.reason !== undefined ? { reason: view.reason } : {}),
      budget: null,
      submitting: null,
      error: false,
    };
  }
  if (card?.status === 'approved' && view.kind !== 'running') return { kind: 'approved' };
  if (view.kind === 'running') return view;
  if (view.kind === 'paused') return view;
  if (card?.status === 'rejected') {
    return { kind: 'rejected', requestId: card.requestId, dismissKey: confirmDismissKey(card.requestId, 'rejected') };
  }
  if (card?.status === 'expired') {
    return { kind: 'expired', requestId: card.requestId, dismissKey: confirmDismissKey(card.requestId, 'expired') };
  }
  if (view.kind === 'stopped') return view;
  return { kind: 'hidden' };
}

const TERMINAL_STOP_REASONS = [
  'goal_complete',
  'max_turns',
  'max_wall_clock',
  'no_progress',
  'error_terminal',
] as const;
const PAUSED_STOP_REASONS = ['user_stop', 'user_cancel'] as const;

/** Stop reasons that render the terminal notice bar (vs. paused/hidden). */
export type TeamAutonomyTerminalStopReason = (typeof TERMINAL_STOP_REASONS)[number];

export const isTeamAutonomyTerminalStopReason = (reason: string): reason is TeamAutonomyTerminalStopReason =>
  (TERMINAL_STOP_REASONS as readonly string[]).includes(reason);

/**
 * REQ-055 §7.1.2: derive the five UI states from the backend snapshot.
 * Priority order: no snapshot/sessionStopped → disabled → pending confirm →
 * paused → declined/terminal stop → running → idle (hidden). Pure; the
 * `remainingMin` value is computed against `Date.now()` and re-derived whenever
 * the snapshot changes (the bar refreshes its own countdown clock).
 */
export function deriveTeamAutonomyView(
  state: TeamAutonomyStateResponse | null | undefined,
  opts: { sessionStopped?: boolean } = {}
): TeamAutonomyView {
  // 0) no snapshot / session stopped (run-view `sessionStopped`) → hidden
  if (!state || opts.sessionStopped) return { kind: 'hidden' };
  // 1) feature disabled (effective value = global && team) → hidden (zero height)
  if (!state.enabled) return { kind: 'hidden' };
  // 2) awaiting long-running confirmation (beats paused)
  const pending =
    state.pending_long_running_request ??
    (state.pending_request_id ? { request_id: state.pending_request_id } : undefined);
  if (pending) {
    return {
      kind: 'pending_confirm',
      requestId: pending.request_id,
      reason: state.pending_long_running_request?.reason,
    };
  }
  // 3) paused (explicit Stop / cancel / PATCH paused=true; user_* stop reason also counts)
  const pauseReason = state.pause_reason ?? state.last_stop_reason;
  if (state.paused || (pauseReason && (PAUSED_STOP_REASONS as readonly string[]).includes(pauseReason))) {
    return {
      kind: 'paused',
      reason: pauseReason,
      turnsUsed: state.turns_used,
      maxTurns: state.budget.max_turns,
      budget: state.budget,
    };
  }
  // 4) terminal notice: terminal stop reasons → stopped; long_running_declined → hidden (feedback is on the bar receipt)
  if (state.last_stop_reason === 'long_running_declined') return { kind: 'hidden' };
  if (state.last_stop_reason) {
    const known = (TERMINAL_STOP_REASONS as readonly string[]).includes(state.last_stop_reason);
    return {
      kind: 'stopped',
      reason: known ? state.last_stop_reason : 'unknown',
      budget: state.budget,
      dismissKey: `${state.team_id}:${state.last_stop_reason}:${state.updated_at}`,
    };
  }
  // 5) running: turns used in this budget epoch or long-running mode armed
  if (state.turns_used > 0 || state.long_running_mode) {
    const remainingMin =
      typeof state.wall_clock_started_at === 'number' && Number.isFinite(state.wall_clock_started_at)
        ? Math.max(
            0,
            (state.wall_clock_started_at + state.budget.max_wall_clock_hours * 3_600_000 - Date.now()) / 60_000
          )
        : null;
    return {
      kind: 'running',
      current: state.turns_used,
      max: state.budget.max_turns,
      remainingMin,
      noProgress: state.no_progress_count,
      maxNoProgress: state.budget.max_no_progress,
      budget: state.budget,
    };
  }
  // 6) otherwise idle & not armed → hidden
  return { kind: 'hidden' };
}

/** Time unit labels resolved through i18n (`team.autonomy.unitHour / unitMinute`). */
export type TeamAutonomyTimeUnits = {
  hour: string;
  minute: string;
};

/**
 * Format a remaining-time duration in milliseconds (design §1.3):
 * `≤ 0` → `0分`; `< 60min` → `52分`; whole hours → `4小时`; otherwise `3小时 52分`.
 * Minutes round up so the last minute never shows `0分` early.
 * Returns `null` for missing/non-finite input (callers omit the detail).
 */
export const formatAutonomyRemainingMs = (
  remainingMs: number | null | undefined,
  units: TeamAutonomyTimeUnits
): string | null => {
  if (typeof remainingMs !== 'number' || !Number.isFinite(remainingMs)) return null;
  if (remainingMs <= 0) return `0${units.minute}`;
  const totalMinutes = Math.ceil(remainingMs / 60_000);
  if (totalMinutes < 60) return `${totalMinutes}${units.minute}`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (minutes === 0) return `${hours}${units.hour}`;
  return `${hours}${units.hour} ${minutes}${units.minute}`;
};

/** Format a whole-hour duration (used by `stoppedMaxDuration` and the confirm card budget). */
export const formatAutonomyHours = (hours: number | null | undefined, units: TeamAutonomyTimeUnits): string | null => {
  if (typeof hours !== 'number' || !Number.isFinite(hours)) return null;
  return `${hours}${units.hour}`;
};
