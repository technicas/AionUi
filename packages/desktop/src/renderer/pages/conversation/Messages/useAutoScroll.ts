/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * useAutoScroll - Auto-scroll hook for a plain scroll container
 *
 * Strategy:
 * - Track whether the user has intentionally scrolled away from the bottom.
 * - Observe content/scroller size changes and keep the list pinned to bottom
 *   only while auto-follow mode is active.
 * - Use DOM-native scrollIntoView for explicit message jumps.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TMessage } from '@/common/chat/chatLib';

const PROGRAMMATIC_SCROLL_GUARD_MS = 150;
const AT_BOTTOM_THRESHOLD_PX = 100;
const FOLLOW_BOTTOM_THRESHOLD_PX = 4;
const ANCHOR_SETTLE_MS = 1500;

export interface ScrollAnchorState {
  element: HTMLElement;
  offsetTop: number;
}

export const measureScrollAnchorOffset = (element: HTMLElement, scroller: HTMLElement): number =>
  element.getBoundingClientRect().top - scroller.getBoundingClientRect().top;

export const computeScrollAnchorDrift = (
  anchor: ScrollAnchorState,
  element: HTMLElement,
  scroller: HTMLElement
): number => measureScrollAnchorOffset(element, scroller) - anchor.offsetTop;

interface UseAutoScrollOptions {
  messages: TMessage[];
  itemCount: number;
}

interface ScrollElementIntoViewOptions {
  behavior?: ScrollBehavior;
  block?: ScrollLogicalPosition;
}

interface UseAutoScrollReturn {
  handleScrollerRef: (ref: HTMLDivElement | null) => void;
  handleContentRef: (ref: HTMLDivElement | null) => void;
  handleScroll: (e: React.UIEvent<HTMLDivElement>) => void;
  handleWheel: (e: React.WheelEvent<HTMLDivElement>) => void;
  handlePointerDown: () => void;
  beginScrollAnchor: (element: HTMLElement | null) => void;
  showScrollButton: boolean;
  scrollToBottom: (behavior?: ScrollBehavior) => void;
  isPinnedToBottom: () => boolean;
  scrollElementIntoView: (element: HTMLElement | null, options?: ScrollElementIntoViewOptions) => void;
  hideScrollButton: () => void;
}

const getBottomGap = (element: HTMLElement): number => {
  return element.scrollHeight - element.clientHeight - element.scrollTop;
};

