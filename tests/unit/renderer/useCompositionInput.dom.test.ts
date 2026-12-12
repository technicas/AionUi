/**
 * @license
 * Copyright 2026 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, renderHook } from '@testing-library/react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sendKeyState = vi.hoisted(() => ({ value: undefined as unknown }));

vi.mock('@/renderer/hooks/config/useConfig', () => ({
  useConfig: (key: string) => [key === 'chat.sendKey' ? sendKeyState.value : undefined, vi.fn()],
}));

import { useCompositionInput } from '@/renderer/hooks/chat/useCompositionInput';

type KeyDownOptions = {
  isComposing?: boolean;
  key?: string;
  keyCode?: number;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
};

const createKeyDownEvent = ({
  isComposing = false,
  key = 'Enter',
  keyCode = key === 'Enter' ? 13 : 0,
  shiftKey = false,
  ctrlKey = false,
  metaKey = false,
}: KeyDownOptions = {}) => {
  const nativeEvent = new KeyboardEvent('keydown', { key, shiftKey, ctrlKey, metaKey });

  Object.defineProperty(nativeEvent, 'isComposing', { configurable: true, value: isComposing });
  Object.defineProperty(nativeEvent, 'keyCode', { configurable: true, value: keyCode });

  return {
    key,
    nativeEvent,
    preventDefault: vi.fn(),
    shiftKey,
    ctrlKey,
    metaKey,
  } as unknown as ReactKeyboardEvent;
};

const TOUCH_QUERY = '(hover: none) and (pointer: coarse)';

const stubMatchMedia = (touchPrimary: boolean) => {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query === TOUCH_QUERY && touchPrimary,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
};

describe('useCompositionInput Enter handling', () => {
  beforeEach(() => {
    sendKeyState.value = undefined;
  });

  it('does not send when Enter is pressed during tracked composition', () => {
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);

    act(() => {
      result.current.compositionHandlers.onCompositionStartCapture();
      onKeyDown(createKeyDownEvent());
    });

    expect(onEnterPress).not.toHaveBeenCalled();
  });

  it('does not send when the native keyboard event reports composition', () => {
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);

    act(() => {
      onKeyDown(createKeyDownEvent({ isComposing: true }));
    });

    expect(onEnterPress).not.toHaveBeenCalled();
  });

  it('does not send when compositionend precedes the IME confirmation keydown', () => {
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);

    act(() => {
      result.current.compositionHandlers.onCompositionStartCapture();
      result.current.compositionHandlers.onCompositionEndCapture();
      onKeyDown(createKeyDownEvent({ isComposing: false, keyCode: 229 }));
    });

    expect(onEnterPress).not.toHaveBeenCalled();
  });

  it('sends once for Enter after composition has ended', () => {
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);

    act(() => {
      result.current.compositionHandlers.onCompositionStartCapture();
      result.current.compositionHandlers.onCompositionEndCapture();
      onKeyDown(createKeyDownEvent());
    });

    expect(onEnterPress).toHaveBeenCalledTimes(1);
  });

  it('sends for regular Enter', () => {
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);

    act(() => {
      onKeyDown(createKeyDownEvent());
    });

    expect(onEnterPress).toHaveBeenCalledTimes(1);
  });

  it('does not send for Shift+Enter', () => {
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);

    act(() => {
      onKeyDown(createKeyDownEvent({ shiftKey: true }));
    });

    expect(onEnterPress).not.toHaveBeenCalled();
  });

  it('preserves existing key interception before normal Enter sends', () => {
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDownIntercept = vi.fn(() => true);
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress, onKeyDownIntercept);

    act(() => {
      onKeyDown(createKeyDownEvent());
    });

    expect(onKeyDownIntercept).toHaveBeenCalledTimes(1);
    expect(onEnterPress).not.toHaveBeenCalled();
  });
});

describe('useCompositionInput Enter handling on touch-first devices', () => {
  afterEach(() => {
    // jsdom has no matchMedia; each test installs its own stub
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it('sends on Enter on devices with a hover-capable fine pointer', () => {
    stubMatchMedia(false);
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);
    const event = createKeyDownEvent();

    act(() => {
      onKeyDown(event);
    });

    expect(onEnterPress).toHaveBeenCalledTimes(1);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('keeps the native newline on Enter on touch-first devices instead of sending', () => {
    stubMatchMedia(true);
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);
    const event = createKeyDownEvent();

    act(() => {
      onKeyDown(event);
    });

    expect(onEnterPress).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it('still lets intercepts consume Enter on touch-first devices (e.g. picking a menu item)', () => {
    stubMatchMedia(true);
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDownIntercept = vi.fn(() => true);
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress, onKeyDownIntercept);

    act(() => {
      onKeyDown(createKeyDownEvent());
    });

    expect(onKeyDownIntercept).toHaveBeenCalledTimes(1);
    expect(onEnterPress).not.toHaveBeenCalled();
  });

  it('falls back to Enter-to-send when matchMedia is unavailable', () => {
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);

    act(() => {
      onKeyDown(createKeyDownEvent());
    });

    expect(onEnterPress).toHaveBeenCalledTimes(1);
  });
});

/**
 * 上游 #3668：发送键可配置。`enter` 为默认（现状）；`ctrlEnter` 下 Enter 只换行，
 * Ctrl+Enter（macOS Cmd+Enter）发送，Shift+Enter 仍换行；触摸设备规则不受配置影响。
 *
 * Upstream #3668: configurable send key. `enter` is the default (current behaviour);
 * under `ctrlEnter` plain Enter inserts a newline and Ctrl/Cmd+Enter sends, Shift+Enter
 * still inserts a newline, and the touch-first rule ignores the setting.
 */
