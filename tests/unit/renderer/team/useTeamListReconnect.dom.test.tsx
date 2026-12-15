/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-150: team list refreshes immediately on realtime reconnect.
 *
 * @vitest-environment jsdom
 */

import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TTeam } from '@/common/types/team/teamTypes';
import { useTeamList } from '@/renderer/pages/team/hooks/useTeamList';

const mockChannels = vi.hoisted(() => {
  const listeners = new Map<string, Set<() => void>>();
  return { listeners };
});

vi.mock('@/renderer/hooks/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

vi.mock('@/common', () => {
  const channel = (name: string) => ({
    on: (cb: () => void) => {
      if (!mockChannels.listeners.has(name)) mockChannels.listeners.set(name, new Set());
      mockChannels.listeners.get(name)!.add(cb);
      return () => {
        mockChannels.listeners.get(name)?.delete(cb);
      };
    },
  });
  return {
    ipcBridge: {
      cron: { removeJob: { invoke: vi.fn() } },
      realtime: { reconnected: channel('reconnected') },
      team: {
        list: { invoke: vi.fn() },
        remove: { invoke: vi.fn() },
        listChanged: channel('listChanged'),
        created: channel('created'),
        removed: channel('removed'),
        renamed: channel('renamed'),
      },
    },
  };
});

vi.mock('@/renderer/pages/conversation/utils/conversationCache', () => ({
  getConversationOrNull: vi.fn(),
}));

import { ipcBridge } from '@/common';

const team = (): TTeam =>
  ({
    id: 'team-1',
    user_id: 'user-1',
    name: 'Team',
    workspace: '/tmp/team',
    workspace_mode: 'shared',
    created_at: 1,
    updated_at: 1,
    assistants: [],
  }) as TTeam;

const swrWrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
);

describe('useTeamList reconnect refresh', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockChannels.listeners.clear();
    vi.mocked(ipcBridge.team.list.invoke).mockResolvedValue([team()]);
  });

  it('revalidates the list when realtime.reconnected fires', async () => {
    const { unmount } = renderHook(() => useTeamList(), { wrapper: swrWrapper });
    await waitFor(() => expect(ipcBridge.team.list.invoke).toHaveBeenCalledTimes(1));

    await act(async () => {
      for (const cb of mockChannels.listeners.get('reconnected') ?? []) cb();
    });

    await waitFor(() => expect(ipcBridge.team.list.invoke).toHaveBeenCalledTimes(2));
    unmount();
  });
});