export function useAutoScroll({ messages, itemCount }: UseAutoScrollOptions): UseAutoScrollReturn {
  const [scrollerEl, setScrollerEl] = useState<HTMLDivElement | null>(null);
  const [contentEl, setContentEl] = useState<HTMLDivElement | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const userScrolledRef = useRef(false);
  const lastScrollTopRef = useRef(0);
  const previousListLengthRef = useRef(messages.length);
  const previousLastMessageRef = useRef<TMessage | undefined>(messages[messages.length - 1]);
  const lastProgrammaticScrollTimeRef = useRef(0);
  const initialScrollDoneRef = useRef(false);
  const pendingAutoFollowFrameRef = useRef<number | null>(null);
  const userInputActiveRef = useRef(false);
  const scrollAnchorRef = useRef<ScrollAnchorState | null>(null);
  const anchorReleaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinnedToBottomRef = useRef(false);
  const lastScrollerHeightRef = useRef<number | undefined>(undefined);

  const markProgrammaticScroll = useCallback(() => {
    lastProgrammaticScrollTimeRef.current = Date.now();
  }, []);

  const clearAnchorReleaseTimer = useCallback(() => {
    if (anchorReleaseTimerRef.current !== null) {
      clearTimeout(anchorReleaseTimerRef.current);
      anchorReleaseTimerRef.current = null;
    }
  }, []);

  const releaseScrollAnchor = useCallback(() => {
    scrollAnchorRef.current = null;
    clearAnchorReleaseTimer();
  }, [clearAnchorReleaseTimer]);

  const refreshAnchorReleaseTimer = useCallback(() => {
    clearAnchorReleaseTimer();
    anchorReleaseTimerRef.current = setTimeout(() => {
      scrollAnchorRef.current = null;
      anchorReleaseTimerRef.current = null;
    }, ANCHOR_SETTLE_MS);
  }, [clearAnchorReleaseTimer]);

  /**
   * Keeps the anchored row at its captured viewport offset while content
   * height changes (expand/collapse, async detail load) without auto-following
   * to the bottom. Returns true when the resize belonged to an anchored gesture.
   */
  const maintainScrollAnchor = useCallback(
    (scroller: HTMLDivElement) => {
      const anchor = scrollAnchorRef.current;
      if (!anchor) return false;
      if (scroller.isConnected && !anchor.element.isConnected) {
        releaseScrollAnchor();
        return true;
      }
      const drift = computeScrollAnchorDrift(anchor, anchor.element, scroller);
      if (Math.abs(drift) > 0.5) {
        const nextTop = Math.max(0, scroller.scrollTop + drift);
        if (nextTop !== scroller.scrollTop) {
          scroller.scrollTop = nextTop;
        }
        lastScrollTopRef.current = scroller.scrollTop;
        markProgrammaticScroll();
      }
      return true;
    },
    [markProgrammaticScroll, releaseScrollAnchor]
  );

  const beginScrollAnchor = useCallback(
    (element: HTMLElement | null) => {
      if (!scrollerEl || !element) return;
      if (pendingAutoFollowFrameRef.current !== null) {
        cancelAnimationFrame(pendingAutoFollowFrameRef.current);
        pendingAutoFollowFrameRef.current = null;
      }
      scrollAnchorRef.current = {
        element,
        offsetTop: measureScrollAnchorOffset(element, scrollerEl),
      };
      refreshAnchorReleaseTimer();
    },
    [refreshAnchorReleaseTimer, scrollerEl]
  );

  const updateBottomState = useCallback((element: HTMLDivElement) => {
    const bottomGap = getBottomGap(element);
    const withinButtonThreshold = bottomGap <= AT_BOTTOM_THRESHOLD_PX;
    const pinnedToBottom = bottomGap <= FOLLOW_BOTTOM_THRESHOLD_PX;
    setShowScrollButton(!withinButtonThreshold);

    pinnedToBottomRef.current = pinnedToBottom;
    if (pinnedToBottom) {
      userScrolledRef.current = false;
      userInputActiveRef.current = false;
      lastProgrammaticScrollTimeRef.current = Date.now() - (PROGRAMMATIC_SCROLL_GUARD_MS - 50);
    }

    return pinnedToBottom;
  }, []);

  const scrollToBottom = useCallback(
    (behavior: ScrollBehavior = 'smooth') => {
      if (itemCount <= 0 || !scrollerEl) return;

      releaseScrollAnchor();
      markProgrammaticScroll();
      scrollerEl.scrollTo({
        top: scrollerEl.scrollHeight - scrollerEl.clientHeight,
        behavior,
      });
      userScrolledRef.current = false;
      pinnedToBottomRef.current = true;
      setShowScrollButton(false);
    },
    [itemCount, markProgrammaticScroll, releaseScrollAnchor, scrollerEl]
  );

  const scheduleAutoFollow = useCallback(() => {
    if (!scrollerEl || userScrolledRef.current) return;

    if (pendingAutoFollowFrameRef.current !== null) {
      cancelAnimationFrame(pendingAutoFollowFrameRef.current);
    }

    pendingAutoFollowFrameRef.current = requestAnimationFrame(() => {
      pendingAutoFollowFrameRef.current = null;
      if (!scrollerEl || userScrolledRef.current) return;

      const gap = getBottomGap(scrollerEl);
      if (gap > 2) {
        scrollToBottom('auto');
      }
    });
  }, [scrollerEl, scrollToBottom]);

  const handleScrollerRef = useCallback((ref: HTMLDivElement | null) => {
    setScrollerEl(ref);
  }, []);

  const handleContentRef = useCallback((ref: HTMLDivElement | null) => {
    setContentEl(ref);
  }, []);

  const scrollElementIntoView = useCallback(
    (element: HTMLElement | null, options?: ScrollElementIntoViewOptions) => {
      if (!element) return;

      releaseScrollAnchor();
      userScrolledRef.current = false;
      setShowScrollButton(false);
      markProgrammaticScroll();
      element.scrollIntoView({
        behavior: options?.behavior ?? 'smooth',
        block: options?.block ?? 'start',
        inline: 'nearest',
      });
    },
    [markProgrammaticScroll, releaseScrollAnchor]
  );

  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const target = e.currentTarget;
      const currentScrollTop = target.scrollTop;
      const timeSinceGuard = Date.now() - lastProgrammaticScrollTimeRef.current;
      const delta = currentScrollTop - lastScrollTopRef.current;
      const bottomGap = getBottomGap(target);
      const pinnedToBottom = bottomGap <= FOLLOW_BOTTOM_THRESHOLD_PX;

      if (
        !pinnedToBottom &&
        Math.abs(delta) > 2 &&
        (userInputActiveRef.current || timeSinceGuard >= PROGRAMMATIC_SCROLL_GUARD_MS)
      ) {
        userScrolledRef.current = true;
        releaseScrollAnchor();
      }

      if (pinnedToBottom) {
        userInputActiveRef.current = false;
      } else if (Math.abs(delta) > 2) {
        userInputActiveRef.current = false;
      }

      lastScrollTopRef.current = currentScrollTop;
      updateBottomState(target);
    },
    [releaseScrollAnchor, updateBottomState]
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (Math.abs(e.deltaY) > 0 || Math.abs(e.deltaX) > 0) {
        userInputActiveRef.current = true;
        releaseScrollAnchor();
      }
    },
    [releaseScrollAnchor]
  );

  const handlePointerDown = useCallback(() => {
    userInputActiveRef.current = true;
  }, []);

  useEffect(() => {
    if (!scrollerEl || !contentEl) return;

    lastScrollerHeightRef.current = scrollerEl.clientHeight;
    const observer = new ResizeObserver(() => {
      if (maintainScrollAnchor(scrollerEl)) {
        if (scrollAnchorRef.current) refreshAnchorReleaseTimer();
        updateBottomState(scrollerEl);
        return;
      }
      const height = scrollerEl.clientHeight;
      const heightChanged = lastScrollerHeightRef.current !== height;
      lastScrollerHeightRef.current = height;
      // BUG-183: the processing bar / send box resizing the chat viewport must
      // keep a bottom-pinned list glued to the bottom (the user did not scroll).
      if (heightChanged && (pinnedToBottomRef.current || !userScrolledRef.current)) {
        userScrolledRef.current = false;
        scheduleAutoFollow();
        updateBottomState(scrollerEl);
        return;
      }
      scheduleAutoFollow();
      updateBottomState(scrollerEl);
    });

    observer.observe(scrollerEl);
    observer.observe(contentEl);

    return () => observer.disconnect();
  }, [contentEl, maintainScrollAnchor, refreshAnchorReleaseTimer, scheduleAutoFollow, scrollerEl, updateBottomState]);

  useEffect(() => {
    if (!scrollerEl || initialScrollDoneRef.current || itemCount === 0) return;

    initialScrollDoneRef.current = true;
    requestAnimationFrame(() => {
      scrollToBottom('auto');
      lastScrollTopRef.current = scrollerEl.scrollTop;
    });
  }, [itemCount, scrollerEl, scrollToBottom]);

  useEffect(() => {
    const currentListLength = messages.length;
    const previousLength = previousListLengthRef.current;
    const lastMessage = messages[messages.length - 1];
    const previousLastMessage = previousLastMessageRef.current;
    const isNewMessage = currentListLength > previousLength;
    const isLastMessageUpdated = currentListLength > 0 && lastMessage !== previousLastMessage;

    previousListLengthRef.current = currentListLength;
    previousLastMessageRef.current = lastMessage;

    if (!isNewMessage) {
      if (isLastMessageUpdated) {
        releaseScrollAnchor();
        scheduleAutoFollow();
      }
      return;
    }

    if (lastMessage?.position !== 'right') {
      releaseScrollAnchor();
      scheduleAutoFollow();
      return;
    }

    releaseScrollAnchor();
    userScrolledRef.current = false;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        scrollToBottom('auto');
      });
    });
  }, [messages, releaseScrollAnchor, scheduleAutoFollow, scrollToBottom]);

  useEffect(() => {
    return () => {
      if (pendingAutoFollowFrameRef.current !== null) {
        cancelAnimationFrame(pendingAutoFollowFrameRef.current);
      }
      clearAnchorReleaseTimer();
    };
  }, [clearAnchorReleaseTimer]);

  const hideScrollButton = useCallback(() => {
    userScrolledRef.current = false;
    setShowScrollButton(false);
  }, []);

  /** Whether the outer list currently counts as pinned to the bottom (BUG-220 seam for TurnActivity). */
  const isPinnedToBottom = useCallback(() => pinnedToBottomRef.current, []);

  return {
    handleScrollerRef,
    handleContentRef,
    handleScroll,
    handleWheel,
    handlePointerDown,
    beginScrollAnchor,
    showScrollButton,
    scrollToBottom,
    isPinnedToBottom,
    scrollElementIntoView,
    hideScrollButton,
  };
}
