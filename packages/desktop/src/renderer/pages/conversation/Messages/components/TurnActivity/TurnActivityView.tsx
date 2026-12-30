/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import type { TurnActivity } from '@/common/chat/turnActivity';
import TurnActivityHeader from './TurnActivityHeader';
import SubagentLiveAnnouncer from './SubagentLiveAnnouncer';
import TurnActivityPanel from './TurnActivityPanel';
import { TurnActivityOuterScrollContext, TurnActivityScrollAnchorContext } from './TurnActivityScrollAnchorContext';
import type { TurnActivityMessageLike } from './TurnActivityRowDetail';
import styles from './TurnActivity.module.css';

type TurnActivityViewProps = {
  activity: TurnActivity;
  messages?: ReadonlyArray<TurnActivityMessageLike>;
  conversationId?: string;
};

/**
 * One turn's unified activity header + collapsible panel. Default collapsed;
 * waiting-approval turns surface the hint in the header without auto-expanding.
 */
const TurnActivityView: React.FC<TurnActivityViewProps> = ({ activity, messages, conversationId }) => {
  const [expanded, setExpanded] = useState(false);
  const captureScrollAnchor = useContext(TurnActivityScrollAnchorContext);
  const outerScroll = useContext(TurnActivityOuterScrollContext);
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;
  const followFrameRef = useRef<number | null>(null);
  const reactId = useId();
  const baseId = `turn-activity-${activity.turn_id}-${reactId.replace(/[^\w-]/g, '')}`;
  const headerId = `${baseId}-header`;
  const panelId = `${baseId}-panel`;

  useEffect(
    () => () => {
      if (followFrameRef.current !== null) {
        cancelAnimationFrame(followFrameRef.current);
        followFrameRef.current = null;
      }
    },
    []
  );

  // BUG-160: anchor the panel header before the panel mounts/unmounts so the
  // outer message list does not auto-follow to the bottom on first expansion.
  // BUG-220: except when the reader is already pinned to the bottom — then the
  // expanded panel should land on its latest rows, so follow after commit.
  const toggle = useCallback(
    (trigger: HTMLElement | null) => {
      // Any frame still queued from a previous toggle is stale: a collapse (or
      // another expand) before it runs must cancel it so it never scrolls.
      if (followFrameRef.current !== null) {
        cancelAnimationFrame(followFrameRef.current);
        followFrameRef.current = null;
      }
      const expanding = !expandedRef.current;
      const followToBottom = expanding && (outerScroll?.isPinnedToBottom() ?? false);
      captureScrollAnchor?.(trigger);
      if (followToBottom) {
        followFrameRef.current = requestAnimationFrame(() => {
          followFrameRef.current = null;
          outerScroll?.scrollToBottom('auto');
        });
      }
      setExpanded(expanding);
    },
    [captureScrollAnchor, outerScroll]
  );

  return (
    <div
      className={styles.container}
      data-expanded={expanded ? 'true' : 'false'}
      data-testid='turn-activity-view'
      data-turn-id={activity.turn_id}
      data-activity-status={activity.status}
    >
      <TurnActivityHeader
        activity={activity}
        headerId={headerId}
        panelId={panelId}
        expanded={expanded}
        onToggle={toggle}
      />
      {expanded && (
        <TurnActivityPanel
          id={panelId}
          headerId={headerId}
          activity={activity}
          messages={messages}
          conversationId={conversationId}
        />
      )}
      <SubagentLiveAnnouncer />
    </div>
  );
};

export default React.memo(TurnActivityView);
