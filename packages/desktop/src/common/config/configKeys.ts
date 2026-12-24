import type { Theme } from '@/common/theme/types';

export type ConfigKeyMap = {
  language: string;
  'ui.zoomFactor': number | undefined;
  'ui.fontSize.app': number | undefined;
  'ui.fontSize.chat': number | undefined;
  'ui.fontSize.markdown': number | undefined;
  'ui.fontSize.code': number | undefined;
  'ui.fontFamily.app': string | undefined;
  'ui.fontFamily.chat': string | undefined;
  'ui.fontFamily.markdown': string | undefined;
  'ui.fontFamily.code': string | undefined;
  'ui.fontWeight.app': string | undefined;
  'ui.fontWeight.chat': string | undefined;
  'ui.fontWeight.markdown': string | undefined;
  'ui.fontWeight.code': string | undefined;
  'window.bounds': { x?: number; y?: number; width: number; height: number } | undefined;
  'webui.desktop.enabled': boolean | undefined;
  'webui.desktop.allowRemote': boolean | undefined;
  'webui.desktop.port': number | undefined;
  'theme.activeId': string;
  'theme.userThemes': Theme[];
  'workspace.pasteConfirm': boolean | undefined;
  'guid.lastAssistantId': string | undefined;
  /** User-defined order for the enabled assistant picker surfaces. */
  'assistants.enabledOrder': string[] | undefined;
  'upload.saveToWorkspace': boolean | undefined;
  'system.closeToTray': boolean | undefined;
  'system.notificationEnabled': boolean | undefined;
  /** REQ-022: notify when a teammate reports to the Lead (default off). */
  'system.teamReportNotificationEnabled': boolean | undefined;
  'system.cronNotificationEnabled': boolean | undefined;
  'system.keepAwake': boolean | undefined;
  /** Team parallel view: how many member columns share the viewport (2–5). */
  'team.parallelColumns': number | undefined;
  /** fork.80 legacy key for team page content width: compatibility read only (see useContentWidth). */
  'team.contentWidth': 'narrow' | 'medium' | 'wide' | 'full' | undefined;
  /** Team auto-continue (REQ-055): master switch + budget (validated server-side). */
  'team.autoContinue.enabled': boolean | undefined;
  'team.autoContinue.maxTurns': number | undefined;
  'team.autoContinue.maxWallClockHours': number | undefined;
  'team.autoContinue.maxNoProgress': number | undefined;
  /** Sending while the agent is busy: queue after the turn, or interject now. */
  'chat.sendMode': 'queue' | 'immediate' | undefined;
  /**
   * Which key sends a chat message.
   *
   * `enter` (default): Enter sends, Shift+Enter inserts a newline.
   * `ctrlEnter`: Enter inserts a newline, Ctrl/Cmd+Enter sends.
   * Touch-first devices ignore this and keep Enter as a newline.
   */
  'chat.sendKey': 'enter' | 'ctrlEnter' | undefined;
  /** REQ-037: conversation stream presentation — classic (default) or activity summary. */
  'chat.sessionDisplayMode': 'classic' | 'activity' | undefined;
  /** Conversation content max width tier for all chats and the team page (fork.81). */
  'chat.contentWidth': 'narrow' | 'medium' | 'wide' | 'full' | undefined;
  'skillsMarket.enabled': boolean | undefined;
  'pet.enabled': boolean | undefined;
  'pet.size': number | undefined;
  'pet.dnd': boolean | undefined;
  'pet.confirmEnabled': boolean | undefined;
  // Removed: 'system.autoPreviewOfficeFiles'. It gated "auto-open a preview tab
  // when an Office file appears in the workspace", a behaviour that was dropped
  // along with its hook — leaving the toggle would have been a switch the user
  // can flip with nothing behind it. Existing values may still sit in older
  // installs' stored preferences; nothing reads them, and the migration ignores
  // unknown keys, so they are inert.
  // One-shot completion flags for legacy → backend migrations. Kept in the
  // local config file (not the backend client-preferences bag) so a downgrade
  // to a pre-flag build still re-reads the legacy data unchanged. See
  // `migrateProviders` / `migrateAssistantsToBackend` (ELECTRON-1KT).
  'migration.providersMigrated_v1': boolean | undefined;
  'migration.assistantsMigrated_v1': boolean | undefined;
};

export type ConfigKey = keyof ConfigKeyMap;
