/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TurnActivity } from '@/common/chat/turnActivity';
import { isRenderableTurnActivityBlock } from '@/common/chat/turnActivity';
import { Button } from '@arco-design/web-react';
import { Info } from '@icon-park/react';
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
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

const VIRTUALIZE_BLOCK_THRESHOLD = 50;
/**
 * Turns with more renderable blocks than this open as a trimmed natural list
 * showing only the latest EARLIER_BATCH_SIZE rows; older rows stay behind the
 * "show earlier" button (BUG-220). The exported name is kept for compatibility.
 */
export const WINDOWING_BLOCK_THRESHOLD = 200;
/** Rows revealed per "show earlier" click and the initial tail size for trimmed turns. */
export const EARLIER_BATCH_SIZE = 60;

const TurnActivityPanel: React.FC<TurnActivityPanelProps> = ({ id, headerId, activity, messages, conversationId }) => {
  const { t } = useTranslation();
  const outerAnchorCapture = useContext(TurnActivityScrollAnchorContext);
  const blocks = useMemo(() => activity.blocks.filter(isRenderableTurnActivityBlock), [activity.blocks]);
  // BUG-220: turns above the threshold mount as a natural (unbounded) list
  // trimmed to the latest batch; older rows are revealed in batches from the
  // top button. The start index is fixed at mount: a turn that grows past the
  // threshold while the panel stays open keeps every row already shown and
  // appends new blocks at the tail (only a fresh mount trims to the then-latest
  // EARLIER_BATCH_SIZE rows).
  const [visibleStart, setVisibleStart] = useState(() =>
    blocks.length > WINDOWING_BLOCK_THRESHOLD ? Math.max(0, blocks.length - EARLIER_BATCH_SIZE) : 0
  );
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const listRef = useRef<HTMLDivElement | null>(null);
  const pendingListFocusRef = useRef(false);
  const [announcement, setAnnouncement] = useState('');
  // Unique per panel (the View passes its panelId as `id`), so the earlier
  // button can point aria-controls at this list (BUG-220 follow-up P2-2).
  const listId = `${id}-list`;

  const virtualized = blocks.length > VIRTUALIZE_BLOCK_THRESHOLD;
  // Older rows still hidden below the mounted start. `data-trimmed="true"` and
  // the show-earlier button appear only while this is positive, so a list
  // mounted at ≤200 drops both even after the turn grows past the threshold.
  const hiddenCount = Math.min(visibleStart, blocks.length);
  const showCount = Math.min(EARLIER_BATCH_SIZE, hiddenCount);
  const visibleBlocks = useMemo(() => (hiddenCount > 0 ? blocks.slice(hiddenCount) : blocks), [blocks, hiddenCount]);
  const showEarlier = useCallback(() => {
    const nextHidden = Math.max(0, hiddenCount - EARLIER_BATCH_SIZE);
    const nextShown = blocks.length - nextHidden;
    setVisibleStart(nextHidden);
    setAnnouncement(
      t('conversation.turnActivity.showingSteps', {
        shown: nextShown,
        total: blocks.length,
        defaultValue: `Showing ${nextShown} of ${blocks.length} steps`,
      })
    );
    // The final batch unmounts the button; hand focus to the list after commit.
    if (nextHidden === 0) pendingListFocusRef.current = true;
  }, [blocks.length, hiddenCount, t]);

  useEffect(() => {
    if (!pendingListFocusRef.current) return;
    pendingListFocusRef.current = false;
    listRef.current?.focus({ preventScroll: true });
  }, [visibleStart]);

  const handleExpandedChange = useCallback((blockId: string, open: boolean) => {
    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (open) next.add(blockId);
      else next.delete(blockId);
      return next;
    });
  }, []);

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
  // Trimmed lists name the visible range (P3-1); it matches the live region's
  // wording so a screen reader hears the same count from either source.
  const showingLabel = t('conversation.turnActivity.showingSteps', {
    shown: visibleBlocks.length,
    total: blocks.length,
    defaultValue: `Showing ${visibleBlocks.length} of ${blocks.length} steps`,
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
      <TurnActivityScrollAnchorContext.Provider value={outerAnchorCapture}>
        {blocks.length === 0 ? (
          <div className={styles.empty} role='status' data-testid='turn-activity-empty'>
            {t('conversation.turnActivity.noStepsYet')}
          </div>
        ) : (
          <>
            {hiddenCount > 0 && (
              <div className={styles.earlierBar}>
                <Button
                  size='mini'
                  type='text'
                  className={styles.footerBtn}
                  aria-controls={listId}
                  onClick={showEarlier}
                  data-testid='turn-activity-show-earlier'
                >
                  <span>
                    {t('conversation.turnActivity.showEarlier', {
                      count: showCount,
                      defaultValue: showCount === 1 ? 'Show 1 earlier step' : `Show ${showCount} earlier steps`,
                    })}
                  </span>
                </Button>
              </div>
            )}
            <div
              ref={listRef}
              id={listId}
              tabIndex={-1}
              className={styles.list}
              role='list'
              aria-label={hiddenCount > 0 ? showingLabel : listLabel}
              data-testid='turn-activity-list'
              data-scroll-mode='natural'
              data-trimmed={hiddenCount > 0 ? 'true' : undefined}
            >
              {renderedRows}
            </div>
            <span
              className={styles.srOnly}
              aria-live='polite'
              aria-atomic='true'
              data-testid='turn-activity-show-earlier-status'
            >
              {announcement}
            </span>
          </>
        )}
      </TurnActivityScrollAnchorContext.Provider>
      {activity.truncated && (
        <div className={styles.footer}>
          <span />
          <span className={styles.footerNote} data-testid='turn-activity-truncated'>
            <Info size={14} theme='outline' strokeWidth={4} aria-hidden='true' />
            <span>{t('conversation.turnActivity.truncated', { defaultValue: 'Details truncated' })}</span>
          </span>
        </div>
      )}
    </div>
  );
};

export default React.memo(TurnActivityPanel);
