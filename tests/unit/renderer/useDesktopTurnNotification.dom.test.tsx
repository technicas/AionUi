/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const streamHandlers: Array<(e: unknown) => void> = [];
const showInvoke = vi.fn();
let isDesktop = true;
let settings: Record<string, boolean | undefined> = {};
let teams: Array<{ assistants: Array<{ role?: string; conversation_id: string }> }> = [];
let snapshotName: string | undefined;

vi.mock('@/common', () => ({
  ipcBridge: {
    conversation: {
      responseStream: {
        on: (h: (e: unknown) => void) => {
          streamHandlers.push(h);
          return () => {};
        },
      },
    },
    notification: {
      show: { invoke: (...args: unknown[]) => showInvoke(...args) },
    },
  },
}));
vi.mock('@/renderer/utils/platform', () => ({ isElectronDesktop: () => isDesktop }));
vi.mock('@/common/config/configService', () => ({ configService: { get: (key: string) => settings[key] } }));
vi.mock('@/renderer/hooks/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'system_default_user' } }),
  useOptionalAuth: () => ({ user: { id: 'system_default_user' } }),
}));
// The hook shares the team-list SWR cache; the mock exposes a mutable list.
vi.mock('swr', () => ({ default: () => ({ data: teams }) }));
vi.mock('@/renderer/pages/conversation/GroupedHistory/hooks/useConversationListSync', () => ({
  getSnapshotConversationName: () => snapshotName,
}));
// Interpolate the name so tests can assert both the key chosen and the value passed.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, params?: { name?: string }) => (params?.name ? `${k}::${params.name}` : k) }),
}));

import { useDesktopTurnNotification } from '@/renderer/hooks/system/notification/useDesktopTurnNotification';

const emitStream = (message: unknown) => streamHandlers.forEach((h) => h(message));

beforeEach(() => {
  streamHandlers.length = 0;
  showInvoke.mockClear();
  isDesktop = true;
  settings = { 'system.notificationEnabled': true, 'system.teamReportNotificationEnabled': false };
  teams = [];
  snapshotName = undefined;
});

