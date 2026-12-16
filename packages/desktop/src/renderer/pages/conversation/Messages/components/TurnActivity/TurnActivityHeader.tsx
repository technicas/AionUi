/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TurnActivity } from '@/common/chat/turnActivity';
import { formatElapsedDuration, headerView } from '@/common/chat/turnActivity';
import { shouldShowTurnElapsed, useTurnActivityElapsed } from '@/renderer/pages/conversation/utils/turnActivityClock';
import { Button } from '@arco-design/web-react';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './TurnActivity.module.css';

type TurnActivityHeaderProps = {
  activity: TurnActivity;
  headerId: string;
  panelId: string;
  expanded: boolean;
  onToggle: () => void;
};

const TurnActivityHeader: React.FC<TurnActivityHeaderProps> = ({ activity, headerId, panelId, expanded, onToggle }) => {
  const { t } = useTranslation();
  const view = useMemo(() => headerView(activity.header, t), [activity.header, t]);
  const elapsed = useTurnActivityElapsed(activity);
  const showElapsed = shouldShowTurnElapsed(elapsed);

  return (
    <div className={styles.headerRow} data-testid='turn-activity-header'>
      <Button
        type='text'
        className={styles.toggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={onToggle}
        data-testid='turn-activity-toggle'
      >
        <span
          className={styles.statusDot}
          data-status={activity.status}
          data-pulse={activity.status === 'running' ? 'true' : undefined}
          aria-hidden='true'
        />
        <span
          id={headerId}
          className={`${styles.title} ${view.verbatim ? styles.titleVerbatim : ''}`}
          data-testid='turn-activity-title'
          data-verbatim={view.verbatim ? 'true' : 'false'}
          data-title-kind={view.titleKind}
        >
          {view.text}
        </span>
        {showElapsed && (
          <span className={styles.elapsed} data-testid='turn-activity-elapsed'>
            {formatElapsedDuration(elapsed, t)}
          </span>
        )}
        <span
          className={`${styles.arrow} ${expanded ? styles.arrowExpanded : ''}`}
          aria-hidden='true'
          data-testid='turn-activity-arrow'
        >
          ▸
        </span>
      </Button>
      {view.waitingApproval && (
        <span className={styles.blockedHint} data-testid='turn-activity-blocked-hint'>
          {t('conversation.turnActivity.blockedHint', { defaultValue: 'Waiting for your approval to continue' })}
        </span>
      )}
    </div>
  );
};

export default React.memo(TurnActivityHeader);
