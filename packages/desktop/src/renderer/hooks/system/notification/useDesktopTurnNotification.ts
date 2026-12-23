/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { ipcBridge } from '@/common';
import type { TTeam } from '@/common/types/team/teamTypes';
import { configService } from '@/common/config/configService';
import { useOptionalAuth } from '@/renderer/hooks/context/AuthContext';
import { isElectronDesktop } from '@/renderer/utils/platform';
import { getSnapshotConversationName } from '@/renderer/pages/conversation/GroupedHistory/hooks/useConversationListSync';
import { createBrowserNotificationController, truncateConversationName } from './browserNotificationCore';

/**
 * Desktop-only: fire a native system notification when an agent turn finishes.
 * Reuses the same turn-finish detection as the WebUI path
 * (`createBrowserNotificationController`) rather than inventing a second one.
 *
 * The renderer only reports "a turn finished"; the main-process notification
 * bridge decides whether to actually show it (it skips when the main window is
 * focused and respects `system.notificationEnabled`). Clicks are handled by
 * `useNotificationClick`, which navigates to the originating conversation.
 *
 * No-op outside the Electron desktop runtime (the WebUI uses
 * `useBrowserNotification` instead).
 */
export const useDesktopTurnNotification = (): void => {
  const { t } = useTranslation();
  const auth = useOptionalAuth();
  const user_id = auth?.user?.id ?? 'system_default_user';

  // REQ-022: teammate reports are opt-in. The backend team list is the source
  // of truth for which conversations are teammates (role + conversation_id);
  // this shares the `teams/<user>` SWR key with the team hooks, so opening a
  // team page populates the same cache instead of fetching twice.
  const { data: teams } = useSWR<TTeam[]>(
    isElectronDesktop() ? `teams/${user_id}` : null,
    () => ipcBridge.team.list.invoke({ user_id }),
    { revalidateOnFocus: false }
  );
  const teammateConversationIds = useMemo(() => {
    const ids = new Set<string>();
    for (const team of teams ?? []) {
      for (const assistant of team.assistants ?? []) {
        // Only an explicit `teammate` role suppresses: a missing/unknown role
        // is treated as non-teammate so a notification is never swallowed by
        // bad data. The Lead (`leader` after teamMapper) keeps the global switch.
        if (assistant.role === 'teammate' && assistant.conversation_id) {
          ids.add(assistant.conversation_id);
        }
      }
    }
    return ids;
  }, [teams]);

  useEffect(() => {
    if (!isElectronDesktop()) return;

    const streamEmitter = ipcBridge.conversation?.responseStream;
    if (!streamEmitter) return;

    const controller = createBrowserNotificationController({
      // Cheap renderer-side gate; the main process still re-checks the setting
      // and the window-focus condition before showing anything.
      shouldShow: (kind, conversationId, origin) => {
        if (configService.get('system.notificationEnabled') === false) return false;
        // BUG-044 / REQ-055: a `team_mailbox` turn is the Lead being woken by a
        // teammate report (or a user message sent from the team page while
        // watching it), and an `auto_continue` turn is the team auto-continue
        // watchdog driving the next turn on its own — neither is a reply to the
        // user, so never notify. A missing origin means an older backend; treat
        // it as unknown and keep the normal behaviour.
        if (kind === 'turnCompleted' && (origin === 'team_mailbox' || origin === 'auto_continue')) return false;
        // A teammate's finished turn is a report to the Lead, not a reply to
        // the user: it is off unless explicitly enabled. A teammate asking for
        // permission or an answer is NOT a report — suppressing it would leave
        // the task stuck with no signal, so confirmations keep the global rule.
        if (kind === 'turnCompleted' && conversationId && teammateConversationIds.has(conversationId)) {
          return configService.get('system.teamReportNotificationEnabled') === true;
        }
        return true;
      },
      bodyFor: (kind, conversationId) => {
        const name = conversationId ? getSnapshotConversationName(conversationId) : undefined;
        if (kind === 'confirmation') {
          return name
            ? t('settings.browserNotification.bodyConfirmationNamed', { name: truncateConversationName(name) })
            : t('settings.browserNotification.bodyConfirmation');
        }
        return name
          ? t('settings.browserNotification.bodyTurnCompletedNamed', { name: truncateConversationName(name) })
          : t('settings.browserNotification.bodyTurnCompleted');
      },
      show: ({ body, conversationId }) => {
        // Both turn-completed and confirmation (permission / question) kinds
        // fire a native notification. The main process still gates on the
        // setting and skips when the window is focused.
        void ipcBridge.notification.show.invoke({ title: 'AionUi', body, conversation_id: conversationId });
      },
    });

    const disposeStream = streamEmitter.on(controller.onStreamMessage);
    return () => {
      disposeStream();
    };
  }, [t, teammateConversationIds]);
};
