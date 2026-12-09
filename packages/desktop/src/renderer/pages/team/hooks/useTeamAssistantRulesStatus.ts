/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { TeamAssistant } from '@/common/types/team/teamTypes';
import { useEffect, useMemo, useState } from 'react';

export type AssistantRulesStatus = {
  status: 'pending' | 'applied' | 'failed';
  /** Backend error text, only for `failed`. */
  error?: string;
};

/**
 * REQ-025: per-member state of the last assistant-rules update.
 *
 * - `team.assistantRulesUpdated` is team-scoped and seeds `pending` for each
 *   member it names;
 * - `conversation.assistantRulesApplied` / `...RebuildFailed` are
 *   conversation-scoped; they are mapped back through the team roster and
 *   ignored for conversations that do not belong to this team.
 *
 * State is in-memory only: the backend persists the applied revision in the
 * conversation extras but exposes no query endpoint yet, so a page reload starts
 * from "no badge" until the next update event. (Tracked as a follow-up.)
 */
export const useTeamAssistantRulesStatus = (
  teamId: string | undefined,
  assistants: TeamAssistant[] | undefined
): Map<string, AssistantRulesStatus> => {
  const [statusBySlot, setStatusBySlot] = useState<Map<string, AssistantRulesStatus>>(() => new Map());

  const slotByConversation = useMemo(() => {
    const map = new Map<string, string>();
    for (const assistant of assistants ?? []) {
      if (assistant.conversation_id) map.set(assistant.conversation_id, assistant.slot_id);
    }
    return map;
  }, [assistants]);

  useEffect(() => {
    setStatusBySlot(new Map());
  }, [teamId]);

  useEffect(() => {
    if (!teamId) return;
    const updated = ipcBridge.team.assistantRulesUpdated;
    const applied = ipcBridge.conversation.assistantRulesApplied;
    const failed = ipcBridge.conversation.assistantRulesRebuildFailed;
    if (!updated?.on || !applied?.on || !failed?.on) return;

    const offUpdated = updated.on((payload) => {
      if (payload.team_id !== teamId) return;
      setStatusBySlot((previous) => {
        const next = new Map(previous);
        for (const member of payload.members ?? []) {
          next.set(member.slot_id, { status: 'pending' });
        }
        return next;
      });
    });

    const offApplied = applied.on((payload) => {
      const slot = slotByConversation.get(payload.conversation_id);
      if (!slot) return;
      setStatusBySlot((previous) => new Map(previous).set(slot, { status: 'applied' }));
    });

    const offFailed = failed.on((payload) => {
      const slot = slotByConversation.get(payload.conversation_id);
      if (!slot) return;
      setStatusBySlot((previous) => new Map(previous).set(slot, { status: 'failed', error: payload.error }));
    });

    return () => {
      offUpdated();
      offApplied();
      offFailed();
    };
  }, [teamId, slotByConversation]);

  return statusBySlot;
};
