/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TurnActivity, TurnActivityBlock } from '@/common/chat/turnActivity';
import { isRenderableTurnActivityBlock } from '@/common/chat/turnActivity';
import { Button } from '@arco-design/web-react';
import { Down, Info } from '@icon-park/react';
import React, { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import TurnActivityRow from './TurnActivityRow';
import type { TurnActivityMessageLike } from './TurnActivityRowDetail';
import { TurnActivityScrollAnchorContext } from './TurnActivityScrollAnchorContext';
import styles from './TurnActivity.module.css';

type TurnActivityPanelProps = {
  id: string;
  headerId: string;
  activity: TurnActivity;
  messages?: ReadonlyArray<TurnActivityMessageLike>;
  conversationId?: string;
};

const FOLLOW_BOTTOM_THRESHOLD_PX = 32;
const VIRTUALIZE_BLOCK_THRESHOLD = 50;
/** Lightweight windowing for very large turns; no external virtual list dependency. */
export const WINDOWING_BLOCK_THRESHOLD = 200;
export const WINDOW_ROW_ESTIMATE_PX = 32;
export const WINDOW_OVERSCAN = 8;
const DEFAULT_VIEWPORT_HEIGHT = 360;

const lastVisibleBlockId = (blocks: TurnActivityBlock[]): string | undefined => blocks[blocks.length - 1]?.id;

export const computeActivityWindow = (
  blockCount: number,
  scrollTop: number,
  viewportHeight: number
): { start: number; end: number } => {
  if (!Number.isFinite(blockCount) || blockCount <= 0) return { start: 0, end: 0 };
  const total = Math.floor(blockCount);
  if (total <= WINDOWING_BLOCK_THRESHOLD) return { start: 0, end: total };
  const height = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : DEFAULT_VIEWPORT_HEIGHT;
  const estimatedTotal = total * WINDOW_ROW_ESTIMATE_PX;
  // Variable-height (expanded) rows can make scrollTop exceed the fixed-height
  // estimate; clamp it to the estimated scrollable range so the tail window is
  // still non-empty instead of producing start > end / negative spacers.
  const maxTop = Math.max(0, estimatedTotal - height);
  const rawTop = Number.isFinite(scrollTop) ? scrollTop : 0;
  const top = Math.min(Math.max(0, rawTop), maxTop);
  let start = Math.max(0, Math.floor(top / WINDOW_ROW_ESTIMATE_PX) - WINDOW_OVERSCAN);
  start = Math.min(start, total - 1);
  let end = Math.min(total, Math.ceil((top + height) / WINDOW_ROW_ESTIMATE_PX) + WINDOW_OVERSCAN);
  if (end <= start) end = Math.min(total, start + 1);
  return { start, end };
};

const initialWindowTop = (blockCount: number): number =>
  blockCount > WINDOWING_BLOCK_THRESHOLD
    ? Math.max(0, blockCount * WINDOW_ROW_ESTIMATE_PX - DEFAULT_VIEWPORT_HEIGHT)
    : 0;

const TurnActivityPanel: React.FC<TurnActivityPanelProps> = ({ id, headerId, activity, messages, conversationId }) => {
  const { t } = useTranslation();
  const outerAnchorCapture = useContext(TurnActivityScrollAnchorContext);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const innerAnchorRef = useRef<{ element: HTMLElement; offsetTop: number } | null>(null);
  const pinnedRef = useRef(true);
  const previousSignatureRef = useRef<string>('');
  const [showNewSteps, setShowNewSteps] = useState(false);
  const blocks = useMemo(() => activity.blocks.filter(isRenderableTurnActivityBlock), [activity.blocks]);
  // L6: >200-block panels open at the latest steps instead of the top.
  const [scrollTop, setScrollTop] = useState(() => initialWindowTop(blocks.length));
  const [viewportHeight, setViewportHeight] = useState(DEFAULT_VIEWPORT_HEIGHT);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const virtualized = blocks.length > VIRTUALIZE_BLOCK_THRESHOLD;
  const windowed = blocks.length > WINDOWING_BLOCK_THRESHOLD;
  const signature = `${blocks.length}:${lastVisibleBlockId(blocks) ?? ''}`;

  const scrollToBottom = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
    pinnedRef.current = true;
    setScrollTop(element.scrollTop);
    setShowNewSteps(false);
  }, []);

  const handleScroll = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const gap = element.scrollHeight - element.scrollTop - element.clientHeight;
    const pinned = gap <= FOLLOW_BOTTOM_THRESHOLD_PX;
    pinnedRef.current = pinned;
    if (pinned) setShowNewSteps(false);
    if (blocks.length > WINDOWING_BLOCK_THRESHOLD) {
      setScrollTop(element.scrollTop);
      if (element.clientHeight > 0) setViewportHeight(element.clientHeight);
    }
  }, [blocks.length]);

  useEffect(() => {
    const previous = previousSignatureRef.current;
    previousSignatureRef.current = signature;
    if (!previous) {
      // First mount: align the scroll position/window with the tail for huge turns.
      if (blocks.length > WINDOWING_BLOCK_THRESHOLD) {
        const element = scrollRef.current;
        if (element) {
          const measuredHeight = element.clientHeight > 0 ? element.clientHeight : DEFAULT_VIEWPORT_HEIGHT;
          const estimatedMax = Math.max(0, blocks.length * WINDOW_ROW_ESTIMATE_PX - measuredHeight);
          const domMax = element.scrollHeight > 0 ? Math.max(0, element.scrollHeight - measuredHeight) : estimatedMax;
          const targetTop = Math.max(estimatedMax, domMax);
          element.scrollTop = targetTop;
          pinnedRef.current = true;
          setViewportHeight(measuredHeight);
          setScrollTop(element.scrollTop > 0 ? element.scrollTop : targetTop);
        }
      }
      return;
    }
    if (previous === signature) return;
    const previousCount = Number.parseInt(previous.split(':')[0] ?? '0', 10);
    if (blocks.length <= previousCount) return;
    if (pinnedRef.current) {
      const element = scrollRef.current;
      if (element) {
        element.scrollTop = element.scrollHeight;
        if (blocks.length > WINDOWING_BLOCK_THRESHOLD) setScrollTop(element.scrollTop);
      }
    } else {
      setShowNewSteps(true);
    }
  }, [blocks.length, signature]);

  const handleExpandedChange = useCallback((blockId: string, open: boolean) => {
    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (open) next.add(blockId);
      else next.delete(blockId);
      return next;
    });
  }, []);

  const captureScrollAnchor = useCallback(
    (element: HTMLElement | null) => {
      const list = scrollRef.current;
      if (element && list && blocks.length > WINDOWING_BLOCK_THRESHOLD) {
        innerAnchorRef.current = {
          element,
          offsetTop: element.getBoundingClientRect().top - list.getBoundingClientRect().top,
        };
      } else {
        innerAnchorRef.current = null;
      }
      outerAnchorCapture?.(element);
    },
    [blocks.length, outerAnchorCapture]
  );

  // Windowed (>200 blocks) inner list: after an expand/collapse layout change,
  // keep the clicked row at the same viewport offset and sync the window
  // scrollTop state so `computeActivityWindow` stays aligned.
  useLayoutEffect(() => {
    const anchor = innerAnchorRef.current;
    const list = scrollRef.current;
    if (!windowed || !anchor || !list) return;
    if (list.isConnected && !anchor.element.isConnected) {
      innerAnchorRef.current = null;
      return;
    }
    const currentOffset = anchor.element.getBoundingClientRect().top - list.getBoundingClientRect().top;
    const drift = currentOffset - anchor.offsetTop;
    if (Math.abs(drift) > 0.5) {
      const nextTop = Math.max(0, list.scrollTop + drift);
      if (nextTop !== list.scrollTop) {
        list.scrollTop = nextTop;
      }
      const gap = list.scrollHeight - list.scrollTop - list.clientHeight;
      pinnedRef.current = gap <= FOLLOW_BOTTOM_THRESHOLD_PX;
      setScrollTop(list.scrollTop);
    }
  }, [expandedIds, windowed]);

  const { start, end } = useMemo(
    () => computeActivityWindow(blocks.length, scrollTop, viewportHeight),
    [blocks.length, scrollTop, viewportHeight]
  );
  const visibleBlocks = useMemo(() => (windowed ? blocks.slice(start, end) : blocks), [blocks, end, start, windowed]);
  const topSpacer = windowed ? start * WINDOW_ROW_ESTIMATE_PX : 0;
  const bottomSpacer = windowed ? (blocks.length - end) * WINDOW_ROW_ESTIMATE_PX : 0;

  const renderedRows = useMemo(
    () =>
      visibleBlocks.map((block) => (
        <TurnActivityRow
          key={block.id}
          block={block}
          messages={messages}
          conversationId={conversationId}
          virtualized={virtualized}
          expanded={expandedIds.has(block.id)}
          onExpandedChange={handleExpandedChange}
        />
      )),
    [conversationId, expandedIds, handleExpandedChange, messages, virtualized, visibleBlocks]
  );

  const listLabel = t('conversation.turnActivity.steps', {
    count: blocks.length,
    defaultValue: `${blocks.length} steps`,
  });

  return (
    <div
      id={id}
      className={styles.panel}
      role='region'
      aria-labelledby={headerId}
      data-testid='turn-activity-panel'
      data-turn-id={activity.turn_id}
    >
      <TurnActivityScrollAnchorContext.Provider value={captureScrollAnchor}>
        {blocks.length === 0 ? (
          <div className={styles.empty} role='status' data-testid='turn-activity-empty'>
            {t('conversation.turnActivity.noStepsYet')}
          </div>
        ) : (
          <div
            ref={scrollRef}
            className={`${styles.list} ${windowed ? styles.listWindowed : ''}`}
            role='list'
            aria-label={listLabel}
            onScroll={handleScroll}
            data-testid='turn-activity-list'
            data-scroll-mode={windowed ? 'windowed' : 'natural'}
            data-window-start={windowed ? start : undefined}
            data-window-end={windowed ? end : undefined}
          >
            {topSpacer > 0 && (
              <div
                aria-hidden='true'
                style={{ height: topSpacer, flex: 'none' }}
                data-testid='turn-activity-window-top'
              />
            )}
            {renderedRows}
            {bottomSpacer > 0 && (
              <div
                aria-hidden='true'
                style={{ height: bottomSpacer, flex: 'none' }}
                data-testid='turn-activity-window-bottom'
              />
            )}
          </div>
        )}
      </TurnActivityScrollAnchorContext.Provider>
      {(showNewSteps || activity.truncated) && (
        <div className={styles.footer}>
          {showNewSteps ? (
            <Button
              size='mini'
              type='text'
              className={styles.footerBtn}
              onClick={scrollToBottom}
              data-testid='turn-activity-new-steps'
            >
              <Down size={14} theme='outline' strokeWidth={4} aria-hidden='true' />
              <span>{t('conversation.turnActivity.newSteps', { defaultValue: 'New steps' })}</span>
            </Button>
          ) : (
            <span />
          )}
          {activity.truncated && (
            <span className={styles.footerNote} data-testid='turn-activity-truncated'>
              <Info size={14} theme='outline' strokeWidth={4} aria-hidden='true' />
              <span>{t('conversation.turnActivity.truncated', { defaultValue: 'Details truncated' })}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default React.memo(TurnActivityPanel);
