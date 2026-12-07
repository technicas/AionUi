/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { configService } from '@/common/config/configService';
import { useConfig } from '@/renderer/hooks/config/useConfig';
import { useCallback } from 'react';

export type ChatSendMode = 'queue' | 'immediate';

/**
 * How a message sent while the agent is replying is handled.
 *
 * - `queue` (default): wait for the current turn to finish, then send.
 * - `immediate`: deliver into the running turn ("interject"). Only backends
 *   whose runtime reports `supports_midturn_delivery` can do this; everyone
 *   else falls back to queueing with an explicit notice.
 *
 * The default is the safe one: queueing never interrupts work the user did not
 * ask to interrupt.
 */
export const DEFAULT_CHAT_SEND_MODE: ChatSendMode = 'queue';

export const normalizeChatSendMode = (value: unknown): ChatSendMode =>
  value === 'immediate' ? 'immediate' : DEFAULT_CHAT_SEND_MODE;

export const useChatSendMode = (): [ChatSendMode, (mode: ChatSendMode) => void] => {
  const [stored, setStored] = useConfig('chat.sendMode');

  const setMode = useCallback(
    (mode: ChatSendMode) => {
      void setStored(mode).catch(() => {
        // Keep the choice in memory when persistence fails; the view still updates.
        configService.setLocal('chat.sendMode', mode);
      });
    },
    [setStored]
  );

  return [normalizeChatSendMode(stored), setMode];
};
