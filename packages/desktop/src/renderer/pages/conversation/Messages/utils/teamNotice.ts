/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * P5-1390 / P5-1400: structured `team_notice` metadata for team_system messages.
 *
 * The backend adds an additive `team_notice` object to the message content while
 * keeping the original text in `content` as a readable fallback. Parsing here is
 * strict: any malformed or unknown payload returns null so MessageText falls
 * back to the legacy text bubble instead of rendering a half template.
 */

export const LONG_RUN_GUIDANCE_KIND = 'long_running_guidance';

export type TeamLongRunGuidanceBudget = {
  max_turns: number;
  max_wall_clock_hours: number;
  max_no_progress: number;
};

export type TeamLongRunGuidanceNotice = {
  kind: typeof LONG_RUN_GUIDANCE_KIND;
  decision: 'approved' | 'declined';
  budget?: TeamLongRunGuidanceBudget;
  decided_at?: number;
  deadline_at?: number;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * Parse a `team_notice` payload for the long-running guidance notice.
 * Returns null for unknown kinds, unknown decisions, and approved payloads that
 * lack a complete budget or a positive deadline.
 */
export const parseTeamLongRunGuidance = (raw: unknown): TeamLongRunGuidanceNotice | null => {
  if (!isRecord(raw) || raw.kind !== LONG_RUN_GUIDANCE_KIND) return null;
  if (raw.decision !== 'approved' && raw.decision !== 'declined') return null;
  const notice: TeamLongRunGuidanceNotice = { kind: LONG_RUN_GUIDANCE_KIND, decision: raw.decision };
  if (isFiniteNumber(raw.decided_at)) notice.decided_at = raw.decided_at;
  if (raw.decision === 'approved') {
    const budget = isRecord(raw.budget) ? raw.budget : null;
    const maxTurns = budget?.max_turns;
    const maxHours = budget?.max_wall_clock_hours;
    const maxNoProgress = budget?.max_no_progress;
    if (
      !isFiniteNumber(maxTurns) ||
      !isFiniteNumber(maxHours) ||
      !isFiniteNumber(maxNoProgress) ||
      !isFiniteNumber(raw.deadline_at) ||
      raw.deadline_at <= 0
    ) {
      return null;
    }
    notice.budget = {
      max_turns: maxTurns,
      max_wall_clock_hours: maxHours,
      max_no_progress: maxNoProgress,
    };
    notice.deadline_at = raw.deadline_at;
  }
  return notice;
};

const padTwo = (value: number) => value.toString().padStart(2, '0');

/**
 * Format an absolute deadline in the local timezone: same year as `nowMs` →
 * `MM-DD HH:mm`, a different year → `YYYY-MM-DD HH:mm`. Invalid or non-positive
 * input returns an empty string so callers omit the segment.
 */
export const formatNoticeDeadline = (ms: number, nowMs: number = Date.now()): string => {
  if (!isFiniteNumber(ms) || ms <= 0) return '';
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date(nowMs);
  const day = `${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}`;
  const time = `${padTwo(date.getHours())}:${padTwo(date.getMinutes())}`;
  if (date.getFullYear() !== now.getFullYear()) {
    return `${date.getFullYear()}-${day} ${time}`;
  }
  return `${day} ${time}`;
};
