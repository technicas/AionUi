/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TurnActivity } from '@/common/chat/turnActivity';
import { countRenderableBlocks, formatElapsedDuration, headerView, isTerminalStatus } from '@/common/chat/turnActivity';
import { shouldShowTurnElapsed, useTurnActivityElapsed } from '@/renderer/pages/conversation/utils/turnActivityClock';
import { Button } from '@arco-design/web-react';
import { CheckOne, Close, Forbid, Info, Lock, Right, Round, Square, Time } from '@icon-park/react';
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
  { key: 'failed', en: 'failed', tone: 'danger' },
  { key: 'denied', en: 'denied', tone: 'danger' },
  { key: 'blocked', en: 'blocked', tone: 'warning' },
  { key: 'stopped', en: 'stopped', tone: 'neutral' },
] as const;

type HeaderStatusIcon = {
  tone: 'success' | 'danger' | 'warning' | 'neutral';
  Icon: typeof CheckOne;
  filled?: boolean;
};

const resolveStatusIcon = (status: string): HeaderStatusIcon => {
  switch (status) {
    case 'done':
      return { tone: 'success', Icon: CheckOne };
    case 'failed':
      return { tone: 'danger', Icon: Close };
    case 'stopped':
      return { tone: 'neutral', Icon: Square, filled: true };
    case 'denied':
      return { tone: 'danger', Icon: Forbid };
    case 'blocked':
      return { tone: 'warning', Icon: Lock };
    default:
      return { tone: 'neutral', Icon: Round };
  }
};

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
      COUNT_KEYS.map(({ key, en, tone }) => {
        const count = view.counts[key];
        if (typeof count !== 'number' || !Number.isFinite(count) || count <= 0) return null;
        return {
          key,
          tone,
          label: t(`conversation.turnActivity.${key}Count`, { count, defaultValue: `${count} ${en}` }),
        };
      }).filter(
        (
          entry
        ): entry is {
          key: (typeof COUNT_KEYS)[number]['key'];
          tone: (typeof COUNT_KEYS)[number]['tone'];
          label: string;
        } => entry !== null
      ),
    [t, view.counts]
  );
  // CompletedSteps already appends the counts suffix to its title.
  const showCountBadges = view.titleKind !== 'CompletedSteps' && countBadges.length > 0;
  const running = activity.status === 'running';
  const statusIcon = running ? null : resolveStatusIcon(activity.status);
  const headerTone = running ? 'running' : statusIcon?.tone;
  // BUG-185: only blocks the panel can render count; `task_plan` rows live in the TurnTodo card.
  const renderableCount = useMemo(() => countRenderableBlocks(activity), [activity.blocks]);
  const hasRenderable = renderableCount > 0;
  // BUG-162 §4.14: persistent step-count chip on collapsed and expanded headers.
  const showStepsChip =
    hasRenderable && view.stepCount > 0 && view.counts.steps == null && view.titleKind !== 'CompletedSteps';

  return (
    <div
      className={styles.headerRow}
      data-testid='turn-activity-header'
      data-tone={headerTone}
      data-empty={hasRenderable ? undefined : 'true'}
      data-blocked={view.waitingApproval ? 'true' : undefined}
    >
      <Button
        type='text'
        className={`${styles.toggle} ${hasRenderable ? '' : styles.toggleEmpty}`}
        disabled={!hasRenderable}
        aria-disabled={!hasRenderable || undefined}
        aria-expanded={expanded}
        aria-controls={panelId}
        data-empty={hasRenderable ? undefined : 'true'}
        onClick={(event) => onToggle(event.currentTarget instanceof HTMLElement ? event.currentTarget : null)}
        data-testid='turn-activity-toggle'
      >
        <span
          className={styles.statusDot}
          data-status={activity.status}
          data-tone={running ? 'running' : statusIcon?.tone}
          data-pulse={running ? 'true' : undefined}
          aria-hidden='true'
        >
          {running ? (
            <>
              <span className={styles.markRing} />
              <span className={styles.pulseDot} />
            </>
          ) : (
            statusIcon && (
              <statusIcon.Icon
                size={16}
                theme={statusIcon.filled ? 'filled' : 'outline'}
                strokeWidth={4}
                aria-hidden='true'
              />
            )
          )}
        </span>
        <span
          id={headerId}
          className={`${styles.title} ${view.verbatim ? styles.titleVerbatim : ''}`}
          data-testid='turn-activity-title'
          data-verbatim={view.verbatim ? 'true' : 'false'}
          data-title-kind={view.titleKind}
        >
          {view.text}
        </span>
        <span className={styles.chips}>
          {showStepsChip && (
            <span
              className={`${styles.elapsed} ${styles.stepsChip}`}
              data-testid='turn-activity-steps-chip'
              data-count={view.stepCount}
            >
              {t('conversation.turnActivity.steps', {
                count: view.stepCount,
                defaultValue: `${view.stepCount} steps`,
              })}
            </span>
          )}
          {showCountBadges &&
            countBadges.map((entry) => (
              <span
                key={entry.key}
                className={`${styles.elapsed} ${styles.countBadge}`}
                data-testid={`turn-activity-count-${entry.key}`}
                data-count={view.counts[entry.key]}
                data-tone={entry.tone === 'neutral' ? undefined : entry.tone}
              >
                {entry.label}
              </span>
            ))}
          {activity.truncated && (
            <span
              className={`${styles.elapsed} ${styles.countBadge}`}
              data-testid='turn-activity-truncated-chip'
              data-tone='warning'
            >
              <Info size={12} theme='outline' strokeWidth={4} aria-hidden='true' />
              <span>{t('conversation.turnActivity.truncated', { defaultValue: 'Details truncated' })}</span>
            </span>
          )}
          {showElapsed && (
            <span className={`${styles.elapsed} ${styles.elapsedTime}`} data-testid='turn-activity-elapsed'>
              <Time size={12} theme='outline' strokeWidth={4} aria-hidden='true' />
              <span>{formatElapsedDuration(elapsed, t)}</span>
            </span>
          )}
        </span>
        {hasRenderable ? (
          <span
            className={`${styles.arrow} ${expanded ? styles.arrowExpanded : ''}`}
            aria-hidden='true'
            data-testid='turn-activity-arrow'
          >
            <Right size={16} theme='outline' strokeWidth={4} />
          </span>
        ) : null}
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
