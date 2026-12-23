/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TeamAutonomyBudget, TeamAutonomyStateResponse } from '@/common/types/team/teamTypes';
import type {
  TeamLongRunConfirmStatus,
  TeamLongRunConfirmSubmitting,
} from '@/renderer/pages/conversation/Messages/MessageTeamLongRunConfirm';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TeamLongRunDecisionResult } from './useTeamAutonomy';

export type TeamLongRunConfirmCard = {
  requestId: string;
  reason?: string;
  requestedAt: number;
  /** Budget snapshot captured when the request was first observed. */
  budget: TeamAutonomyBudget;
  status: TeamLongRunConfirmStatus;
  submitting: TeamLongRunConfirmSubmitting;
  error: boolean;
};

type UseTeamLongRunConfirmOptions = {
  team_id: string;
  state: TeamAutonomyStateResponse | null;
  sessionStopped: boolean;
  decide: (requestId: string, approve: boolean) => Promise<TeamLongRunDecisionResult>;
};

/**
 * REQ-055 state-driven long-running confirmation card controller (design §3,
 * D16): the card appears when the snapshot carries a pending request, keeps a
 * per-`request_id` local resolved memory (`approved` / `rejected`) after the
 * pending field clears, and falls back to `expired` when the pending request
 * disappeared without a local decision (e.g. cleared by Stop) or when the team
 * session stopped. No message type is involved; a refresh only restores a
 * still-pending request.
 */
export const useTeamLongRunConfirm = ({ team_id, state, sessionStopped, decide }: UseTeamLongRunConfirmOptions) => {
  const [card, setCard] = useState<TeamLongRunConfirmCard | null>(null);
  const resolvedRef = useRef<Map<string, 'approved' | 'rejected'>>(new Map());
  const lastDecisionRef = useRef<boolean | null>(null);
  const inFlightRef = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    resolvedRef.current.clear();
    lastDecisionRef.current = null;
    inFlightRef.current = false;
    setCard(null);
  }, [team_id]);

  useEffect(() => {
    const pending = state?.pending_long_running_request;
    const pendingRequestId = pending?.request_id ?? state?.pending_request_id;
    if (pendingRequestId) {
      const resolved = resolvedRef.current.get(pendingRequestId);
      setCard((prev) => {
        if (prev && prev.requestId === pendingRequestId) {
          if (sessionStopped && prev.status === 'pending' && !resolved && !inFlightRef.current) {
            return { ...prev, status: 'expired', submitting: null, error: false };
          }
          if (resolved && prev.status === 'pending' && prev.submitting === null) {
            return { ...prev, status: resolved };
          }
          return prev;
        }
        const base: TeamLongRunConfirmCard = {
          requestId: pendingRequestId,
          ...(pending?.reason !== undefined ? { reason: pending.reason } : {}),
          requestedAt:
            typeof pending?.requested_at === 'number' && Number.isFinite(pending.requested_at)
              ? pending.requested_at
              : (state?.updated_at ?? 0),
          budget: state?.budget ?? { max_turns: 0, max_wall_clock_hours: 0, max_no_progress: 0 },
          status: 'pending',
          submitting: null,
          error: false,
        };
        if (sessionStopped) return { ...base, status: 'expired' };
        if (resolved) return { ...base, status: resolved };
        return base;
      });
      return;
    }
    setCard((prev) => {
      if (!prev || prev.status !== 'pending') return prev;
      const resolved = resolvedRef.current.get(prev.requestId);
      if (resolved) return { ...prev, status: resolved, submitting: null, error: false };
      if (inFlightRef.current || prev.submitting !== null) return prev;
      return { ...prev, status: 'expired', submitting: null, error: false };
    });
  }, [sessionStopped, state]);

  const runDecision = useCallback(
    async (approve: boolean) => {
      if (inFlightRef.current) return;
      const current = card;
      if (!current || current.status !== 'pending') return;
      const requestId = current.requestId;
      inFlightRef.current = true;
      lastDecisionRef.current = approve;
      setCard((prev) =>
        prev && prev.requestId === requestId
          ? { ...prev, submitting: approve ? 'approve' : 'reject', error: false }
          : prev
      );
      try {
        const result = await decide(requestId, approve);
        if (result === 'ok') {
          const resolved: 'approved' | 'rejected' = approve ? 'approved' : 'rejected';
          resolvedRef.current.set(requestId, resolved);
          setCard((prev) =>
            prev && prev.requestId === requestId ? { ...prev, status: resolved, submitting: null, error: false } : prev
          );
        } else if (result === 'expired') {
          setCard((prev) =>
            prev && prev.requestId === requestId ? { ...prev, status: 'expired', submitting: null, error: false } : prev
          );
        } else {
          setCard((prev) => (prev && prev.requestId === requestId ? { ...prev, submitting: null, error: true } : prev));
        }
      } finally {
        inFlightRef.current = false;
      }
    },
    [card, decide]
  );

  const onDecision = useCallback(
    (approve: boolean) => {
      void runDecision(approve);
    },
    [runDecision]
  );

  const onRetry = useCallback(() => {
    const last = lastDecisionRef.current;
    if (last === null) return;
    void runDecision(last);
  }, [runDecision]);

  return {
    card,
    onDecision,
    onRetry,
  };
};
