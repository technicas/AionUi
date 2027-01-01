/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type {
  ConversationGoalDto,
  ConversationGoalStateResponse,
  GoalContinuedPayload,
  GoalStateChangedPayload,
  GoalStoppedPayload,
} from '@/common/types/conversation/goalTypes';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isStaleGoalEventEpoch, resolveGoalErrorKind, type GoalErrorKind } from './conversationGoalView';

/** Fallback GET reconcile delay after `goal.stopped` when no `stateChanged` arrived. */
export const GOAL_STOPPED_RECONCILE_MS = 1500;

export type GoalActionResult = {
  ok: boolean;
  state?: ConversationGoalStateResponse;
  kind?: GoalErrorKind | 'busy';
};

export type UseConversationGoalOptions = {
  supported: boolean;
  /** Test seam for the `goal.stopped` reconcile delay. */
  stoppedReconcileMs?: number;
};

/**
 * REQ-055 Phase 2 solo Goal state: initial GET (silently hidden on failure),
 * `goal.stateChanged` overrides the DTO, `goal.continued` optimistically bumps
 * `turns_used`, `goal.stopped` schedules a fallback GET when no state change
 * arrives, and mutations return mapped error kinds for inline UI feedback.
 */
export const useConversationGoal = (conversation_id: string, options: UseConversationGoalOptions) => {
  const { supported, stoppedReconcileMs = GOAL_STOPPED_RECONCILE_MS } = options;
  const [goal, setGoal] = useState<ConversationGoalDto | null>(null);
  const [loading, setLoading] = useState<boolean>(supported);
  const [error, setError] = useState(false);
  const [unsupported, setUnsupported] = useState(false);

  const conversationIdRef = useRef(conversation_id);
  conversationIdRef.current = conversation_id;
  const goalRef = useRef<ConversationGoalDto | null>(goal);
  goalRef.current = goal;
  const errorRef = useRef(error);
  errorRef.current = error;
  const loadSeqRef = useRef(0);
  const stoppedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef(false);

  const effectiveSupported = supported && !unsupported;

  const clearStoppedTimer = useCallback(() => {
    if (stoppedTimerRef.current !== null) {
      clearTimeout(stoppedTimerRef.current);
      stoppedTimerRef.current = null;
    }
  }, []);

  const applyState = useCallback(
    (next: ConversationGoalDto | null, incomingConversationId?: string) => {
      const id = conversationIdRef.current;
      if (incomingConversationId && incomingConversationId !== id) return;
      if (next && next.conversation_id && next.conversation_id !== id) return;
      clearStoppedTimer();
      setGoal(next);
      setError(false);
      setLoading(false);
    },
    [clearStoppedTimer]
  );

  const refresh = useCallback(
    async (source = 'manual') => {
      const id = conversationIdRef.current;
      const seq = ++loadSeqRef.current;
      try {
        const response = await ipcBridge.conversationGoal.get.invoke({ conversation_id: id });
        if (seq !== loadSeqRef.current) return;
        applyState(response?.goal ?? null, response?.conversation_id);
      } catch (caught) {
        if (seq !== loadSeqRef.current) return;
        const kind = resolveGoalErrorKind(caught);
        if (kind === 'unsupported') {
          setUnsupported(true);
          setGoal(null);
          setError(false);
          setLoading(false);
          return;
        }
        // Initial GET failure stays silent (no placeholder pill); keep any cached DTO.
        if (!goalRef.current) {
          setError(true);
          setLoading(false);
        }
        void source;
      }
    },
    [applyState]
  );

  useEffect(() => {
    loadSeqRef.current += 1;
    clearStoppedTimer();
    setGoal(null);
    setError(false);
    setUnsupported(false);
    setLoading(Boolean(supported));
    if (!supported) return;
    void refresh('load');
  }, [clearStoppedTimer, conversation_id, refresh, supported]);

  // Events for the active conversation.
  useEffect(() => {
    if (!effectiveSupported) return;
    const matches = (payload: { conversation_id?: string }) => payload.conversation_id === conversation_id;
    const onStateChanged = (payload: GoalStateChangedPayload) => {
      if (!matches(payload)) return;
      applyState(payload.goal ?? null, payload.conversation_id);
    };
    const onContinued = (payload: GoalContinuedPayload) => {
      if (!matches(payload)) return;
      if (errorRef.current && !goalRef.current) {
        void refresh('goal.continued');
        return;
      }
      setGoal((prev) =>
        prev && prev.conversation_id === payload.conversation_id && !isStaleGoalEventEpoch(payload.epoch, prev.epoch)
          ? { ...prev, turns_used: Math.max(prev.turns_used, payload.turns_used) }
          : prev
      );
    };
    const onStopped = (payload: GoalStoppedPayload) => {
      if (!matches(payload)) return;
      if (errorRef.current && !goalRef.current) {
        void refresh('goal.stopped');
        return;
      }
      // P5-1829 (F2): a stopped event from another epoch must not schedule a reconcile for the displayed goal.
      if (isStaleGoalEventEpoch(payload.epoch, goalRef.current?.epoch)) return;
      clearStoppedTimer();
      stoppedTimerRef.current = setTimeout(() => {
        stoppedTimerRef.current = null;
        const current = goalRef.current;
        if (!current || current.status === 'active' || current.status === 'paused') {
          void refresh('goal.stopped');
        }
      }, stoppedReconcileMs);
    };
    const unsubs = [
      ipcBridge.conversationGoal.stateChanged?.on?.(onStateChanged),
      ipcBridge.conversationGoal.continued?.on?.(onContinued),
      ipcBridge.conversationGoal.stopped?.on?.(onStopped),
      ipcBridge.realtime?.reconnected?.on?.(() => {
        void refresh('realtime.reconnected');
      }),
    ];
    return () => {
      unsubs.forEach((unsubscribe) => unsubscribe?.());
      clearStoppedTimer();
    };
  }, [applyState, clearStoppedTimer, conversation_id, effectiveSupported, refresh, stoppedReconcileMs]);

  // Retry once when the window regains focus after an initial read failure.
  useEffect(() => {
    if (!effectiveSupported || !error) return;
    const onFocus = () => {
      void refresh('window.focus');
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [effectiveSupported, error, refresh]);

  const beginMutation = useCallback((): boolean => {
    if (inFlightRef.current) return false;
    inFlightRef.current = true;
    return true;
  }, []);
  const endMutation = useCallback(() => {
    inFlightRef.current = false;
  }, []);

  const handleMutationError = useCallback(
    (caught: unknown, reconcile: boolean): GoalErrorKind => {
      const kind = resolveGoalErrorKind(caught);
      if (kind === 'not-found') {
        clearStoppedTimer();
        setGoal(null);
        setError(false);
        setLoading(false);
      }
      if (kind === 'invalid-state' && reconcile) void refresh('goal.invalid-state');
      return kind;
    },
    [clearStoppedTimer, refresh]
  );

  const createOrUpdate = useCallback(
    async (input: { text: string; done_criteria?: string }): Promise<GoalActionResult> => {
      if (!beginMutation()) return { ok: false, kind: 'busy' };
      const id = conversationIdRef.current;
      const text = input.text.trim();
      const criteria = input.done_criteria?.trim();
      try {
        const response = await ipcBridge.conversationGoal.put.invoke({
          conversation_id: id,
          text,
          ...(criteria ? { done_criteria: criteria } : {}),
        });
        applyState(response?.goal ?? null, response?.conversation_id);
        return { ok: true, state: response };
      } catch (caught) {
        console.warn('[Renderer:conversationGoal] goal_put_failed', { conversation_id: id, error: caught });
        return { ok: false, kind: handleMutationError(caught, true) };
      } finally {
        endMutation();
      }
    },
    [applyState, beginMutation, endMutation, handleMutationError]
  );

  const stop = useCallback(async (): Promise<GoalActionResult> => {
    if (!beginMutation()) return { ok: false, kind: 'busy' };
    const id = conversationIdRef.current;
    try {
      const response = await ipcBridge.conversationGoal.stop.invoke({ conversation_id: id });
      applyState(response?.goal ?? null, response?.conversation_id);
      return { ok: true, state: response };
    } catch (caught) {
      console.warn('[Renderer:conversationGoal] goal_stop_failed', { conversation_id: id, error: caught });
      return { ok: false, kind: handleMutationError(caught, true) };
    } finally {
      endMutation();
    }
  }, [applyState, beginMutation, endMutation, handleMutationError]);

  const resume = useCallback(async (): Promise<GoalActionResult> => {
    if (!beginMutation()) return { ok: false, kind: 'busy' };
    const id = conversationIdRef.current;
    try {
      const response = await ipcBridge.conversationGoal.resume.invoke({ conversation_id: id });
      applyState(response?.goal ?? null, response?.conversation_id);
      return { ok: true, state: response };
    } catch (caught) {
      console.warn('[Renderer:conversationGoal] goal_resume_failed', { conversation_id: id, error: caught });
      return { ok: false, kind: handleMutationError(caught, true) };
    } finally {
      endMutation();
    }
  }, [applyState, beginMutation, endMutation, handleMutationError]);

  const remove = useCallback(async (): Promise<GoalActionResult> => {
    if (!beginMutation()) return { ok: false, kind: 'busy' };
    const id = conversationIdRef.current;
    try {
      await ipcBridge.conversationGoal.remove.invoke({ conversation_id: id });
      clearStoppedTimer();
      setGoal(null);
      setError(false);
      setLoading(false);
      return { ok: true };
    } catch (caught) {
      console.warn('[Renderer:conversationGoal] goal_delete_failed', { conversation_id: id, error: caught });
      return { ok: false, kind: handleMutationError(caught, false) };
    } finally {
      endMutation();
    }
  }, [beginMutation, clearStoppedTimer, endMutation, handleMutationError]);

  return {
    supported: effectiveSupported,
    goal,
    loading,
    error,
    refresh,
    createOrUpdate,
    stop,
    resume,
    remove,
  };
};
