/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TurnActivity } from '@/common/chat/turnActivity';
import { formatElapsedDuration, headerView, isTerminalStatus } from '@/common/chat/turnActivity';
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
  onToggle: (trigger: HTMLElement | null) => void;
};

const COUNT_KEYS = [
  { key: 'failed', en: 'failed' },
  { key: 'denied', en: 'denied' },
  { key: 'blocked', en: 'blocked' },
  { key: 'stopped', en: 'stopped' },
] as const;

const TurnActivityHeader: React.FC<TurnActivityHeaderProps> = ({ activity, headerId, panelId, expanded, onToggle }) => {
  const { t } = useTranslation();
  const elapsed = useTurnActivityElapsed(activity);
  const terminal = isTerminalStatus(activity.status);
  const view = useMemo(
    () => headerView(activity.header, t, { elapsedMs: elapsed, status: activity.status }),
    [activity.header, activity.status, elapsed, t]
  );
  // WorkedFor embeds its duration in the title; other terminal kinds show a separate elapsed chip.
  const showElapsed = shouldShowTurnElapsed(elapsed, terminal) && view.titleKind !== 'WorkedFor';
  const countBadges = useMemo(
    () =>
      COUNT_KEYS.map(({ key, en }) => {
        const count = view.counts[key];
        if (typeof count !== 'number' || !Number.isFinite(count) || count <= 0) return null;
        return {
          key,
          label: t(`conversation.turnActivity.${key}Count`, { count, defaultValue: `${count} ${en}` }),
        };
      }).filter((entry): entry is { key: (typeof COUNT_KEYS)[number]['key']; label: string } => entry !== null),
    [t, view.counts]
  );
  // CompletedSteps already appends the counts suffix to its title.
  const showCountBadges = view.titleKind !== 'CompletedSteps' && countBadges.length > 0;

  return (
    <div className={styles.headerRow} data-testid='turn-activity-header'>
      <Button
        type='text'
        className={styles.toggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={(event) => onToggle(event.currentTarget instanceof HTMLElement ? event.currentTarget : null)}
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
        {showCountBadges &&
          countBadges.map((entry) => (
            <span
              key={entry.key}
              className={`${styles.elapsed} ${styles.countBadge}`}
              data-testid={`turn-activity-count-${entry.key}`}
              data-count={view.counts[entry.key]}
            >
              {entry.label}
            </span>
          ))}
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
