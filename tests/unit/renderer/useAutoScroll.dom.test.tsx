/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { UIEvent } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TMessage } from '@/common/chat/chatLib';
import { useAutoScroll } from '@/renderer/pages/conversation/Messages/useAutoScroll';

let resizeObserverCallback: ResizeObserverCallback | null = null;

class ResizeObserverMock {
  constructor(callback: ResizeObserverCallback) {
    resizeObserverCallback = callback;
  }

  observe() {}
  unobserve() {}
  disconnect() {
    resizeObserverCallback = null;
  }
}

global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

function createLeftMessage(content: string): TMessage {
  return {
    id: 'left-message',
    msg_id: 'left-message',
    conversation_id: 'conversation-1',
    type: 'text',
    position: 'left',
    content: {
      content,
    },
    created_at: 1,
  } as TMessage;
}

function createRightMessage(content: string): TMessage {
  return {
    id: 'right-message',
    msg_id: 'right-message',
    conversation_id: 'conversation-1',
    type: 'text',
    position: 'right',
    content: {
      content,
    },
    created_at: 1,
  } as TMessage;
}

function createScroller({
  scrollTop = 520,
  scrollHeight = 1000,
  clientHeight = 400,
}: {
  scrollTop?: number;
  scrollHeight?: number;
  clientHeight?: number;
} = {}): HTMLDivElement {
  const scroller = document.createElement('div');
  Object.defineProperty(scroller, 'scrollTop', {
    configurable: true,
    writable: true,
    value: scrollTop,
  });
  Object.defineProperty(scroller, 'scrollHeight', {
    configurable: true,
    writable: true,
    value: scrollHeight,
  });
  Object.defineProperty(scroller, 'clientHeight', {
    configurable: true,
    writable: true,
    value: clientHeight,
  });
  scroller.scrollTo = vi.fn(({ top }: ScrollToOptions) => {
    if (typeof top === 'number') {
      scroller.scrollTop = top;
    }
  });
  return scroller;
}

function createContent(): HTMLDivElement {
  return document.createElement('div');
}

function attachElements(
  result: ReturnType<typeof renderHook<typeof useAutoScroll>>['result'],
  scroller: HTMLDivElement,
  content: HTMLDivElement
): void {
  act(() => {
    result.current.handleScrollerRef(scroller);
    result.current.handleContentRef(content);
  });
}

function fireScroll(
  handleScroll: (event: UIEvent<HTMLDivElement>) => void,
  scroller: HTMLDivElement,
  nextScrollTop: number
): void {
  scroller.scrollTop = nextScrollTop;
  act(() => {
    handleScroll({
      currentTarget: scroller,
    } as UIEvent<HTMLDivElement>);
  });
}

