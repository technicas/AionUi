/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { useEffect, useState } from 'react';

export type AssistantRulesStatus =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'applied'; revision: number; applied_at: number | null }
  | { status: 'failed'; error: string; revision: number };

type AppliedPayload = { conversation_id: string; assistant_id: string; revision: number; applied_at: number };
type FailedPayload = {
  conversation_id: string;
  assistant_id: string;
  revision: number;
  error: string;
  kept: 'previous_rules';
};
type UpdatedPayload = {
  team_id: string;
  assistant_id: string;
  updated_at: number;
  members: Array<{ slot_id: string; conversation_id: string; status: 'pending_next_turn' }>;
};

const idle: AssistantRulesStatus = { status: 'idle' };

/**
 * REQ-030: runtime assistant-rules status for one conversation (or, in the
 * assistant editor, one assistant).
 *
 * - Conversation mode (`conversationId`): reads the persisted status first so a
 *   reload still shows the badge, then follows the REQ-025 events.
 * - Assistant mode (`assistantId` only): the editor has no conversation, so it
 *   starts from `idle` and follows the same events filtered by assistant.
 *
 * The GET is additive: an older backend without the endpoint leaves the badge
 * at `idle` rather than surfacing an error.
 */
export const useAssistantRulesStatus = (conversationId?: string, assistantId?: string): AssistantRulesStatus => {
  const [status, setStatus] = useState<AssistantRulesStatus>(idle);

  // Reset immediately when the scope changes, so a stale badge never leaks
  // from the previous conversation/assistant.
  useEffect(() => {
    setStatus(idle);
  }, [conversationId, assistantId]);

  useEffect(() => {
    if (!conversationId) return;
    const statusApi = ipcBridge.conversation?.assistantRulesStatus;
    // Tolerate test doubles / older bridge surfaces without the GET endpoint.
    if (!statusApi?.invoke) return;
    let cancelled = false;
    void statusApi
      .invoke({ conversation_id: conversationId })
      .then((result) => {
        if (cancelled) return;
        if (result.pending) {
          setStatus({ status: 'pending' });
        } else if (result.revision > 0) {
          setStatus({ status: 'applied', revision: result.revision, applied_at: result.applied_at });
        }
      })
      .catch(() => {
        // Endpoint absent on older backends — absence of a status is not an error.
      });
    return () => {
      cancelled = true;
    };
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId && !assistantId) return;

    const applied = ipcBridge.conversation?.assistantRulesApplied;
    const failed = ipcBridge.conversation?.assistantRulesRebuildFailed;
    const updated = ipcBridge.team?.assistantRulesUpdated;
    if (!applied?.on || !failed?.on || !updated?.on) return;

    const matchesConversation = (payload: { conversation_id: string; assistant_id: string }) => {
      if (conversationId) return payload.conversation_id === conversationId;
      return Boolean(assistantId) && payload.assistant_id === assistantId;
    };

    const offApplied = applied.on((payload: AppliedPayload) => {
      if (!matchesConversation(payload)) return;
      setStatus({ status: 'applied', revision: payload.revision, applied_at: payload.applied_at });
    });

    const offFailed = failed.on((payload: FailedPayload) => {
      if (!matchesConversation(payload)) return;
      setStatus({ status: 'failed', error: payload.error, revision: payload.revision });
    });

    const offUpdated = updated.on((payload: UpdatedPayload) => {
      if (assistantId && payload.assistant_id !== assistantId) return;
      if (conversationId) {
        const member = (payload.members ?? []).find((entry) => entry.conversation_id === conversationId);
        if (!member) return;
      }
      setStatus({ status: 'pending' });
    });

    return () => {
      offApplied();
      offFailed();
      offUpdated();
    };
  }, [assistantId, conversationId]);

  return status;
};
