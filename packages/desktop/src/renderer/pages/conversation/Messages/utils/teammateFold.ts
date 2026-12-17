/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * REQ-039 / P5-853: pure helpers for the "AI-to-AI reply" single-line fold.
 *
 * Only complete teammate messages (`position === 'left' && content.teammateMessage`)
 * that are long, multi-line, or carry block-level Markdown collapse into a single
 * line bar. Short one-liners, `team_system` notices, attachments, JSON bodies,
 * cron messages and incomplete (pending/work) messages keep the legacy bubble.
 */

import type { IMessageText } from '@/common/chat/chatLib';
import { hasChannelSend, stripChannelSend } from '@/renderer/utils/chat/channelSendParser';
import { hasReplySuggest, stripReplySuggest } from '@/renderer/utils/chat/replySuggestParser';
import { hasSkillSuggest, stripSkillSuggest } from '@/renderer/utils/chat/skillSuggestParser';
import { hasThinkTags, stripThinkTags } from '@/renderer/utils/chat/thinkTagFilter';
import { isPathInsideWorkspace, parseAssistantImageMarker } from '../components/fileMarker';

/** Plain single-line replies at or below this length keep the legacy bubble. */
export const TEAMMATE_FOLD_THRESHOLD = 96;

/** Structural subset of a timeline item / message the fold helpers need. */
export type TeammateFoldCandidate = {
  id?: string;
  type?: string;
  position?: string;
  status?: string;
  content?: IMessageText['content'];
  /** Nested rows of a `turn_activity_tail` pseudo item. */
  items?: ReadonlyArray<TeammateFoldCandidate>;
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Mirror the render-time text cleaning so folded excerpts and bodies agree. */
const cleanTeammateText = (raw: string): string => {
  let content = raw;
  if (hasThinkTags(content)) content = stripThinkTags(content);
  if (hasSkillSuggest(content)) content = stripSkillSuggest(content);
  if (hasReplySuggest(content)) content = stripReplySuggest(content);
  if (hasChannelSend(content)) content = stripChannelSend(content);
  return content;
};

const BLOCK_MARKDOWN_PATTERNS: ReadonlyArray<RegExp> = [
  /\r?\n/, // newline / multiple lines (multi-paragraph included)
  /(^|\n)\s{0,3}#{1,6}\s/, // heading
  /(^|\n)\s{0,3}[-*+]\s+/, // unordered list
  /(^|\n)\s{0,3}\d+[.)]\s+/, // ordered list
  /(^|\n)\s{0,3}(```|~~~)/, // fenced code block
  /(^|\n)\s{0,3}>\s?/, // blockquote
  /(^|\n)\s*\|.*\|\s*(\n|$)/, // table row
];

/** True when the text has a newline or a block-level Markdown construct. */
export const hasBlockMarkdown = (text: string): boolean =>
  BLOCK_MARKDOWN_PATTERNS.some((pattern) => pattern.test(text));

/** Incomplete messages must never collapse (the summary would jump as they fill in). */
export const isTeammateFoldPending = (status: string | undefined): boolean => status === 'pending' || status === 'work';

/** Stable body id used by both the fold body region and the bulk toolbar's aria-controls. */
export const teammateFoldBodyId = (messageId: string): string =>
  `teammate-fold-body-${messageId.replace(/[^\w-]/g, '-')}`;

/**
 * Resolve the text MessageText actually renders for a teammate message: clean
 * markers, split generated-image attachments, and keep out-of-workspace image
 * paths as plain text (matching MessageText's `files` / `text` split).
 */
const resolveTeammateDisplay = (raw: string, workspace?: string): { text: string; attachmentCount: number } => {
  const cleaned = cleanTeammateText(raw);
  const { text, files } = parseAssistantImageMarker(cleaned);
  const inside = files.filter((file_path) => isPathInsideWorkspace(file_path, workspace));
  if (inside.length > 0) return { text, attachmentCount: inside.length };
  const outside = files.filter((file_path) => !isPathInsideWorkspace(file_path, workspace));
  return {
    text: outside.length > 0 ? `${text}\n${outside.join('\n')}`.trim() : text,
    attachmentCount: 0,
  };
};

const isJsonObjectText = (text: string): boolean => {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === 'object' && parsed !== null;
  } catch {
    return false;
  }
};

/** True when this message should render as the single-line fold bar. */
export const isCollapsibleTeammateMessage = (message: TeammateFoldCandidate, workspace?: string): boolean => {
  if (message.type !== 'text' || message.position !== 'left') return false;
  const rawContent: unknown = message.content;
  if (!isRecord(rawContent)) return false;
  const content = rawContent as IMessageText['content'];
  if (content.teammateMessage !== true) return false;
  if (content.senderName === 'team_system') return false;
  if (isTeammateFoldPending(message.status)) return false;
  if (content.cronMeta) return false;
  if (typeof content.content !== 'string') return false;
  if (!content.content.trim()) return false;
  const { text, attachmentCount } = resolveTeammateDisplay(content.content, workspace);
  if (attachmentCount > 0) return false;
  if (!text.trim()) return false;
  if (isJsonObjectText(text)) return false;
  const trimmed = text.trim();
  const plainShortSingleLine = Array.from(trimmed).length <= TEAMMATE_FOLD_THRESHOLD && !hasBlockMarkdown(trimmed);
  return !plainShortSingleLine;
};

const stripLeadingMarkdown = (line: string): string => {
  let value = line.trim();
  let previous = '';
  while (value !== previous) {
    previous = value;
    value = value
      .replace(/^#{1,6}\s+/, '')
      .replace(/^>\s?/, '')
      .replace(/^[-*+]\s+/, '')
      .replace(/^\d+[.)]\s+/, '')
      .trim();
  }
  return value;
};

/**
 * Display-only single-line excerpt: first non-empty plain-text line with
 * Markdown markers stripped and whitespace collapsed. Never copied.
 */
export const buildTeammateExcerpt = (text: string): string => {
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^(```|~~~)/.test(trimmed)) continue;
    const plain = stripLeadingMarkdown(trimmed).replace(/\s+/g, ' ').trim();
    if (plain) return plain;
  }
  return '';
};

/** IDs of foldable teammate messages in timeline order (descends into tail groups). */
export const collectFoldableTeammateIds = (
  items: ReadonlyArray<TeammateFoldCandidate>,
  workspace?: string
): string[] => {
  const ids: string[] = [];
  const visit = (item: TeammateFoldCandidate): void => {
    if (item.items) {
      for (const child of item.items) visit(child);
    }
    if (typeof item.id !== 'string') return;
    if (isCollapsibleTeammateMessage(item, workspace)) ids.push(item.id);
  };
  for (const item of items) visit(item);
  return ids;
};
