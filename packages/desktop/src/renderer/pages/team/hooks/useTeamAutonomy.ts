/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { isBackendHttpError } from '@/common/adapter/httpBridge';
import type { TeamAutonomyStateResponse } from '@/common/types/team/teamTypes';
import { useAuth } from '@/renderer/hooks/context/AuthContext';
import { Message } from '@arco-design/web-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Debounce before reconciling optimistic event patches against `GET /autonomy`. */
export const AUTONOMY_RECONCILE_DEBOUNCE_MS = 300;

export type TeamLongRunDecisionResult = 'ok' | 'expired' | 'error';

type UseTeamAutonomyOptions = {
  /** Test seam for the post-event reconcile debounce; production uses 300ms. */
  reconcileDebounceMs?: number;
};

/**
 * REQ-055 team autonomy state: initial `GET /api/teams/{id}/autonomy`, the four
 * user-scoped `autonomy.*` WS events (filtered by `user_id` + `team_id`) with
 * optimistic patches + debounced reconcile, and the stop / resume / decision
 * actions. All snapshots are replaced wholesale when the server answers.
 */
export const useTeamAutonomy = (team_id: string, options?: UseTeamAutonomyOptions) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const userId = user?.id ?? 'system_default_user';
  const reconcileDebounceMs = options?.reconcileDebounceMs ?? AUTONOMY_RECONCILE_DEBOUNCE_MS;

  const [state, setState] = useState<TeamAutonomyStateResponse | null>(null);
  const loadSeqRef = useRef(0);
  const reconcileTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const teamIdRef = useRef(team_id);
  teamIdRef.current = team_id;

  const clearReconcileTimer = useCallback(() => {
    if (reconcileTimerRef.current !== null) {
      clearTimeout(reconcileTimerRef.current);
      reconcileTimerRef.current = null;
    }
  }, []);

  const applyState = useCallback(
    (next: TeamAutonomyStateResponse | null | undefined) => {
      if (!next || typeof next !== 'object') return;
      if (next.team_id && next.team_id !== teamIdRef.current) return;
      clearReconcileTimer();
      setState(next);
    },
    [clearReconcileTimer]
  );

  const refresh = useCallback(
    async (source = 'manual') => {
      const seq = ++loadSeqRef.current;
      try {
        const snapshot = await ipcBridge.team.getAutonomy.invoke({ team_id });
        if (seq !== loadSeqRef.current) return;
        if (snapshot?.team_id && snapshot.team_id !== teamIdRef.current) return;
        setState(snapshot ?? null);
      } catch (error) {
        console.warn('[Renderer:teamAutonomy] autonomy_reconcile_failed', { source, team_id, error });
      }
    },
    [team_id]
  );

  const scheduleReconcile = useCallback(
    (source: string) => {
      clearReconcileTimer();
      reconcileTimerRef.current = setTimeout(() => {
        reconcileTimerRef.current = null;
        void refresh(source);
      }, reconcileDebounceMs);
    },
    [clearReconcileTimer, reconcileDebounceMs, refresh]
  );

  useEffect(() => {
    loadSeqRef.current += 1;
    clearReconcileTimer();
    setState(null);
    void refresh('load');
  }, [clearReconcileTimer, refresh, team_id]);

  useEffect(() => {
    const matches = (event: { team_id?: string; user_id?: string }) =>
      event.team_id === team_id && event.user_id === userId;
    const unsubs = [
      ipcBridge.team.autonomyStateChanged?.on?.((event) => {
        if (!matches(event)) return;
        applyState(event.state);
      }),
      ipcBridge.team.autonomyContinued?.on?.((event) => {
        if (!matches(event)) return;
        setState((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            turns_used: event.turns_used,
            long_running_mode: event.long_running_mode,
            last_continue_at: event.continued_at,
            budget: { ...prev.budget, max_turns: event.max_turns },
          };
        });
        scheduleReconcile('autonomy.continued');
      }),
      ipcBridge.team.autonomyStopped?.on?.((event) => {
        if (!matches(event)) return;
        setState((prev) => {
          if (!prev) return prev;
          const pausedByUser = event.reason === 'user_stop' || event.reason === 'user_cancel';
          // v2.1 §7.1.5: a declined long-running request is recorded only in the
          // confirm card's local resolved memory — never as a local stop reason.
          // Writing it here would flash hidden → running until the snapshot clears it.
          // P5-1600: a decline is not a stop, so it must not disarm `enabled` either.
          const declined = event.reason === 'long_running_declined';
          return {
            ...prev,
            // P5-1600: every real stop (user stop/cancel or an automatic budget stop)
            // disarms the team-level opt-in; the last stop reason stays for display.
            ...(declined ? {} : { enabled: false, last_stop_reason: event.reason }),
            turns_used: event.turns_used,
            long_running_mode: event.long_running_mode,
            updated_at: typeof event.stopped_at === 'number' ? event.stopped_at : prev.updated_at,
            ...(pausedByUser ? { paused: true, pause_reason: event.reason } : {}),
          };
        });
        scheduleReconcile('autonomy.stopped');
      }),
      ipcBridge.team.autonomyLongRunningRequested?.on?.((event) => {
        if (!matches(event)) return;
        setState((prev) => {
          const patch = {
            pending_request_id: event.request_id,
            pending_long_running_request: {
              request_id: event.request_id,
              ...(event.reason !== undefined ? { reason: event.reason } : {}),
              requested_at: event.requested_at,
            },
          };
          return prev ? { ...prev, ...patch } : prev;
        });
        scheduleReconcile('autonomy.longRunningRequested');
      }),
      ipcBridge.realtime.reconnected.on(() => {
        void refresh('realtime.reconnected');
      }),
      ipcBridge.team.sessionStatusChanged.on((event) => {
        if (event.team_id === team_id && event.status === 'ready') {
          void refresh('team.sessionStatusChanged:ready');
        }
      }),
    ];
    return () => {
      unsubs.forEach((unsubscribe) => unsubscribe?.());
      clearReconcileTimer();
    };
  }, [applyState, clearReconcileTimer, refresh, scheduleReconcile, team_id, userId]);

  /** Explicit Stop: POST /autonomy/stop. Failure toasts and reconciles (no optimistic pause). */
  const stop = useCallback(async (): Promise<boolean> => {
    try {
      const response = await ipcBridge.team.stopAutonomy.invoke({ team_id });
      applyState(response);
      return true;
    } catch (error) {
      console.warn('[Renderer:teamAutonomy] autonomy_stop_failed', { team_id, error });
      Message.error(t('team.autonomy.stopFailed'));
      void refresh('stop-failed');
      return false;
    }
  }, [applyState, refresh, t, team_id]);

  /** Resume: PATCH /autonomy { paused: false } — starts a new budget epoch. */
  const resume = useCallback(async (): Promise<boolean> => {
    try {
      const response = await ipcBridge.team.updateAutonomy.invoke({ team_id, paused: false });
      applyState(response);
      return true;
    } catch (error) {
      console.warn('[Renderer:teamAutonomy] autonomy_resume_failed', { team_id, error });
      Message.error(t('team.autonomy.resumeFailed'));
      return false;
    }
  }, [applyState, t, team_id]);

  /**
   * P5-1600: explicit enable — PATCH /autonomy { enabled: true } grants the team's
   * opt-in and starts a new budget epoch. Failure toasts and reconciles; it never
   * throws (callers only release their loading state).
   */
  const enable = useCallback(async (): Promise<boolean> => {
    try {
      const response = await ipcBridge.team.updateAutonomy.invoke({ team_id, enabled: true });
      applyState(response);
      return true;
    } catch (error) {
      console.warn('[Renderer:teamAutonomy] autonomy_enable_failed', { team_id, error });
      Message.error(t('team.autonomy.enableFailed'));
      void refresh('enable-failed');
      return false;
    }
  }, [applyState, refresh, t, team_id]);

  /**
   * Long-running mode decision: 400 means the request id is no longer pending →
   * `expired` (the card shows the expired state and we reconcile); any other
   * failure stays inline on the card (`error`), never a global toast.
   */
  const decide = useCallback(
    async (requestId: string, approve: boolean): Promise<TeamLongRunDecisionResult> => {
      try {
        const response = await ipcBridge.team.decideLongRunning.invoke({
          team_id,
          request_id: requestId,
          approve,
        });
        applyState(response);
        return 'ok';
      } catch (error) {
        if (isBackendHttpError(error) && error.status === 400) {
          void refresh('decision-expired');
          return 'expired';
        }
        console.warn('[Renderer:teamAutonomy] autonomy_decision_failed', { team_id, requestId, error });
        return 'error';
      }
    },
    [applyState, refresh, team_id]
  );

  return {
    state,
    userId,
    applyState,
    refresh,
    stop,
    resume,
    enable,
    decide,
  };
};
