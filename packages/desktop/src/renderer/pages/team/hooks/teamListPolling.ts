/**
 * Adaptive refresh for the team list shown in the sider.
 *
 * BUG-086: a CLI-initiated (orphan) turn makes a team member working, but the
 * backend emits no team broadcast for it; list_teams/get_team do report the
 * effective status. Without polling, the list snapshot stays idle forever and
 * the sider spinner never appears. Poll at a slow idle cadence (to discover a
 * turn that started) and speed up while a member is working (to notice it end).
 */

import type { TTeam } from '@/common/types/team/teamTypes';
import { useEffect } from 'react';

/** Idle cadence: how soon an orphan turn can be discovered. */
export const TEAM_LIST_IDLE_POLL_MS = 30_000;
/** Working cadence: how soon the spinner clears after the turn ends. */
export const TEAM_LIST_WORKING_POLL_MS = 3_000;

/** A "working" snapshot member is normalised to `active` by the team mapper. */
export const teamHasWorkingMember = (team: TTeam): boolean =>
  (team.assistants ?? []).some((assistant) => assistant.status === 'active');

export const teamListPollInterval = (hasWorkingMember: boolean): number =>
  hasWorkingMember ? TEAM_LIST_WORKING_POLL_MS : TEAM_LIST_IDLE_POLL_MS;

/**
 * Revalidate the team list on an adaptive timer. Hidden windows skip the fetch
 * but keep the cadence, so a backgrounded app costs nothing network-wise.
 */
export function useAdaptiveTeamListPolling(hasWorkingMember: boolean, mutate: () => Promise<unknown>): void {
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const isHidden = (): boolean => typeof document !== 'undefined' && document.hidden;
    const clearTimer = (): void => {
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
    };
    const schedule = (): void => {
      if (cancelled || isHidden()) return;
      timer = setTimeout(async () => {
        if (cancelled) return;
        if (!isHidden()) {
          try {
            await mutate();
          } catch {
            // Keep polling; the next tick retries.
          }
        }
        if (!cancelled) schedule();
      }, teamListPollInterval(hasWorkingMember));
    };
    const onVisibilityChange = (): void => {
      if (cancelled) return;
      if (isHidden()) {
        clearTimer();
        return;
      }
      // BUG-150: a hidden window skips polling; refresh immediately on return
      // so roster/status badges don't stay stale until the next interval.
      clearTimer();
      try {
        void Promise.resolve(mutate()).catch(() => {});
      } catch {
        // Keep polling; the next tick retries.
      }
      schedule();
    };
    if (!isHidden()) schedule();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    return () => {
      cancelled = true;
      clearTimer();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [hasWorkingMember, mutate]);
}
