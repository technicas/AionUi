/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TurnActivity, TurnActivityBlock } from '@/common/chat/turnActivity';
import { Button } from '@arco-design/web-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import TurnActivityRow from './TurnActivityRow';
import type { TurnActivityMessageLike } from './TurnActivityRowDetail';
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
  if (blockCount <= WINDOWING_BLOCK_THRESHOLD) return { start: 0, end: blockCount };
  const height = viewportHeight > 0 ? viewportHeight : DEFAULT_VIEWPORT_HEIGHT;
  const start = Math.max(0, Math.floor(scrollTop / WINDOW_ROW_ESTIMATE_PX) - WINDOW_OVERSCAN);
  const end = Math.min(blockCount, Math.ceil((scrollTop + height) / WINDOW_ROW_ESTIMATE_PX) + WINDOW_OVERSCAN);
  return { start, end: Math.max(start, end) };
};

const TurnActivityPanel: React.FC<TurnActivityPanelProps> = ({ id, headerId, activity, messages, conversationId }) => {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pinnedRef = useRef(true);
  const previousSignatureRef = useRef<string>('');
  const [showNewSteps, setShowNewSteps] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(DEFAULT_VIEWPORT_HEIGHT);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const blocks = activity.blocks;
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
    if (!previous || previous === signature) return;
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
          onExpandedChange={(open) => handleExpandedChange(block.id, open)}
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
      <div
        ref={scrollRef}
        className={styles.list}
        role='list'
        aria-label={listLabel}
        onScroll={handleScroll}
        data-testid='turn-activity-list'
        data-window-start={windowed ? start : undefined}
        data-window-end={windowed ? end : undefined}
      >
        {topSpacer > 0 && (
          <div aria-hidden='true' style={{ height: topSpacer, flex: 'none' }} data-testid='turn-activity-window-top' />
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
      {(showNewSteps || activity.truncated) && (
        <div className={styles.footer}>
          {showNewSteps ? (
            <Button size='mini' type='text' onClick={scrollToBottom} data-testid='turn-activity-new-steps'>
              {t('conversation.turnActivity.newSteps', { defaultValue: 'New steps' })}
            </Button>
          ) : (
            <span />
          )}
          {activity.truncated && (
            <span data-testid='turn-activity-truncated'>
              {t('conversation.turnActivity.truncated', { defaultValue: 'Details truncated' })}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default React.memo(TurnActivityPanel);
