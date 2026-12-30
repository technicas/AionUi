/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * REQ-027 A: the team-conversation `@@` picker's data source.
 *
 * A team conversation must not reach the cross-conversation candidate route
 * (`sessionMention.list` refuses team-owned senders), so the `@@` lane there
 * lists the current team's roster instead. Items keep the `SessionMentionTarget`
 * shape so the existing insertion, reconciliation and highlight pipeline in
 * `SendBox` / `AtSessionMenu` works unchanged; only `role` and `backend` are
 * added for the picker's secondary line (`role · backend`).
 */

import type { SessionMentionTarget } from '@/common/adapter/ipcBridge';
import type { TeammateRole, TeamMentionMember } from '@/common/types/team/teamTypes';

export type TeamMentionItem = SessionMentionTarget & {
  role: TeammateRole;
  backend?: string;
};

export function filterTeamMentionMembers(
  members: ReadonlyArray<TeamMentionMember>,
  currentConversationId: string,
  query: string
): TeamMentionItem[] {
  const needle = query.trim().toLowerCase();
  return members
    .filter((member) => member.conversation_id !== currentConversationId)
    .filter((member) => !needle || member.name.toLowerCase().includes(needle))
    .map((member) => ({
      id: member.slot_id,
      name: member.name,
      // Placeholder only: the picker's subtitle comes from `getSubtitle`
      // (`role · backend`), never from the default `project · relative time`.
      modified_at: 0,
      role: member.role,
      backend: member.backend,
    }));
}
