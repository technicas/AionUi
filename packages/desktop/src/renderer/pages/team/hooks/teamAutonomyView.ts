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

/** Stop reasons kept on the `off` view for display (`long_running_declined` is omitted). */
export type TeamAutonomyOffStopReason = Exclude<TeamAutonomyStopReason, 'long_running_declined'> | 'unknown';

export type TeamAutonomyView =
  | { kind: 'hidden' }
  | { kind: 'pending_confirm'; requestId: string; reason?: string }
  | {
      kind: 'off';
      teamId: string;
      lastStopReason?: TeamAutonomyOffStopReason;
      budget: TeamAutonomyBudget;
      dismissKey?: string;
    }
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
  | Extract<TeamAutonomyView, { kind: 'stopped' }>
  | Extract<TeamAutonomyView, { kind: 'off' }>;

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
  // P5-1600: the off entry sits below every long-running receipt (rejected/expired
  // feedback must still surface after a decision on an off team).
  if (view.kind === 'off') return view;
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

const isKnownOffStopReason = (reason: string): reason is TeamAutonomyOffStopReason =>
  (TERMINAL_STOP_REASONS as readonly string[]).includes(reason) ||
  (PAUSED_STOP_REASONS as readonly string[]).includes(reason);

/**
 * REQ-055 §7.1.2 + P5-1600: derive the UI states from the backend snapshot.
 * Priority order: no snapshot/sessionStopped → global switch off → pending
 * confirm → off (team not explicitly enabled) → paused → declined/terminal
 * stop → running → idle (hidden). Pure; the `remainingMin` value is computed
 * against `Date.now()` and re-derived whenever the snapshot changes.
 */
export function deriveTeamAutonomyView(
  state: TeamAutonomyStateResponse | null | undefined,
  opts: { sessionStopped?: boolean } = {}
): TeamAutonomyView {
  // 0) no snapshot / session stopped (run-view `sessionStopped`) → hidden
  if (!state || opts.sessionStopped) return { kind: 'hidden' };
  // 1) global auto-continue switch off → hidden (no entry at all). Missing means on.
  if (state.global_enabled === false) return { kind: 'hidden' };
  // 2) awaiting long-running confirmation (beats paused and off: a Lead "don't stop"
  //    request must surface even while the team is off)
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
  // 3) P5-1600: team not explicitly enabled → off entry with an enable action. The last
  //    stop reason is kept for display; long_running_declined is omitted (card feedback).
  if (!state.enabled) {
    const rawReason = state.last_stop_reason;
    if (!rawReason || rawReason === 'long_running_declined') {
      return { kind: 'off', teamId: state.team_id, budget: state.budget };
    }
    return {
      kind: 'off',
      teamId: state.team_id,
      lastStopReason: isKnownOffStopReason(rawReason) ? rawReason : 'unknown',
      budget: state.budget,
      dismissKey: `${state.team_id}:${rawReason}:${state.updated_at}`,
    };
  }
  // 4) paused (explicit Stop / cancel / PATCH paused=true; user_* stop reason also counts)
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
  // 5) running: engaged per backend is_engaged() — turns used, long-running mode armed,
  // or a wall-clock epoch already started (e.g. busy-deferral before the first turn).
  const wallStarted = typeof state.wall_clock_started_at === 'number' && Number.isFinite(state.wall_clock_started_at);
  if (state.turns_used > 0 || state.long_running_mode || wallStarted) {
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

/** Near-limit thresholds (P5-1297 / BUG-203): ≤10min left, ≤1 turn left (once started), or one stall away from no-progress stop. */
export const AUTONOMY_NEAR_LIMIT_MINUTES = 10;
export const AUTONOMY_NEAR_LIMIT_TURNS_LEFT = 1;

/**
 * Whether a running autonomy view is close to any budget limit.
 * `remainingMin` defaults to the snapshot on the view; the status pill passes
 * the live countdown ((deadlineAt - now) / 60_000) so the time threshold flips
 * together with the visible remaining text on 30s ticks (P5-1374).
 */
export const isAutonomyNearLimit = (
  view: Extract<TeamAutonomyView, { kind: 'running' }>,
  remainingMin: number | null = view.remainingMin
): boolean => {
  if (remainingMin !== null && remainingMin <= AUTONOMY_NEAR_LIMIT_MINUTES) return true;
  if (view.max > 0 && view.current > 0 && view.max - view.current <= AUTONOMY_NEAR_LIMIT_TURNS_LEFT) return true;
  if (view.maxNoProgress > 0 && view.noProgress >= 1 && view.noProgress >= view.maxNoProgress - 1) return true;
  return false;
};

/** Shared with the solo conversation Goal UI (re-exported for existing team imports). */
export type { TeamAutonomyTimeUnits } from '@/common/utils/autonomyTime';
export { formatAutonomyElapsedMs, formatAutonomyHours, formatAutonomyRemainingMs } from '@/common/utils/autonomyTime';
