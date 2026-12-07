/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { TChatConversation } from '@/common/config/storage';
import { emitter } from '@/renderer/utils/emitter';
import { Message, Modal } from '@arco-design/web-react';
import { useCallback } from 'react';
import type { TFunction } from 'i18next';

type DeleteConversationOptions = {
  conversations: TChatConversation[];
  /** Conversation currently open in the route, if any. */
  activeId?: string;
  navigate: (path: string, options?: { replace?: boolean }) => void;
  t: TFunction;
};

/**
 * Permanent, single-conversation delete (REQ-019).
 *
 * Confirmation is mandatory and spells out that the conversation cannot be
 * restored; the delete button is the danger variant. Success refreshes the
 * sidebar and, when the deleted row was the one on screen, moves to the
 * neighbouring conversation (or /guid when none is left). Failures surface the
 * backend reason instead of closing silently.
 */
export const useConversationDelete = ({ conversations, activeId, navigate, t }: DeleteConversationOptions) => {
  return useCallback(
    (conversation: TChatConversation) => {
      Modal.confirm({
        title: t('conversation.history.deleteConfirmTitle'),
        content: t('conversation.history.deleteConfirmContent', { name: conversation.name }),
        okText: t('conversation.history.deletePermanently'),
        cancelText: t('common.cancel'),
        okButtonProps: { status: 'danger' },
        onOk: async () => {
          try {
            const removed = await ipcBridge.conversation.remove.invoke({ id: conversation.id });
            if (removed === false) {
              throw new Error(t('conversation.history.deleteFailed', { reason: 'NOT_FOUND' }));
            }
            emitter.emit('chat.history.refresh');
            Message.success(t('conversation.history.deleteSuccess'));
            if (activeId === conversation.id) {
              const index = conversations.findIndex((item) => item.id === conversation.id);
              const next = conversations[index - 1] ?? conversations[index + 1];
              navigate(next ? `/conversation/${next.id}` : '/guid', { replace: true });
            }
          } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            Message.error(t('conversation.history.deleteFailed', { reason }));
            // Keep the dialog open so the user can retry or cancel.
            throw error;
          }
        },
      });
    },
    [activeId, conversations, navigate, t]
  );
};