describe('useDesktopTurnNotification', () => {
  it('invokes the native notification on a finish stream message when unfocused', () => {
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 's1', turn_id: 't1' });
    expect(showInvoke).toHaveBeenCalledTimes(1);
    expect(showInvoke).toHaveBeenCalledWith({
      title: 'AionUi',
      body: 'settings.browserNotification.bodyTurnCompleted',
      conversation_id: 's1',
    });
  });

  it('suppresses a team_mailbox turn-completed notification (BUG-044)', () => {
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 's1', turn_id: 't1', origin: 'team_mailbox' });
    expect(showInvoke).not.toHaveBeenCalled();
  });

  it('suppresses an auto_continue turn-completed notification (REQ-055)', () => {
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 's1', turn_id: 't1', origin: 'auto_continue' });
    expect(showInvoke).not.toHaveBeenCalled();
  });

  it('still notifies a confirmation carrying origin=auto_continue', () => {
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'acp_permission', conversation_id: 's1', msg_id: 'm1', origin: 'auto_continue' });
    expect(showInvoke).toHaveBeenCalledWith({
      title: 'AionUi',
      body: 'settings.browserNotification.bodyConfirmation',
      conversation_id: 's1',
    });
  });

  it('notifies for a rest-origin turn-completed notification', () => {
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 's1', turn_id: 't1', origin: 'rest' });
    expect(showInvoke).toHaveBeenCalledWith({
      title: 'AionUi',
      body: 'settings.browserNotification.bodyTurnCompleted',
      conversation_id: 's1',
    });
  });

  it('notifies when origin is missing (older backend compatibility)', () => {
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 's1', turn_id: 't1' });
    expect(showInvoke).toHaveBeenCalledTimes(1);
  });

  it('still notifies a confirmation carrying origin=team_mailbox', () => {
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'acp_permission', conversation_id: 's1', msg_id: 'm1', origin: 'team_mailbox' });
    expect(showInvoke).toHaveBeenCalledWith({
      title: 'AionUi',
      body: 'settings.browserNotification.bodyConfirmation',
      conversation_id: 's1',
    });
  });

  it('keeps a team_mailbox turn suppressed even when team report notifications are enabled', () => {
    teams = [{ assistants: [{ role: 'teammate', conversation_id: 'tm1' }] }];
    settings['system.teamReportNotificationEnabled'] = true;
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 'tm1', turn_id: 't1', origin: 'team_mailbox' });
    expect(showInvoke).not.toHaveBeenCalled();
  });

  it('notifies on a confirmation (acp_permission) message when unfocused', () => {
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'acp_permission', conversation_id: 's1', msg_id: 'm1' });
    expect(showInvoke).toHaveBeenCalledWith({
      title: 'AionUi',
      body: 'settings.browserNotification.bodyConfirmation',
      conversation_id: 's1',
    });
  });

  it('notifies on an ask (agent question) message when unfocused', () => {
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'ask', conversation_id: 's1', msg_id: 'm2' });
    expect(showInvoke).toHaveBeenCalledWith({
      title: 'AionUi',
      body: 'settings.browserNotification.bodyConfirmation',
      conversation_id: 's1',
    });
  });

  it('names the conversation in a confirmation notification when the name is known', () => {
    snapshotName = 'My Chat';
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'acp_permission', conversation_id: 's1', msg_id: 'm3' });
    expect(showInvoke).toHaveBeenCalledWith({
      title: 'AionUi',
      body: 'settings.browserNotification.bodyConfirmationNamed::My Chat',
      conversation_id: 's1',
    });
  });

  it('does not notify when the notification setting is disabled', () => {
    settings['system.notificationEnabled'] = false;
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 's1', turn_id: 't1' });
    expect(showInvoke).not.toHaveBeenCalled();
  });

  it('is a no-op outside the Electron desktop runtime', () => {
    isDesktop = false;
    renderHook(() => useDesktopTurnNotification());
    expect(streamHandlers).toHaveLength(0);
    emitStream({ type: 'finish', conversation_id: 's1', turn_id: 't1' });
    expect(showInvoke).not.toHaveBeenCalled();
  });

  it('stays silent for a teammate report while the team switch is off (default)', () => {
    teams = [{ assistants: [{ role: 'teammate', conversation_id: 'tm1' }] }];
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 'tm1', turn_id: 't1' });
    expect(showInvoke).not.toHaveBeenCalled();
  });

  it('notifies for a teammate report when the team switch is on', () => {
    teams = [{ assistants: [{ role: 'teammate', conversation_id: 'tm1' }] }];
    settings['system.teamReportNotificationEnabled'] = true;
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 'tm1', turn_id: 't1' });
    expect(showInvoke).toHaveBeenCalledWith({
      title: 'AionUi',
      body: 'settings.browserNotification.bodyTurnCompleted',
      conversation_id: 'tm1',
    });
  });

  it('keeps the Lead conversation on the global switch regardless of the team switch', () => {
    teams = [{ assistants: [{ role: 'leader', conversation_id: 'lead1' }] }];
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 'lead1', turn_id: 't1' });
    expect(showInvoke).toHaveBeenCalledTimes(1);
  });

  it('still notifies for a teammate confirmation while the team report switch is off', () => {
    teams = [{ assistants: [{ role: 'teammate', conversation_id: 'tm1' }] }];
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'acp_permission', conversation_id: 'tm1', msg_id: 'm-conf' });
    expect(showInvoke).toHaveBeenCalledWith({
      title: 'AionUi',
      body: 'settings.browserNotification.bodyConfirmation',
      conversation_id: 'tm1',
    });
  });

  it('suppresses a teammate confirmation when the global switch is off', () => {
    teams = [{ assistants: [{ role: 'teammate', conversation_id: 'tm1' }] }];
    settings['system.notificationEnabled'] = false;
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'acp_permission', conversation_id: 'tm1', msg_id: 'm-conf' });
    expect(showInvoke).not.toHaveBeenCalled();
  });

  it('notifies when the team row has no role (missing data must not silence)', () => {
    teams = [{ assistants: [{ conversation_id: 'unknown1' }] }];
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 'unknown1', turn_id: 't1' });
    expect(showInvoke).toHaveBeenCalledTimes(1);
  });

  it('honours the global switch for a Lead conversation', () => {
    teams = [{ assistants: [{ role: 'leader', conversation_id: 'lead1' }] }];
    settings['system.notificationEnabled'] = false;
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 'lead1', turn_id: 't1' });
    expect(showInvoke).not.toHaveBeenCalled();
  });

  it('keeps a standalone conversation on the global switch', () => {
    teams = [{ assistants: [{ role: 'teammate', conversation_id: 'tm1' }] }];
    renderHook(() => useDesktopTurnNotification());
    emitStream({ type: 'finish', conversation_id: 'solo1', turn_id: 't1' });
    expect(showInvoke).toHaveBeenCalledTimes(1);
  });
});
