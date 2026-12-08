/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IMessageText, TMessage } from '@/common/chat/chatLib';
import { stripThinkTags } from './thinkTagFilter';

/**
 * In-band reply suggestion marker.
 *
 * The agent emits `[REPLY_SUGGEST]短文本[/REPLY_SUGGEST]` when it explicitly
 * recommends one concrete reply. The marker is stripped from display and copy;
 * the SendBox shows the text as a read-only grey placeholder that the user can
 * turn into a real draft from its context menu. The UI shows the first
 * qualifying entry; the parser returns the filtered list so a future
 * multi-suggestion surface does not need a second implementation.
 *
 * Filtering mirrors the rules observed in Claude Desktop's suggested-replies
 * handler (`CUe`): trim → reject `/` or `:` prefixes → ≤40 characters → NFC
 * normalization → dedupe → at most 5 entries.
 */
export const REPLY_SUGGEST_MAX_LENGTH = 40;
export const MAX_REPLY_SUGGEST_COUNT = 5;

const REPLY_SUGGEST_BLOCK = /\[REPLY_SUGGEST\]\s*([\s\S]*?)\s*\[\/REPLY_SUGGEST\]/gi;
const REPLY_SUGGEST_ALL = /\[REPLY_SUGGEST\][\s\S]*?\[\/REPLY_SUGGEST\]/gi;
/** Control characters (including line breaks) disqualify a suggestion. */
const hasControlChars = (value: string): boolean => {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
};

/** Character count, not UTF-16 code units, so CJK text is measured sanely. */
const charLength = (value: string): number => Array.from(value).length;

const normalizeSuggestion = (value: string): string =>
  value
    .normalize('NFC')
    .trim()
    .replace(/[ 　]+/g, ' ');

const validateSuggestion = (value: string): string | null => {
  if (!value || charLength(value) > REPLY_SUGGEST_MAX_LENGTH) return null;
  // A suggestion is one short line of plain text: no line breaks / control
  // characters, no mention syntax (`@`), and neither `/` nor `:` may start it —
  // those would open a different composer mode (command/menu) when materialised.
  if (hasControlChars(value)) return null;
  if (value.startsWith('/') || value.startsWith(':') || value.includes('@')) return null;
  return value;
};

/** All qualifying suggestions in order, NFC-normalized, deduped, at most 5. */
export const parseReplySuggests = (text: string): string[] => {
  if (!text || typeof text !== 'string') return [];

  const suggestions: string[] = [];
  const seen = new Set<string>();
  for (const match of text.matchAll(REPLY_SUGGEST_BLOCK)) {
    const suggestion = validateSuggestion(normalizeSuggestion(match[1]));
    if (!suggestion || seen.has(suggestion)) continue;
    seen.add(suggestion);
    suggestions.push(suggestion);
    if (suggestions.length >= MAX_REPLY_SUGGEST_COUNT) break;
  }
  return suggestions;
};

/** First qualifying suggestion — what the placeholder shows. */
export const parseReplySuggest = (text: string): string | null => parseReplySuggests(text)[0] ?? null;

export const stripReplySuggest = (text: string): string => {
  // No marker → return the original string untouched: phase 1 must not change
  // rendering or copying for any existing conversation.
  if (!text || typeof text !== 'string' || !hasReplySuggest(text)) return text;
  return text
    .replace(REPLY_SUGGEST_ALL, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

export const hasReplySuggest = (text: string): boolean => /\[REPLY_SUGGEST\]/i.test(text);

const isAssistantText = (message: TMessage): message is IMessageText =>
  message.type === 'text' && message.position === 'left' && !message.hidden;

/**
 * Suggestion from the latest non-empty assistant text message, or null.
 *
 * Only the latest text is consulted: a recommendation from an older reply must
 * not resurface after the agent has said something newer. While the turn is
 * still streaming the suggestion is withheld, so the placeholder cannot appear
 * and then change mid-answer.
 */
export const getLatestReplySuggest = (messageList: TMessage[], loading: boolean): string | null => {
  if (loading) return null;

  for (let index = messageList.length - 1; index >= 0; index -= 1) {
    const message = messageList[index];
    if (!isAssistantText(message)) continue;

    const raw = typeof message.content?.content === 'string' ? message.content.content : '';
    const content = stripThinkTags(raw);
    if (!content.trim()) continue;

    // Latest readable assistant text wins; if it has no marker, show nothing.
    return parseReplySuggest(content);
  }

  return null;
};
