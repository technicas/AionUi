/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type {
  IConfirmation,
  IMessageAsk,
  IMessageElicitation,
  IMessagePermission,
  IMessagePlanApproval,
  TMessage,
} from '@/common/chat/chatLib';
import { normalizeElicitationContent } from '@/common/chat/elicitation';
import { useEffect } from 'react';
import { useUpdateMessageList } from './hooks';

export const pendingConfirmationMsgId = (confirmationId: string) => `confirmation:${confirmationId}`;

export function buildPendingConfirmationMessage(
  conversation_id: string,
  confirmation: IConfirmation<unknown>
): IMessagePermission | IMessageAsk | IMessagePlanApproval | IMessageElicitation {
  // REQ-052 Phase B: an elicitation confirmation carries `elicitation: {server,
  // message, requested_schema?}` — rebuild the real elicitation card keyed on
  // call_id == request_id (only once AionCore P5-1033 includes it).
  if (
    confirmation.elicitation &&
    typeof confirmation.elicitation === 'object' &&
    !Array.isArray(confirmation.elicitation)
  ) {
    const payload = confirmation.elicitation;
    const normalized = normalizeElicitationContent({
      server: payload.server,
      message: payload.message,
      requested_schema: payload.requested_schema ?? {},
    });
    return {
      id: pendingConfirmationMsgId(confirmation.id),
      msg_id: pendingConfirmationMsgId(confirmation.id),
      type: 'elicitation',
      position: 'left',
      conversation_id,
      created_at: Date.now(),
      content: {
        session_id: conversation_id,
        request_id: confirmation.call_id,
        server: normalized.server,
        message: normalized.message,
        requested_schema: normalized.requested_schema,
      },
    };
  }
  // REQ-048: a pending Plan approval carries `plan: {plan, plan_path?}` —
  // rebuild the real plan approval card (keyed on call_id = request_id).
  if (confirmation.plan && typeof confirmation.plan.plan === 'string') {
    return {
      id: pendingConfirmationMsgId(confirmation.id),
      msg_id: pendingConfirmationMsgId(confirmation.id),
      type: 'plan_approval',
      position: 'left',
      conversation_id,
      created_at: Date.now(),
      content: {
        session_id: conversation_id,
        request_id: confirmation.call_id,
        plan: confirmation.plan.plan,
        ...(typeof confirmation.plan.plan_path === 'string' && confirmation.plan.plan_path
          ? { plan_path: confirmation.plan.plan_path }
          : {}),
      },
    };
  }
  // A pending AskUserQuestion carries its questions[] payload — rebuild the
  // REAL question card (title/multi-question/multiSelect/Other), answered via
  // the ask confirm contract keyed on call_id = request_id. Without this the
  // recovery degraded to a title-less permission card that could only show
  // flattened labels (user report, 2026-08-05).
  if (Array.isArray(confirmation.questions) && confirmation.questions.length > 0) {
    return {
      id: pendingConfirmationMsgId(confirmation.id),
      msg_id: pendingConfirmationMsgId(confirmation.id),
      type: 'ask',
      position: 'left',
      conversation_id,
      created_at: Date.now(),
      content: {
        session_id: conversation_id,
        request_id: confirmation.call_id,
        questions: confirmation.questions,
      },
    };
  }
  return {
    id: pendingConfirmationMsgId(confirmation.id),
    msg_id: pendingConfirmationMsgId(confirmation.id),
    type: 'permission',
    position: 'left',
    conversation_id,
    created_at: Date.now(),
    content: confirmation,
  };
}

export function hasPermissionMessageForCallId(list: TMessage[], callId: string): boolean {
  return list.some(
    (message) =>
      (message.type === 'permission' && message.content?.call_id === callId) ||
      (message.type === 'ask' && message.content?.request_id === callId) ||
      (message.type === 'plan_approval' && message.content?.request_id === callId) ||
      (message.type === 'elicitation' && message.content?.request_id === callId)
  );
}

const CONFIRMATION_STREAM_TYPES = new Set(['permission', 'acp_permission', 'ask', 'plan_approval', 'elicitation']);

/**
 * A server-side cancel/remove for an elicitation turns the card into its
 * terminal "expired" state instead of deleting the row, so the user can see
 * why it is no longer answerable.
 */
export function expireElicitationMessage(list: TMessage[], requestId: string): TMessage[] {
  let changed = false;
  const next = list.map((message) => {
    if (message.type !== 'elicitation' || message.content?.request_id !== requestId) return message;
    if (message.content.expired === true) return message;
    changed = true;
    return { ...message, content: { ...message.content, expired: true } };
  });
  return changed ? next : list;
}

/**
 * A permission/ask confirmation arriving live is the trigger to re-read
 * `confirmation.list`. The live card itself may be dropped (team parallel
 * columns never remount, so there is no second recovery), so the list is the
 * source of truth for what is still pending.
 */
export function isConfirmationStreamMessage(type: string | undefined): boolean {
  return typeof type === 'string' && CONFIRMATION_STREAM_TYPES.has(type);
}

export function removePermissionMessage(list: TMessage[], target: { id?: string; call_id?: string }): TMessage[] {
  return list.filter((message) => {
    if (message.type === 'ask' || message.type === 'plan_approval') {
      // A recovered ask/plan approval is keyed by request_id (== call_id == confirmation id).
      if (target.id && message.content.request_id === target.id) return false;
      if (target.call_id && message.content.request_id === target.call_id) return false;
      return true;
    }
    if (message.type !== 'permission') return true;
    if (target.id && message.content.id === target.id) return false;
    if (target.call_id && message.content.call_id === target.call_id) return false;
    return true;
  });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function usePendingConfirmationsRecovery(conversation_id: string) {
  const updateMessageList = useUpdateMessageList();

  useEffect(() => {
    if (!conversation_id) return;
    let cancelled = false;

    const recoverPending = () => {
      void ipcBridge.conversation.confirmation.list
        .invoke({ conversation_id })
        .then((confirmations) => {
          if (cancelled) return;
          updateMessageList((list) => {
            let next = list;
            for (const confirmation of confirmations ?? []) {
              if (hasPermissionMessageForCallId(next, confirmation.call_id)) continue;
              next = next.concat(buildPendingConfirmationMessage(conversation_id, confirmation));
            }
            return next;
          });
        })
        .catch((error) => {
          console.warn('[pending-confirmations] failed to recover pending confirmations', {
            conversation_id,
            error: errorMessage(error),
          });
        });
    };

    recoverPending();

    const offRemove = ipcBridge.conversation.confirmation.remove.on((event) => {
      if (event.conversation_id !== conversation_id) return;
      // The remove payload carries the confirmation id plus (when available)
      // the tool call id; match cards on both, falling back to the id for
      // legacy id-only payloads.
      const callId = event.call_id ?? event.id;
      updateMessageList((list) =>
        expireElicitationMessage(removePermissionMessage(list, { id: event.id, call_id: callId }), callId)
      );
    });

    // Parallel team columns stay mounted for the whole team session, so a
    // confirmation that arrives after mount has no remount recovery. Re-read
    // the pending list whenever a permission frame lands; hasPermissionMessageForCallId
    // dedupes cards that already rendered from the live frame.
    const offStream = ipcBridge.conversation.responseStream.on((message) => {
      if (cancelled) return;
      if (message.conversation_id !== conversation_id) return;
      if (!isConfirmationStreamMessage(message.type)) return;
      recoverPending();
    });

    return () => {
      cancelled = true;
      offRemove();
      offStream();
    };
  }, [conversation_id, updateMessageList]);
}
