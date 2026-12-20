/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * BUG-159 / REQ-043: keep a sender's teammate messages together when a synthetic
 * `turn_activity` or `turn_todo` item sits between two messages from that same
 * sender (e.g. Lead's auto "Task assigned to you" notice, a member turn
 * starting, then Lead's detailed prompt arriving via steer).
 *
 * Only synthetic items move; the relative order of all real messages is never
 * changed. If the synthetic item is followed by a member-visible answer, a
 * different sender, or any other non-teammate item, nothing moves.
 */

export type TimelineGroupingEntry = {
  type?: string;
  position?: string;
  content?: unknown;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isTurnActivityItem = (item: TimelineGroupingEntry): boolean =>
  item.type === 'turn_activity' || item.type === 'turn_todo';

/**
 * Stable sender key for a teammate text row: `senderConversationId` first,
 * falling back to `senderName` (excluding the synthetic team_system sender).
 */
export const getTeammateSenderKey = (item: TimelineGroupingEntry): string | undefined => {
  if (item.type !== 'text' || item.position !== 'left') return undefined;
  if (!isRecord(item.content) || item.content.teammateMessage !== true) return undefined;

  const senderConversationId =
    typeof item.content.senderConversationId === 'string' ? item.content.senderConversationId.trim() : '';
  if (senderConversationId) return `conv:${senderConversationId}`;

  const senderName = typeof item.content.senderName === 'string' ? item.content.senderName.trim() : '';
  if (!senderName || senderName === 'team_system') return undefined;
  return `name:${senderName}`;
};

/**
 * Move each `turn_activity` item past the contiguous run of same-sender
 * teammate messages that immediately follows it, preserving all real-message
 * order and the relative order of activity items. O(n) single pass.
 */
export const normalizeTimelineSenderGroups = <T extends TimelineGroupingEntry>(items: T[]): T[] => {
  if (items.length < 3) return items;

  let hasActivity = false;
  let hasTeammateMessage = false;
  for (const item of items) {
    if (isTurnActivityItem(item)) hasActivity = true;
    else if (getTeammateSenderKey(item)) hasTeammateMessage = true;
  }
  if (!hasActivity || !hasTeammateMessage) return items;

  const result: T[] = [];
  let lastSenderKey: string | undefined;
  let moved = false;
  let index = 0;

  while (index < items.length) {
    const item = items[index];
    if (!isTurnActivityItem(item)) {
      result.push(item);
      lastSenderKey = getTeammateSenderKey(item);
      index += 1;
      continue;
    }

    const activityBlock: T[] = [];
    while (index < items.length && isTurnActivityItem(items[index])) {
      activityBlock.push(items[index]);
      index += 1;
    }

    if (lastSenderKey) {
      const followingMessages: T[] = [];
      const deferredActivities: T[] = [];
      let scan = index;
      while (scan < items.length) {
        const candidate = items[scan];
        if (getTeammateSenderKey(candidate) === lastSenderKey) {
          followingMessages.push(candidate);
          scan += 1;
          continue;
        }
        if (isTurnActivityItem(candidate)) {
          // Another synthetic status block inside the same sender run: keep it
          // with the moved activity items instead of leaving it between the
          // same-sender messages.
          while (scan < items.length && isTurnActivityItem(items[scan])) {
            deferredActivities.push(items[scan]);
            scan += 1;
          }
          continue;
        }
        break;
      }

      if (followingMessages.length > 0) {
        result.push(...followingMessages, ...activityBlock, ...deferredActivities);
        moved = true;
        index = scan;
        continue;
      }
    }

    result.push(...activityBlock);
  }

  return moved ? result : items;
};