describe('useCompositionInput configurable send key (#3668)', () => {
  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it('sends on plain Enter when the setting is enter', () => {
    sendKeyState.value = 'enter';
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);
    const event = createKeyDownEvent();

    act(() => {
      onKeyDown(event);
    });

    expect(onEnterPress).toHaveBeenCalledTimes(1);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('leaves plain Enter as a newline when the setting is ctrlEnter', () => {
    sendKeyState.value = 'ctrlEnter';
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);
    const event = createKeyDownEvent();

    act(() => {
      onKeyDown(event);
    });

    expect(onEnterPress).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it('sends on Ctrl+Enter when the setting is ctrlEnter', () => {
    sendKeyState.value = 'ctrlEnter';
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);
    const event = createKeyDownEvent({ ctrlKey: true });

    act(() => {
      onKeyDown(event);
    });

    expect(onEnterPress).toHaveBeenCalledTimes(1);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('sends on Cmd+Enter (metaKey) when the setting is ctrlEnter', () => {
    sendKeyState.value = 'ctrlEnter';
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);

    act(() => {
      onKeyDown(createKeyDownEvent({ metaKey: true }));
    });

    expect(onEnterPress).toHaveBeenCalledTimes(1);
  });

  it('keeps Shift+Enter as a newline in ctrlEnter mode', () => {
    sendKeyState.value = 'ctrlEnter';
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);
    const event = createKeyDownEvent({ ctrlKey: true, shiftKey: true });

    act(() => {
      onKeyDown(event);
    });

    expect(onEnterPress).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it('still lets the slash-command intercept consume Enter in ctrlEnter mode', () => {
    sendKeyState.value = 'ctrlEnter';
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDownIntercept = vi.fn(() => true);
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress, onKeyDownIntercept);

    act(() => {
      onKeyDown(createKeyDownEvent({ ctrlKey: true }));
    });

    expect(onKeyDownIntercept).toHaveBeenCalledTimes(1);
    expect(onEnterPress).not.toHaveBeenCalled();
  });

  it('keeps the touch-first rule regardless of the send-key setting', () => {
    sendKeyState.value = 'ctrlEnter';
    stubMatchMedia(true);
    const { result } = renderHook(() => useCompositionInput());
    const onEnterPress = vi.fn();
    const onKeyDown = result.current.createKeyDownHandler(onEnterPress);
    const event = createKeyDownEvent({ ctrlKey: true });

    act(() => {
      onKeyDown(event);
    });

    expect(onEnterPress).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});
