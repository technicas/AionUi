/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TurnActivity } from '@/common/chat/turnActivity';
import { elapsedMs as computeActivityElapsedMs, isTerminalStatus } from '@/common/chat/turnActivity';
import { useEffect, useState } from 'react';

/** Elapsed seconds are only shown once a turn has been active at least 5s. */
export const TURN_ACTIVITY_TIMER_THRESHOLD_MS = 5000;

/** Running turns re-render the elapsed label once per second. */
export const TURN_ACTIVITY_TICK_MS = 1000;

const isDocumentHidden = (): boolean => {
  if (typeof document === 'undefined') return false;
  return document.hidden === true || document.visibilityState === 'hidden';
};

/** Pure elapsed resolver used by tests and the hook. */
export const computeTurnElapsedMs = (startedAtMs: number, endedAtMs: number | undefined, now: number): number => {
  if (typeof endedAtMs === 'number' && Number.isFinite(endedAtMs)) {
    return Math.max(0, endedAtMs - startedAtMs);
  }
  return Math.max(0, now - startedAtMs);
};

/**
 * Live elapsed time for one turn.
 *
 * - 1s tick while visible and running.
 * - Paused while `document.hidden`; recomputed from the absolute start when
 *   the tab becomes visible again (never accumulates hidden time).
 * - Stops at `endedAtMs` once the turn reaches a terminal state.
 */
export function useTurnElapsed(startedAtMs: number, endedAtMs?: number): number {
  const terminal = typeof endedAtMs === 'number' && Number.isFinite(endedAtMs);
  const [now, setNow] = useState<number>(() => {
    if (terminal) return endedAtMs;
    return isDocumentHidden() ? startedAtMs : Date.now();
  });

  useEffect(() => {
    if (terminal) {
      setNow(endedAtMs);
      return;
    }

    if (!isDocumentHidden()) {
      setNow(Date.now());
    }

    const tick = () => {
      if (isDocumentHidden()) return;
      setNow(Date.now());
    };

    const handleVisibility = () => {
      if (!isDocumentHidden()) {
        // Recompute from the absolute origin instead of accumulating ticks.
        setNow(Date.now());
      }
    };

    const timer = window.setInterval(tick, TURN_ACTIVITY_TICK_MS);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      window.clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [startedAtMs, endedAtMs, terminal]);

  if (terminal) {
    return computeTurnElapsedMs(startedAtMs, endedAtMs, endedAtMs);
  }
  return computeTurnElapsedMs(startedAtMs, undefined, now);
}

/**
 * Elapsed time for a TurnActivity: terminal activities read `ended_at_ms`
 * (stopped clock); running ones tick from the absolute start.
 */
export function useTurnActivityElapsed(activity: TurnActivity): number {
  const terminal = isTerminalStatus(activity.status);
  const endedAt = terminal
    ? (activity.ended_at_ms ?? activity.started_at_ms + (activity.header.elapsed_ms ?? 0))
    : undefined;
  const liveElapsed = useTurnElapsed(activity.started_at_ms, endedAt);
  if (terminal) return liveElapsed;
  return computeActivityElapsedMs(activity, activity.started_at_ms + liveElapsed);
}

/**
 * Running turns only show elapsed seconds after 5s; terminal turns always show
 * their stopped duration (including WorkedFor completions under 5s).
 */
export const shouldShowTurnElapsed = (elapsedMs: number, terminal = false): boolean => {
  if (!Number.isFinite(elapsedMs)) return false;
  return terminal || elapsedMs >= TURN_ACTIVITY_TIMER_THRESHOLD_MS;
};
