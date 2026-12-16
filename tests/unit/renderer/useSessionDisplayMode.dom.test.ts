/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { storedRef, setMock, setLocalMock } = vi.hoisted(() => ({
  storedRef: { current: undefined as unknown },
  setMock: vi.fn(async () => undefined),
  setLocalMock: vi.fn(),
}));

vi.mock('@/renderer/hooks/config/useConfig', () => ({
  useConfig: () => [storedRef.current, setMock],
}));

vi.mock('@/common/config/configService', () => ({
  configService: { setLocal: setLocalMock },
}));

import {
  DEFAULT_SESSION_DISPLAY_MODE,
  isTurnActivityKillSwitchDisabled,
  normalizeSessionDisplayMode,
  resolveSessionDisplayMode,
  SESSION_DISPLAY_MODE_CONFIG_KEY,
  useSessionDisplayMode,
} from '@/renderer/hooks/chat/useSessionDisplayMode';

beforeEach(() => {
  storedRef.current = undefined;
  setMock.mockClear();
  setLocalMock.mockClear();
  delete (globalThis as { __AIONUI_TURN_ACTIVITY_DISABLED__?: boolean }).__AIONUI_TURN_ACTIVITY_DISABLED__;
});

afterEach(() => {
  delete (globalThis as { __AIONUI_TURN_ACTIVITY_DISABLED__?: boolean }).__AIONUI_TURN_ACTIVITY_DISABLED__;
});

describe('normalizeSessionDisplayMode', () => {
  it('defaults to classic and keeps both valid modes', () => {
    expect(DEFAULT_SESSION_DISPLAY_MODE).toBe('classic');
    expect(normalizeSessionDisplayMode('classic')).toBe('classic');
    expect(normalizeSessionDisplayMode('activity')).toBe('activity');
    for (const bad of [undefined, null, '', 'ACTIVITY', 'summary', true, 123]) {
      expect(normalizeSessionDisplayMode(bad)).toBe('classic');
    }
  });
});

describe('resolveSessionDisplayMode', () => {
  it('falls back to classic when the kill switch is off', () => {
    expect(resolveSessionDisplayMode('activity', false)).toBe('activity');
    expect(resolveSessionDisplayMode('activity', true)).toBe('classic');
    expect(resolveSessionDisplayMode('classic', false)).toBe('classic');
  });

  it('reads the global kill switch flag', () => {
    expect(isTurnActivityKillSwitchDisabled()).toBe(false);
    (globalThis as { __AIONUI_TURN_ACTIVITY_DISABLED__?: boolean }).__AIONUI_TURN_ACTIVITY_DISABLED__ = true;
    expect(isTurnActivityKillSwitchDisabled()).toBe(true);
    expect(resolveSessionDisplayMode('activity')).toBe('classic');
  });
});

describe('useSessionDisplayMode', () => {
  it('reads the stored value and defaults to classic', () => {
    storedRef.current = 'activity';
    expect(renderHook(() => useSessionDisplayMode()).result.current[0]).toBe('activity');
    storedRef.current = undefined;
    expect(renderHook(() => useSessionDisplayMode()).result.current[0]).toBe('classic');
    storedRef.current = 'bogus';
    expect(renderHook(() => useSessionDisplayMode()).result.current[0]).toBe('classic');
  });

  it('persists under the documented config key and falls back to memory on failure', async () => {
    setMock.mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useSessionDisplayMode());
    result.current[1]('activity');
    await Promise.resolve();
    await Promise.resolve();
    expect(setMock).toHaveBeenCalledWith('activity');
    expect(SESSION_DISPLAY_MODE_CONFIG_KEY).toBe('chat.sessionDisplayMode');
    expect(setLocalMock).toHaveBeenCalledWith('chat.sessionDisplayMode', 'activity');
  });
});
