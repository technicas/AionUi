/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { configService } from '@/common/config/configService';
import { useConfig } from '@/renderer/hooks/config/useConfig';
import { useCallback } from 'react';

export type ChatSendKey = 'enter' | 'ctrlEnter';

/**
 * Which key sends a chat message (upstream #3668).
 *
 * - `enter` (default): Enter sends, Shift+Enter inserts a newline — the previous
 *   behaviour, kept as the default so nothing changes for existing users.
 * - `ctrlEnter`: Enter inserts a newline, Ctrl+Enter (Cmd+Enter on macOS) sends.
 *
 * Touch-first devices are handled separately in `useCompositionInput`: Enter always
 * inserts a newline there and the send button sends, regardless of this setting.
 */
export const DEFAULT_CHAT_SEND_KEY: ChatSendKey = 'enter';

export const normalizeChatSendKey = (value: unknown): ChatSendKey =>
  value === 'ctrlEnter' ? 'ctrlEnter' : DEFAULT_CHAT_SEND_KEY;

export const useChatSendKey = (): [ChatSendKey, (key: ChatSendKey) => void] => {
  const [stored, setStored] = useConfig('chat.sendKey');

  const setSendKey = useCallback(
    (key: ChatSendKey) => {
      void setStored(key).catch(() => {
        // Keep the choice in memory when persistence fails; the input still updates.
        configService.setLocal('chat.sendKey', key);
      });
    },
    [setStored]
  );

  return [normalizeChatSendKey(stored), setSendKey];
};
