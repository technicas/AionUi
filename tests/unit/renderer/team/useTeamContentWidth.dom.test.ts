/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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
  DEFAULT_TEAM_CONTENT_WIDTH,
  normalizeTeamContentWidth,
  TEAM_CONTENT_WIDTH_OPTIONS,
  TEAM_CONTENT_WIDTH_PX,
  teamContentWidthMaxWidth,
  useTeamContentWidth,
} from '@/renderer/pages/team/hooks/useTeamContentWidth';

beforeEach(() => {
  storedRef.current = undefined;
  setMock.mockClear();
  setLocalMock.mockClear();
});

describe('normalizeTeamContentWidth', () => {
  it('accepts the four tiers and falls back to medium otherwise', () => {
    expect(TEAM_CONTENT_WIDTH_OPTIONS).toEqual(['narrow', 'medium', 'wide', 'full']);
    for (const value of TEAM_CONTENT_WIDTH_OPTIONS) {
      expect(normalizeTeamContentWidth(value)).toBe(value);
    }
    for (const bad of [undefined, null, '', '960', 'x', 1]) {
      expect(normalizeTeamContentWidth(bad)).toBe(DEFAULT_TEAM_CONTENT_WIDTH);
    }
  });
});

describe('teamContentWidthMaxWidth', () => {
  it('maps the tiers to 720 / 960 / 1200 px and full to null', () => {
    expect(TEAM_CONTENT_WIDTH_PX).toEqual({ narrow: 720, medium: 960, wide: 1200 });
    expect(teamContentWidthMaxWidth('narrow')).toBe(720);
    expect(teamContentWidthMaxWidth('medium')).toBe(960);
    expect(teamContentWidthMaxWidth('wide')).toBe(1200);
    expect(teamContentWidthMaxWidth('full')).toBeNull();
  });
});

describe('useTeamContentWidth', () => {
  it('reads the stored value and falls back to medium when unset', () => {
    storedRef.current = 'wide';
    expect(renderHook(() => useTeamContentWidth()).result.current[0]).toBe('wide');

    storedRef.current = undefined;
    expect(renderHook(() => useTeamContentWidth()).result.current[0]).toBe(DEFAULT_TEAM_CONTENT_WIDTH);

    storedRef.current = 'bogus';
    expect(renderHook(() => useTeamContentWidth()).result.current[0]).toBe('medium');
  });

  it('persists changes and keeps them local when persistence fails', async () => {
    setMock.mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useTeamContentWidth());

    result.current[1]('narrow');
    await Promise.resolve();

    expect(setMock).toHaveBeenCalledWith('narrow');
    expect(setLocalMock).toHaveBeenCalledWith('team.contentWidth', 'narrow');
  });
});
