/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { storeRef, setMock, setLocalMock } = vi.hoisted(() => ({
  storeRef: { current: {} as Record<string, unknown> },
  setMock: vi.fn(async () => undefined),
  setLocalMock: vi.fn(),
}));

vi.mock('@/renderer/hooks/config/useConfig', () => ({
  useConfig: (key: string) => [storeRef.current[key], setMock],
}));

vi.mock('@/common/config/configService', () => ({
  configService: { setLocal: setLocalMock },
}));

import {
  CONTENT_WIDTH_CONFIG_KEY,
  CONTENT_WIDTH_OPTIONS,
  CONTENT_WIDTH_PX,
  contentWidthMaxWidth,
  DEFAULT_CONTENT_WIDTH,
  LEGACY_CONTENT_WIDTH_CONFIG_KEY,
  normalizeContentWidth,
  resolveContentWidth,
  useContentWidth,
} from '@/renderer/hooks/config/useContentWidth';

beforeEach(() => {
  storeRef.current = {};
  setMock.mockClear();
  setLocalMock.mockClear();
});

describe('normalizeContentWidth', () => {
  it('accepts the four tiers and falls back to medium otherwise', () => {
    expect(CONTENT_WIDTH_OPTIONS).toEqual(['narrow', 'medium', 'wide', 'full']);
    for (const value of CONTENT_WIDTH_OPTIONS) {
      expect(normalizeContentWidth(value)).toBe(value);
    }
    for (const bad of [undefined, null, '', '960', 'x', 1]) {
      expect(normalizeContentWidth(bad)).toBe(DEFAULT_CONTENT_WIDTH);
    }
  });
});

describe('contentWidthMaxWidth', () => {
  it('maps the tiers to 720 / 960 / 1200 px and full to null', () => {
    expect(CONTENT_WIDTH_PX).toEqual({ narrow: 720, medium: 960, wide: 1200 });
    expect(contentWidthMaxWidth('narrow')).toBe(720);
    expect(contentWidthMaxWidth('medium')).toBe(960);
    expect(contentWidthMaxWidth('wide')).toBe(1200);
    expect(contentWidthMaxWidth('full')).toBeNull();
  });
});

describe('resolveContentWidth', () => {
  it('uses the new key first, falls back to the legacy team key, then medium', () => {
    expect(CONTENT_WIDTH_CONFIG_KEY).toBe('chat.contentWidth');
    expect(LEGACY_CONTENT_WIDTH_CONFIG_KEY).toBe('team.contentWidth');
    expect(resolveContentWidth(undefined, undefined)).toBe('medium');
    expect(resolveContentWidth(undefined, 'wide')).toBe('wide');
    expect(resolveContentWidth('narrow', 'wide')).toBe('narrow');
    expect(resolveContentWidth('narrow', undefined)).toBe('narrow');
    expect(resolveContentWidth('bogus', 'wide')).toBe('wide');
    expect(resolveContentWidth('bogus', 'bogus')).toBe('medium');
  });
});

describe('useContentWidth', () => {
  it('reads the new key and falls back to the legacy key or medium', () => {
    storeRef.current = { 'chat.contentWidth': 'wide' };
    expect(renderHook(() => useContentWidth()).result.current[0]).toBe('wide');

    storeRef.current = { 'team.contentWidth': 'wide' };
    expect(renderHook(() => useContentWidth()).result.current[0]).toBe('wide');

    storeRef.current = { 'chat.contentWidth': 'narrow', 'team.contentWidth': 'wide' };
    expect(renderHook(() => useContentWidth()).result.current[0]).toBe('narrow');

    storeRef.current = { 'chat.contentWidth': 'bogus', 'team.contentWidth': 'wide' };
    expect(renderHook(() => useContentWidth()).result.current[0]).toBe('wide');

    storeRef.current = {};
    expect(renderHook(() => useContentWidth()).result.current[0]).toBe(DEFAULT_CONTENT_WIDTH);

    storeRef.current = { 'chat.contentWidth': 'bogus' };
    expect(renderHook(() => useContentWidth()).result.current[0]).toBe('medium');
  });

  it('persists changes to the new key and keeps them local when persistence fails', async () => {
    setMock.mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useContentWidth());

    result.current[1]('narrow');
    await Promise.resolve();

    expect(setMock).toHaveBeenCalledWith('narrow');
    expect(setLocalMock).toHaveBeenCalledWith('chat.contentWidth', 'narrow');
  });
});
