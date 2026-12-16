/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Fallback stripper for the channel file-send protocol (BUG-152).
 *
 * IM channel sessions may contain legacy assistant messages where the model
 * emitted `[AIONUI_CHANNEL_SEND]` blocks (JSON payloads asking the backend to
 * upload a local file). Newer backends strip these before streaming/persisting,
 * but old rows are left untouched in the DB — this pure helper removes them
 * from display and copy so the marker can never leak into the UI.
 *
 * Rules mirror `aionui-common::channel_send::ChannelSendFilter` (case-sensitive,
 * literal markers):
 *  - from any `[AIONUI_CHANNEL_SEND]` to the next `[/AIONUI_CHANNEL_SEND]`, or
 *    to end of text when unclosed, everything is removed;
 *  - multiple blocks are removed in order; surrounding text is preserved;
 *  - a stray closing marker on its own is removed too;
 *  - nested/malformed blocks collapse deterministically to the same removal
 *    (a second opening marker before a close is swallowed with the first).
 */
const CHANNEL_SEND_BLOCK = /\[AIONUI_CHANNEL_SEND\][\s\S]*?(?:\[\/AIONUI_CHANNEL_SEND\]|$)/g;
const CHANNEL_SEND_CLOSING = /\[\/AIONUI_CHANNEL_SEND\]/g;

export const hasChannelSend = (text: string): boolean => {
  if (!text || typeof text !== 'string') return false;
  return text.includes('[AIONUI_CHANNEL_SEND]') || text.includes('[/AIONUI_CHANNEL_SEND]');
};

export const stripChannelSend = (text: string): string => {
  // No marker → return the original string untouched so existing conversations
  // render exactly as before.
  if (!text || typeof text !== 'string' || !hasChannelSend(text)) return text;
  return text.replace(CHANNEL_SEND_BLOCK, '').replace(CHANNEL_SEND_CLOSING, '');
};