describe('useAutoScroll', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-26T12:00:00.000Z'));
    resizeObserverCallback = null;
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('auto-follows to the bottom when content height changes and the user is still following output', () => {
    const scroller = createScroller();
    const content = createContent();
    const { result } = renderHook(() =>
      useAutoScroll({
        messages: [createLeftMessage('hello')],
        itemCount: 1,
      })
    );

    attachElements(result, scroller, content);

    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
      vi.runAllTimers();
    });

    expect(scroller.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: 'auto',
    });
  });

  it('auto-follows assistant message updates even when resize observer does not fire', () => {
    const scroller = createScroller({ scrollTop: 600 });
    const content = createContent();
    const { result, rerender } = renderHook(
      ({ messages }) =>
        useAutoScroll({
          messages,
          itemCount: messages.length,
        }),
      {
        initialProps: {
          messages: [createLeftMessage('hello')] as TMessage[],
        },
      }
    );

    attachElements(result, scroller, content);
    act(() => {
      vi.runAllTimers();
    });
    vi.mocked(scroller.scrollTo).mockClear();

    scroller.scrollHeight = 1080;
    act(() => {
      rerender({
        messages: [createLeftMessage('hello world'.repeat(8))],
      });
    });
    act(() => {
      vi.runAllTimers();
    });

    expect(scroller.scrollTo).toHaveBeenCalledWith({
      top: 680,
      behavior: 'auto',
    });
  });

  it('auto-follows newly appended assistant messages without forcing manual scroll state', () => {
    const scroller = createScroller({ scrollTop: 600 });
    const content = createContent();
    const nextAssistantMessage = {
      ...createLeftMessage('new assistant reply'),
      id: 'left-message-2',
      msg_id: 'left-message-2',
      created_at: 2,
    };
    const { result, rerender } = renderHook(
      ({ messages }) =>
        useAutoScroll({
          messages,
          itemCount: messages.length,
        }),
      {
        initialProps: {
          messages: [createLeftMessage('hello')] as TMessage[],
        },
      }
    );

    attachElements(result, scroller, content);
    act(() => {
      vi.runAllTimers();
    });
    vi.mocked(scroller.scrollTo).mockClear();

    scroller.scrollHeight = 1080;
    act(() => {
      rerender({
        messages: [createLeftMessage('hello'), nextAssistantMessage],
      });
    });
    act(() => {
      vi.runAllTimers();
    });

    expect(scroller.scrollTo).toHaveBeenCalledWith({
      top: 680,
      behavior: 'auto',
    });
  });

  it('does not auto-follow after the user scrolls up', () => {
    const scroller = createScroller({ scrollTop: 600 });
    const content = createContent();
    const { result } = renderHook(() =>
      useAutoScroll({
        messages: [createLeftMessage('hello')],
        itemCount: 1,
      })
    );

    attachElements(result, scroller, content);
    act(() => {
      vi.runAllTimers();
    });
    vi.mocked(scroller.scrollTo).mockClear();

    fireScroll(result.current.handleScroll, scroller, 600);
    vi.setSystemTime(new Date('2026-05-26T12:00:00.250Z'));
    fireScroll(result.current.handleScroll, scroller, 480);

    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
      vi.runAllTimers();
    });

    expect(scroller.scrollTo).not.toHaveBeenCalledWith({
      top: 600,
      behavior: 'auto',
    });
    expect(result.current.showScrollButton).toBe(true);
  });

  it('does not auto-follow after the user manually scrolls while remaining away from the bottom', () => {
    const scroller = createScroller({ scrollTop: 600 });
    const content = createContent();
    const { result } = renderHook(() =>
      useAutoScroll({
        messages: [createLeftMessage('hello')],
        itemCount: 1,
      })
    );

    attachElements(result, scroller, content);
    act(() => {
      vi.runAllTimers();
    });
    vi.mocked(scroller.scrollTo).mockClear();

    fireScroll(result.current.handleScroll, scroller, 240);
    vi.setSystemTime(new Date('2026-05-26T12:00:00.250Z'));
    fireScroll(result.current.handleScroll, scroller, 260);

    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
      vi.runAllTimers();
    });

    expect(scroller.scrollTo).not.toHaveBeenCalledWith({
      top: 600,
      behavior: 'auto',
    });
    expect(result.current.showScrollButton).toBe(true);
  });

  it('treats wheel-driven user scroll as manual intervention even inside the programmatic guard window', () => {
    const scroller = createScroller({ scrollTop: 600 });
    const content = createContent();
    const { result } = renderHook(() =>
      useAutoScroll({
        messages: [createLeftMessage('hello')],
        itemCount: 1,
      })
    );

    attachElements(result, scroller, content);
    act(() => {
      vi.runAllTimers();
    });
    vi.mocked(scroller.scrollTo).mockClear();

    act(() => {
      result.current.handleWheel({
        deltaX: 0,
        deltaY: -320,
      } as React.WheelEvent<HTMLDivElement>);
    });
    fireScroll(result.current.handleScroll, scroller, 260);

    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
      vi.runAllTimers();
    });

    expect(scroller.scrollTo).not.toHaveBeenCalledWith({
      top: 600,
      behavior: 'auto',
    });
    expect(result.current.showScrollButton).toBe(true);
  });

  it('forces a bottom sync when a new user message is appended', () => {
    const scroller = createScroller();
    const content = createContent();
    const { result, rerender } = renderHook(
      ({ messages }) =>
        useAutoScroll({
          messages,
          itemCount: messages.length,
        }),
      {
        initialProps: {
          messages: [createLeftMessage('hello')] as TMessage[],
        },
      }
    );

    attachElements(result, scroller, content);

    act(() => {
      rerender({
        messages: [createLeftMessage('hello'), createRightMessage('question')],
      });
      vi.runAllTimers();
    });

    expect(scroller.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: 'auto',
    });
  });

  it('scrolls a target element into view for explicit message jumps', () => {
    const { result } = renderHook(() =>
      useAutoScroll({
        messages: [createLeftMessage('hello')],
        itemCount: 1,
      })
    );
    const target = document.createElement('div');
    target.scrollIntoView = vi.fn();

    act(() => {
      result.current.scrollElementIntoView(target, {
        behavior: 'smooth',
        block: 'center',
      });
    });

    expect(target.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'center',
      inline: 'nearest',
    });
  });

  it('does not auto-follow to bottom when anchored content expands (BUG-156)', () => {
    const scroller = createScroller({ scrollTop: 600 });
    const content = createContent();
    const row = document.createElement('div');
    let rowContentTop = 840;
    scroller.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
    row.getBoundingClientRect = () => ({ top: rowContentTop - scroller.scrollTop }) as DOMRect;
    const messages = [createLeftMessage('hello')];

    const { result } = renderHook(() =>
      useAutoScroll({
        messages,
        itemCount: 1,
      })
    );
    attachElements(result, scroller, content);
    act(() => {
      vi.runAllTimers();
    });
    vi.mocked(scroller.scrollTo).mockClear();

    act(() => {
      result.current.beginScrollAnchor(row);
    });
    scroller.scrollHeight = 1600;
    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
    });

    expect(scroller.scrollTo).not.toHaveBeenCalled();
    expect(scroller.scrollTop).toBe(600);
    expect(result.current.showScrollButton).toBe(true);
  });

  it('compensates scrollTop by the anchored row drift across expand, async growth and collapse (BUG-156)', () => {
    const scroller = createScroller({ scrollTop: 600 });
    const content = createContent();
    const row = document.createElement('div');
    let rowContentTop = 840;
    scroller.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
    row.getBoundingClientRect = () => ({ top: rowContentTop - scroller.scrollTop }) as DOMRect;
    const messages = [createLeftMessage('hello')];

    const { result } = renderHook(() =>
      useAutoScroll({
        messages,
        itemCount: 1,
      })
    );
    attachElements(result, scroller, content);
    act(() => {
      vi.runAllTimers();
    });
    vi.mocked(scroller.scrollTo).mockClear();

    act(() => {
      result.current.beginScrollAnchor(row);
    });

    // Expand: row shifts down 60px relative to the scroller.
    rowContentTop = 900;
    scroller.scrollHeight = 1600;
    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
    });
    expect(scroller.scrollTop).toBe(660);

    // Async detail load inside the interaction window: timer refreshes.
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    rowContentTop = 930;
    scroller.scrollHeight = 1900;
    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
    });
    expect(scroller.scrollTop).toBe(690);

    // Collapse: row shifts back up.
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    rowContentTop = 900;
    scroller.scrollHeight = 1600;
    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
    });
    expect(scroller.scrollTop).toBe(660);
    expect(scroller.scrollTo).not.toHaveBeenCalled();

    // After the settle window the anchor releases and resize follow resumes.
    act(() => {
      vi.advanceTimersByTime(1600);
    });
    scroller.scrollHeight = 2200;
    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
      vi.runAllTimers();
    });
    expect(scroller.scrollTo).toHaveBeenCalledWith({ top: 1800, behavior: 'auto' });
  });

  it('keeps streaming and newly appended message auto-follow while anchored (BUG-156)', () => {
    const scroller = createScroller({ scrollTop: 600 });
    const content = createContent();
    const row = document.createElement('div');
    scroller.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
    row.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
    const nextAssistantMessage = {
      ...createLeftMessage('new assistant reply'),
      id: 'left-message-2',
      msg_id: 'left-message-2',
      created_at: 2,
    };
    const { result, rerender } = renderHook(
      ({ messages }) =>
        useAutoScroll({
          messages,
          itemCount: messages.length,
        }),
      {
        initialProps: {
          messages: [createLeftMessage('hello')] as TMessage[],
        },
      }
    );
    attachElements(result, scroller, content);
    act(() => {
      vi.runAllTimers();
    });
    vi.mocked(scroller.scrollTo).mockClear();

    act(() => {
      result.current.beginScrollAnchor(row);
    });
    scroller.scrollHeight = 1500;
    act(() => {
      rerender({
        messages: [createLeftMessage('hello'), nextAssistantMessage],
      });
    });
    act(() => {
      vi.runAllTimers();
    });
    expect(scroller.scrollTo).toHaveBeenCalledWith({ top: 1100, behavior: 'auto' });
  });

  it('anchors a panel header before content growth and still follows new messages (BUG-160)', () => {
    const scroller = createScroller({ scrollTop: 600 });
    const content = createContent();
    const panelHeader = document.createElement('div');
    scroller.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
    panelHeader.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
    const initialMessages = [createLeftMessage('hello')];
    const { result, rerender } = renderHook(({ messages }) => useAutoScroll({ messages, itemCount: messages.length }), {
      initialProps: { messages: initialMessages },
    });
    attachElements(result, scroller, content);
    act(() => {
      vi.runAllTimers();
    });
    vi.mocked(scroller.scrollTo).mockClear();

    act(() => {
      result.current.beginScrollAnchor(panelHeader);
    });
    scroller.scrollHeight = 1800;
    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
    });
    expect(scroller.scrollTo).not.toHaveBeenCalled();
    expect(scroller.scrollTop).toBe(600);

    const nextMessage = {
      ...createLeftMessage('new assistant reply'),
      id: 'left-message-2',
      msg_id: 'left-message-2',
      created_at: 2,
    };
    scroller.scrollHeight = 2000;
    act(() => {
      rerender({ messages: [createLeftMessage('hello'), nextMessage] });
    });
    act(() => {
      vi.runAllTimers();
    });
    expect(scroller.scrollTo).toHaveBeenCalledWith({ top: 1600, behavior: 'auto' });
  });

  it('releases the anchor when the user wheels, restoring resize follow (BUG-156)', () => {
    const scroller = createScroller({ scrollTop: 600 });
    const content = createContent();
    const row = document.createElement('div');
    scroller.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
    row.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
    const afterWheelMessages = [createLeftMessage('hello')];
    const { result } = renderHook(() =>
      useAutoScroll({
        messages: afterWheelMessages,
        itemCount: 1,
      })
    );
    attachElements(result, scroller, content);
    act(() => {
      vi.runAllTimers();
    });
    vi.mocked(scroller.scrollTo).mockClear();

    act(() => {
      result.current.beginScrollAnchor(row);
      result.current.handleWheel({ deltaX: 0, deltaY: -120 } as React.WheelEvent<HTMLDivElement>);
    });
    scroller.scrollHeight = 1500;
    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
      vi.runAllTimers();
    });
    expect(scroller.scrollTo).toHaveBeenCalledWith({ top: 1100, behavior: 'auto' });
  });

  it('stays pinned to bottom when the chat viewport shrinks for the processing panel (BUG-183)', () => {
    const scroller = createScroller({ scrollTop: 600, scrollHeight: 1000, clientHeight: 400 });
    const content = createContent();
    const { result } = renderHook(() =>
      useAutoScroll({
        messages: [createLeftMessage('hello')],
        itemCount: 1,
      })
    );

    attachElements(result, scroller, content);
    act(() => {
      vi.runAllTimers();
    });
    vi.mocked(scroller.scrollTo).mockClear();

    // ThoughtDisplay mounts above the send box and shrinks the scroll viewport.
    scroller.clientHeight = 340;
    act(() => {
      resizeObserverCallback?.([], {} as ResizeObserver);
      vi.runAllTimers();
    });

    expect(scroller.scrollTo).toHaveBeenCalledWith({ top: 660, behavior: 'auto' });
    expect(scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop).toBe(0);
  });

  it('exposes isPinnedToBottom reflecting the outer auto-scroll pinned state', () => {
    const scroller = createScroller({ scrollTop: 600, scrollHeight: 1000, clientHeight: 400 });
    const content = createContent();
    const { result } = renderHook(() =>
      useAutoScroll({
        messages: [createLeftMessage('hello')],
        itemCount: 1,
      })
    );

    attachElements(result, scroller, content);
    expect(result.current.isPinnedToBottom()).toBe(false);
    act(() => {
      vi.runAllTimers();
    });
    // Initial mount scrolls to the bottom and marks the list pinned (gap 0).
    expect(result.current.isPinnedToBottom()).toBe(true);

    vi.setSystemTime(new Date('2026-05-26T12:00:00.250Z'));
    fireScroll(result.current.handleScroll, scroller, 480);
    expect(result.current.isPinnedToBottom()).toBe(false);

    fireScroll(result.current.handleScroll, scroller, 600);
    expect(result.current.isPinnedToBottom()).toBe(true);
  });
});
