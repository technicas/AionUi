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
  DEFAULT_CHAT_SEND_MODE,
  normalizeChatSendMode,
  useChatSendMode,
} from '@/renderer/hooks/chat/useChatSendMode';

beforeEach(() => {
  storedRef.current = undefined;
  setMock.mockClear();
  setLocalMock.mockClear();
});

describe('normalizeChatSendMode', () => {
  it('keeps the two valid modes and defaults everything else to queue', () => {
    expect(normalizeChatSendMode('queue')).toBe('queue');
    expect(normalizeChatSendMode('immediate')).toBe('immediate');
    for (const bad of [undefined, null, '', 'interrupt', 'IMMEDIATE', true]) {
      expect(normalizeChatSendMode(bad)).toBe(DEFAULT_CHAT_SEND_MODE);
    }
    expect(DEFAULT_CHAT_SEND_MODE).toBe('queue');
  });
});

describe('useChatSendMode', () => {
  it('reads the stored mode and defaults to queue when unset', () => {
    storedRef.current = 'immediate';
    expect(renderHook(() => useChatSendMode()).result.current[0]).toBe('immediate');

    storedRef.current = undefined;
    expect(renderHook(() => useChatSendMode()).result.current[0]).toBe('queue');
  });

  it('persists the change and falls back to an in-memory value when saving fails', async () => {
    setMock.mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useChatSendMode());

    result.current[1]('immediate');
    await Promise.resolve();
    await Promise.resolve();

    expect(setMock).toHaveBeenCalledWith('immediate');
    expect(setLocalMock).toHaveBeenCalledWith('chat.sendMode', 'immediate');
  });
});
