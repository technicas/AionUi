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

const lastVisibleBlockId = (blocks: TurnActivityBlock[]): string | undefined => blocks[blocks.length - 1]?.id;

const TurnActivityPanel: React.FC<TurnActivityPanelProps> = ({ id, headerId, activity, messages, conversationId }) => {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pinnedRef = useRef(true);
  const previousSignatureRef = useRef<string>('');
  const [showNewSteps, setShowNewSteps] = useState(false);

  const blocks = activity.blocks;
  const virtualized = blocks.length > VIRTUALIZE_BLOCK_THRESHOLD;
  const signature = `${blocks.length}:${lastVisibleBlockId(blocks) ?? ''}`;

  const scrollToBottom = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
    pinnedRef.current = true;
    setShowNewSteps(false);
  }, []);

  const handleScroll = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const gap = element.scrollHeight - element.scrollTop - element.clientHeight;
    const pinned = gap <= FOLLOW_BOTTOM_THRESHOLD_PX;
    pinnedRef.current = pinned;
    if (pinned) setShowNewSteps(false);
  }, []);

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
      }
    } else {
      setShowNewSteps(true);
    }
  }, [blocks.length, signature]);

  const renderedRows = useMemo(
    () =>
      blocks.map((block) => (
        <TurnActivityRow
          key={block.id}
          block={block}
          messages={messages}
          conversationId={conversationId}
          virtualized={virtualized}
        />
      )),
    [blocks, conversationId, messages, virtualized]
  );

  return (
    <div
      id={id}
      className={styles.panel}
      role='region'
      aria-labelledby={headerId}
      data-testid='turn-activity-panel'
      data-turn-id={activity.turn_id}
    >
      <div ref={scrollRef} className={styles.list} role='list' onScroll={handleScroll} data-testid='turn-activity-list'>
        {renderedRows}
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
