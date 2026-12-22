/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getConversationInvokeMock = vi.fn();
const navigateMock = vi.fn();
const notificationClickHandlerRef: {
  current: ((payload: { conversation_id?: string }) => void) | undefined;
} = { current: undefined };

vi.mock('@/common', () => ({
  ipcBridge: {
    conversation: {
      get: { invoke: (...args: unknown[]) => getConversationInvokeMock(...args) },
    },
    notification: {
      clicked: {
        on: (handler: (payload: { conversation_id?: string }) => void) => {
          notificationClickHandlerRef.current = handler;
          return vi.fn();
        },
      },
    },
  },
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => navigateMock,
}));

import {
  resolveConversationNavigationPath,
  resolveConversationNavigationPathById,
  resolveTeamIdFromConversation,
  resolveTeamIdFromConversationExtra,
} from '@/renderer/pages/team/utils/teamConversationNavigation';
import { useNotificationClick } from '@/renderer/hooks/system/notification/useNotificationClick';

beforeEach(() => {
  getConversationInvokeMock.mockReset();
  getConversationInvokeMock.mockResolvedValue(null);
  navigateMock.mockReset();
  notificationClickHandlerRef.current = undefined;
});

describe('teamConversationNavigation', () => {
  it('resolves team_id / teamId from conversation extra and trims it', () => {
    expect(resolveTeamIdFromConversationExtra({ team_id: ' team-1 ' })).toBe('team-1');
    expect(resolveTeamIdFromConversationExtra({ teamId: 'team-2' })).toBe('team-2');
    expect(resolveTeamIdFromConversationExtra({ team_id: '   ' })).toBeUndefined();
    expect(resolveTeamIdFromConversationExtra(undefined)).toBeUndefined();
  });

  it('routes team-owned conversations to /team/<id> and standalone conversations to /conversation/<id>', () => {
    expect(resolveConversationNavigationPath('conv-1', { extra: { team_id: 'team-1' } } as never)).toBe('/team/team-1');
    expect(resolveConversationNavigationPath('conv-1', { extra: { teamId: 'team-2' } } as never)).toBe('/team/team-2');
    expect(resolveConversationNavigationPath('conv-1', { extra: {} } as never)).toBe('/conversation/conv-1');
    expect(resolveConversationNavigationPath('conv-1', null)).toBe('/conversation/conv-1');
    expect(resolveTeamIdFromConversation({ extra: { team_id: 'team-3' } } as never)).toBe('team-3');
  });

  it('resolves id-only navigation targets through conversation.get and falls back on failure', async () => {
    getConversationInvokeMock.mockResolvedValueOnce({ id: 'conv-team', extra: { teamId: 'team-9' } });
    await expect(resolveConversationNavigationPathById('conv-team')).resolves.toBe('/team/team-9');

    getConversationInvokeMock.mockResolvedValueOnce({ id: 'conv-plain', extra: {} });
    await expect(resolveConversationNavigationPathById('conv-plain')).resolves.toBe('/conversation/conv-plain');

    getConversationInvokeMock.mockRejectedValueOnce(new Error('network'));
    await expect(resolveConversationNavigationPathById('conv-unknown')).resolves.toBe('/conversation/conv-unknown');
  });

  it('notification clicks open the team page for team-owned conversations', async () => {
    getConversationInvokeMock.mockResolvedValue({ id: 'conv-team', extra: { team_id: 'team-9' } });
    renderHook(() => useNotificationClick());

    notificationClickHandlerRef.current?.({ conversation_id: 'conv-team' });

    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/team/team-9'));
  });

  it('notification clicks keep the ordinary route for standalone conversations', async () => {
    getConversationInvokeMock.mockResolvedValue({ id: 'conv-plain', extra: {} });
    renderHook(() => useNotificationClick());

    notificationClickHandlerRef.current?.({ conversation_id: 'conv-plain' });

    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/conversation/conv-plain'));
  });
});
