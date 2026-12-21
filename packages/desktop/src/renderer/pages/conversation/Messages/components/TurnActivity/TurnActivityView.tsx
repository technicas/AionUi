/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TurnActivity } from '@/common/chat/turnActivity';
import React, { useCallback, useContext, useId, useState } from 'react';
import TurnActivityHeader from './TurnActivityHeader';
import SubagentLiveAnnouncer from './SubagentLiveAnnouncer';
import TurnActivityPanel from './TurnActivityPanel';
import { TurnActivityScrollAnchorContext } from './TurnActivityScrollAnchorContext';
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
  const reactId = useId();
  const baseId = `turn-activity-${activity.turn_id}-${reactId.replace(/[^\w-]/g, '')}`;
  const headerId = `${baseId}-header`;
  const panelId = `${baseId}-panel`;
  // BUG-160: anchor the panel header before the panel mounts/unmounts so the
  // outer message list does not auto-follow to the bottom on first expansion.
  const toggle = useCallback(
    (trigger: HTMLElement | null) => {
      captureScrollAnchor?.(trigger);
      setExpanded((value) => !value);
    },
    [captureScrollAnchor]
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
