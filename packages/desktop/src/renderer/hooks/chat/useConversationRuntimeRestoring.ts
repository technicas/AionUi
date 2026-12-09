/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { useEffect, useState } from 'react';

/** Hide the hint if the matching `ready` never arrives (e.g. backend died). */
export const RUNTIME_RESTORING_TIMEOUT_MS = 60_000;

type RuntimeRestoringPayload = { conversation_id: string; phase: 'restoring' | 'ready'; elapsed_ms?: number };

/**
 * REQ-024: whether the given conversation's agent runtime is being restored.
 *
 * Subscribes to `conversation.runtimeRestoring` / `conversation.runtimeReady`,
 * ignores events for other conversations, and self-clears after
 * {@link RUNTIME_RESTORING_TIMEOUT_MS} so a lost `ready` cannot leave the hint
 * stuck forever. Switching conversations resets the state.
 */
export const useConversationRuntimeRestoring = (conversationId?: string): boolean => {
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (!conversationId) {
      setRestoring(false);
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    const clearTimer = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const restoringEmitter = ipcBridge.conversation?.runtimeRestoring;
    const readyEmitter = ipcBridge.conversation?.runtimeReady;
    // Tolerate test doubles / older bridge surfaces that lack the new events.
    if (!restoringEmitter?.on || !readyEmitter?.on) return;

    const onRestoring = (payload: RuntimeRestoringPayload) => {
      if (payload.conversation_id !== conversationId) return;
      setRestoring(true);
      clearTimer();
      timer = setTimeout(() => setRestoring(false), RUNTIME_RESTORING_TIMEOUT_MS);
    };
    const onReady = (payload: RuntimeRestoringPayload) => {
      if (payload.conversation_id !== conversationId) return;
      clearTimer();
      setRestoring(false);
    };

    const offRestoring = restoringEmitter.on(onRestoring);
    const offReady = readyEmitter.on(onReady);
    return () => {
      offRestoring();
      offReady();
      clearTimer();
      setRestoring(false);
    };
  }, [conversationId]);

  return restoring;
};
