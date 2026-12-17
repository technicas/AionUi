/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/common', () => ({
  ipcBridge: {
    team: {
      setSessionMode: { invoke: vi.fn(async () => undefined) },
      ensureSession: { invoke: vi.fn(async () => undefined) },
      getConfigOptions: { invoke: vi.fn(async () => ({ config_options: [] })) },
      setConfigOption: { invoke: vi.fn(async () => ({ confirmation: 'observed', config_options: [] })) },
    },
  },
}));

import { TeamPermissionProvider, useTeamPermission } from '@/renderer/pages/team/hooks/TeamPermissionContext';

type CapturedValue = ReturnType<typeof useTeamPermission>;

describe('TeamPermissionContext identity stability (BUG-158)', () => {
  it('keeps the context value/port stable across runtimeStarting set updates and reads the latest set', () => {
    const captured: CapturedValue[] = [];
    const Probe = () => {
      captured.push(useTeamPermission());
      return null;
    };
    const allConversationIds = ['leader-conv', 'conv-a', 'conv-b'];
    const build = (starting: string[]) => (
      <TeamPermissionProvider
        team_id='team-1'
        isLeaderAgent={false}
        leaderConversationId='leader-conv'
        allConversationIds={allConversationIds}
        runtimeStartingConversationIds={new Set(starting)}
      >
        <Probe />
      </TeamPermissionProvider>
    );

    const { rerender } = render(build(['conv-a']));
    const first = captured.at(-1)!;
    expect(first).not.toBeNull();
    expect(first.configOptionsPort.isConfigOptionBlocked?.('conv-a', 'mode', 'mode')).toBe(true);
    expect(first.configOptionsPort.isConfigOptionBlocked?.('conv-b', 'mode', 'mode')).toBe(false);
    expect(first.configOptionsPort.isConfigOptionBlocked?.('leader-conv', 'mode', 'mode')).toBe(true);

    // New Set identity from a slotWork broadcast with different members.
    rerender(build(['conv-b']));
    const second = captured.at(-1)!;
    expect(second).toBe(first);
    expect(second.configOptionsPort).toBe(first.configOptionsPort);
    expect(second.warmupSession).toBe(first.warmupSession);
    expect(second.propagateMode).toBe(first.propagateMode);

    // The stable port still consults the latest starting set.
    expect(second.configOptionsPort.isConfigOptionBlocked?.('conv-a', 'mode', 'mode')).toBe(false);
    expect(second.configOptionsPort.isConfigOptionBlocked?.('conv-b', 'mode', 'mode')).toBe(true);
    expect(second.configOptionsPort.isConfigOptionBlocked?.('leader-conv', 'mode', 'mode')).toBe(true);
  });
});
