/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ITeamSlotWork } from '@/common/types/team/teamTypes';
import { useMemo } from 'react';

type StartingAssistantLike = {
  slot_id: string;
  conversation_id?: string;
};

/**
 * BUG-158: derive a content key so an unchanged set of runtime-starting
 * conversations reuses the same Set identity across slotWork broadcasts.
 */
export const runtimeStartingConversationIdsKey = (
  assistants: ReadonlyArray<StartingAssistantLike>,
  slotWorkBySlot: Record<string, ITeamSlotWork | undefined>
): string => {
  const ids = assistants
    .filter((assistant) => slotWorkBySlot[assistant.slot_id]?.blocked_reason === 'runtime_starting')
    .map((assistant) => assistant.conversation_id)
    .filter((conversationId): conversationId is string => Boolean(conversationId));
  if (ids.length === 0) return '';
  return JSON.stringify(Array.from(new Set(ids)).sort());
};

export const useRuntimeStartingConversationIds = (
  assistants: ReadonlyArray<StartingAssistantLike>,
  slotWorkBySlot: Record<string, ITeamSlotWork | undefined>
): ReadonlySet<string> => {
  const key = runtimeStartingConversationIdsKey(assistants, slotWorkBySlot);
  return useMemo(() => new Set<string>(key ? (JSON.parse(key) as string[]) : []), [key]);
};
