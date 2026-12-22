/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TChatConversation } from '@/common/config/storage';
import { getConversationOrNull } from '@/renderer/pages/conversation/utils/conversationCache';

type TeamExtraLike = { team_id?: unknown; teamId?: unknown } | null | undefined;

/** Read the owning team id from a conversation `extra` (accepts snake_case / camelCase). */
export const resolveTeamIdFromConversationExtra = (extra: TeamExtraLike): string | undefined => {
  if (!extra || typeof extra !== 'object') return undefined;
  const snakeCase = (extra as { team_id?: unknown }).team_id;
  if (typeof snakeCase === 'string' && snakeCase.trim()) return snakeCase.trim();
  const camelCase = (extra as { teamId?: unknown }).teamId;
  if (typeof camelCase === 'string' && camelCase.trim()) return camelCase.trim();
  return undefined;
};

export const resolveTeamIdFromConversation = (
  conversation: Pick<TChatConversation, 'extra'> | null | undefined
): string | undefined => resolveTeamIdFromConversationExtra(conversation?.extra as TeamExtraLike);

/**
 * Route path for a conversation. Team-owned conversations must be rendered by
 * the team page (TeamChatView routes sends through `/api/teams/...`); the
 * standalone `/conversation/:id` page uses the ordinary send API, which the
 * backend rejects with 403 FORBIDDEN (BUG-191).
 */
export const resolveConversationNavigationPath = (
  conversationId: string,
  conversation?: Pick<TChatConversation, 'extra'> | null
): string => {
  const teamId = resolveTeamIdFromConversation(conversation);
  return teamId ? `/team/${teamId}` : `/conversation/${conversationId}`;
};

/** Resolve the route for id-only entry points (notifications, tray). */
export const resolveConversationNavigationPathById = async (conversationId: string): Promise<string> => {
  try {
    const conversation = await getConversationOrNull(conversationId);
    return resolveConversationNavigationPath(conversationId, conversation);
  } catch {
    return `/conversation/${conversationId}`;
  }
};
