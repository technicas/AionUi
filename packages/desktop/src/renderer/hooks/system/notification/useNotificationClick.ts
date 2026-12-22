/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ipcBridge } from '@/common';
import { resolveConversationNavigationPathById } from '@/renderer/pages/team/utils/teamConversationNavigation';

/**
 * Hook to listen for notification click events from main process.
 * Navigates to the corresponding conversation page when a notification is clicked.
 */
export const useNotificationClick = () => {
  const navigate = useNavigate();

  const handler = useCallback(
    (payload: { conversation_id?: string }) => {
      console.log('[useNotificationClick] Received notification click:', payload);
      if (payload.conversation_id) {
        // Navigate to the conversation page / 导航到会话页面
        // Team-owned conversations land on their team page; opening the
        // standalone chat would route sends through the ordinary API (403).
        console.log('[useNotificationClick] Navigating to conversation:', payload.conversation_id);
        void resolveConversationNavigationPathById(payload.conversation_id).then((path) => navigate(path));
      } else {
        console.warn('[useNotificationClick] No conversation_id in payload');
      }
    },
    [navigate]
  );

  useEffect(() => {
    console.log('[useNotificationClick] Registering notification click handler');
    return ipcBridge.notification.clicked.on(handler);
  }, [handler]);
};
