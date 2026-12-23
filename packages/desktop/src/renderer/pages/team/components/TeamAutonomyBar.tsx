/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Button, Message } from '@arco-design/web-react';
import { Attention, CheckOne, Close, Info, Pause, Play, Refresh, SquareSmall, Timer } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  formatAutonomyHours,
  formatAutonomyRemainingMs,
  type TeamAutonomyTimeUnits,
  type TeamAutonomyView,
} from '../hooks/teamAutonomyView';
import styles from './TeamAutonomyBar.module.css';

export type TeamAutonomyBarProps = {
  /** Output of `deriveTeamAutonomyView(state, { sessionStopped })`. */
  view: TeamAutonomyView;
  /** Stop auto-continue: POST /api/teams/{id}/autonomy/stop. Failures are toasted by the caller. */
  onStop: () => Promise<unknown>;
  /** Resume auto-continue: PATCH /api/teams/{id}/autonomy { paused: false }. */
  onResume: () => Promise<unknown>;
  /** Pending-confirm "Review": switch to the Leader column and focus the confirm card. */
  onViewConfirm?: () => void;
};

const REMAINING_REFRESH_MS = 30_000;

type StoppedContent = {
  Icon: React.ComponentType<{ size?: number | string; fill?: string; className?: string }>;
  iconClass: string;
  text: string;
};

/**
 * REQ-055 team-level auto-continue status bar (design §1, §3.4):
 * one full-width bar under the team tabs, shared by parallel/single/board views.
 * Purely presentational — the snapshot lives in `useTeamAutonomy`, the view is
 * derived by `deriveTeamAutonomyView`, and the remaining-time clock ticks every
 * 30s inside this component (never per-second).
 */
const TeamAutonomyBar: React.FC<TeamAutonomyBarProps> = ({ view, onStop, onResume, onViewConfirm }) => {
  const { t } = useTranslation();
  const [stopping, setStopping] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [dismissedStopKeys, setDismissedStopKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [now, setNow] = useState(() => Date.now());
  const [deadlineAt, setDeadlineAt] = useState<number | null>(() =>
    view.kind === 'running' && view.remainingMin !== null ? Date.now() + view.remainingMin * 60_000 : null
  );
  const stoppingRef = useRef(false);
  const resumingRef = useRef(false);

  const runningRemainingMin = view.kind === 'running' ? view.remainingMin : null;

  // Re-anchor the countdown whenever a fresh derived view arrives.
  useEffect(() => {
    if (view.kind === 'running' && runningRemainingMin !== null) {
      const anchorNow = Date.now();
      setDeadlineAt(anchorNow + runningRemainingMin * 60_000);
      setNow(anchorNow);
    } else {
      setDeadlineAt(null);
    }
  }, [view, runningRemainingMin]);

  // 30s refresh only while running with a visible countdown; paused when the
  // document is hidden and recomputed immediately when it becomes visible again.
  useEffect(() => {
    if (view.kind !== 'running' || deadlineAt === null) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };
    const start = () => {
      if (timer === null) timer = setInterval(() => setNow(Date.now()), REMAINING_REFRESH_MS);
    };
    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        stop();
      } else {
        setNow(Date.now());
        start();
      }
    };
    if (typeof document === 'undefined' || !document.hidden) start();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      stop();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [deadlineAt, view.kind]);

  const handleStop = useCallback(async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    setStopping(true);
    try {
      await onStop();
    } catch {
      // The caller (useTeamAutonomy.stop) already toasted + reconciled; just release loading.
    } finally {
      stoppingRef.current = false;
      setStopping(false);
    }
  }, [onStop]);

  const handleResume = useCallback(async () => {
    if (resumingRef.current) return;
    resumingRef.current = true;
    setResuming(true);
    try {
      await onResume();
    } catch {
      // The caller (useTeamAutonomy.resume) already toasted; stay paused.
    } finally {
      resumingRef.current = false;
      setResuming(false);
    }
  }, [onResume]);

  const units: TeamAutonomyTimeUnits = useMemo(
    () => ({ hour: t('team.autonomy.unitHour'), minute: t('team.autonomy.unitMinute') }),
    [t]
  );

  const stoppedContent = useCallback(
    (
      reason: Extract<TeamAutonomyView, { kind: 'stopped' }>['reason'],
      budget: Extract<TeamAutonomyView, { kind: 'stopped' }>['budget']
    ): StoppedContent => {
      switch (reason) {
        case 'goal_complete':
          return { Icon: CheckOne, iconClass: styles.iconSuccess, text: t('team.autonomy.stoppedCompleted') };
        case 'max_turns':
          return {
            Icon: Info,
            iconClass: styles.iconWarning,
            text: t('team.autonomy.stoppedMaxTurns', { max: budget.max_turns }),
          };
        case 'max_wall_clock':
          return {
            Icon: Info,
            iconClass: styles.iconWarning,
            text: t('team.autonomy.stoppedMaxDuration', {
              duration: formatAutonomyHours(budget.max_wall_clock_hours, units) ?? '',
            }),
          };
        case 'no_progress':
          return {
            Icon: Info,
            iconClass: styles.iconWarning,
            text: t('team.autonomy.stoppedNoProgress', { max: budget.max_no_progress }),
          };
        case 'error_terminal':
          return { Icon: Attention, iconClass: styles.iconDanger, text: t('team.autonomy.stoppedError') };
        default:
          return { Icon: Info, iconClass: styles.iconTertiary, text: t('team.autonomy.stoppedGeneric') };
      }
    },
    [t, units]
  );

  if (view.kind === 'hidden') return null;
  if (view.kind === 'stopped' && dismissedStopKeys.has(view.dismissKey)) return null;

  const busy = stopping || resuming;

  let icon: React.ReactNode = null;
  let mainText = '';
  let detailText: string | null = null;
  let announceText = '';
  let actions: React.ReactNode = null;
  let titleText: string | undefined;
  const barClass = view.kind === 'paused' ? `${styles.bar} ${styles.barPaused}` : styles.bar;

  if (view.kind === 'running') {
    icon = (
      <span className={`${styles.icon} ${styles.iconPrimary}`} aria-hidden='true'>
        <Refresh size={16} fill='currentColor' />
      </span>
    );
    mainText =
      view.current === 0 || view.max <= 0
        ? t('team.autonomy.runningIdle')
        : t('team.autonomy.running', { current: view.current, max: view.max });
    const remainingText = deadlineAt !== null ? formatAutonomyRemainingMs(deadlineAt - now, units) : null;
    const remainingLabel = remainingText ? t('team.autonomy.remainingTime', { time: remainingText }) : null;
    const noProgressLabel =
      view.noProgress >= 1 ? t('team.autonomy.noProgress', { count: view.noProgress, max: view.maxNoProgress }) : null;
    detailText = [remainingLabel, noProgressLabel].filter(Boolean).join(' · ') || null;
    announceText = mainText;
    titleText = [mainText, remainingLabel, noProgressLabel].filter(Boolean).join(' / ');
    actions = (
      <Button
        size='small'
        type='text'
        status='danger'
        className={`${styles.stopButton} team-autonomy-stop-button`}
        loading={stopping}
        disabled={stopping}
        aria-label={t('team.autonomy.stop')}
        title={t('team.autonomy.stopTooltip')}
        onClick={() => void handleStop()}
        data-testid='team-autonomy-stop'
      >
        <span className={styles.stopLabel}>{t('team.autonomy.stop')}</span>
        <SquareSmall size={12} fill='currentColor' aria-hidden='true' />
      </Button>
    );
  } else if (view.kind === 'pending_confirm') {
    icon = (
      <span className={`${styles.icon} ${styles.iconWarning}`} aria-hidden='true'>
        <Timer size={16} fill='currentColor' />
      </span>
    );
    mainText = t('team.longRunConfirm.waitingConfirm');
    announceText = mainText;
    actions = (
      <Button
        size='small'
        type='primary'
        className={styles.primaryButton}
        onClick={() => onViewConfirm?.()}
        data-testid='team-autonomy-view-confirm'
      >
        {t('team.longRunConfirm.viewConfirm')}
      </Button>
    );
  } else if (view.kind === 'paused') {
    icon = (
      <span className={`${styles.icon} ${styles.iconWarning}`} aria-hidden='true'>
        <Pause size={16} fill='currentColor' />
      </span>
    );
    mainText = t('team.autonomy.paused');
    const reasonText =
      view.reason === 'user_stop'
        ? t('team.autonomy.pausedReasonUserStop')
        : view.reason === 'user_cancel'
          ? t('team.autonomy.pausedReasonUserCancel')
          : null;
    detailText = [
      reasonText,
      t('team.autonomy.continuedCount', { count: view.turnsUsed }),
      t('team.autonomy.pausedHint'),
    ]
      .filter(Boolean)
      .join(' · ');
    announceText = reasonText ? `${mainText} · ${reasonText}` : mainText;
    actions = (
      <Button
        size='small'
        type='primary'
        className={styles.primaryButton}
        loading={resuming}
        disabled={resuming}
        onClick={() => void handleResume()}
        data-testid='team-autonomy-resume'
      >
        <Play size={12} fill='currentColor' aria-hidden='true' />
        {t('team.autonomy.resume')}
      </Button>
    );
  } else {
    // stopped
    const content = stoppedContent(view.reason, view.budget);
    const Icon = content.Icon;
    icon = (
      <span className={`${styles.icon} ${content.iconClass}`} aria-hidden='true'>
        <Icon size={16} fill='currentColor' />
      </span>
    );
    mainText = content.text;
    announceText = mainText;
    actions = (
      <Button
        size='mini'
        type='text'
        className={styles.iconButton}
        aria-label={t('team.autonomy.dismiss')}
        title={t('team.autonomy.dismiss')}
        onClick={() => {
          const key = view.dismissKey;
          setDismissedStopKeys((prev) => new Set(prev).add(key));
          Message.info(t('team.autonomy.dismissToast'));
        }}
        data-testid='team-autonomy-dismiss'
      >
        <Close size={14} fill='currentColor' aria-hidden='true' />
      </Button>
    );
  }

  return (
    <div
      className={barClass}
      data-testid='team-autonomy-bar'
      data-kind={view.kind}
      aria-busy={busy ? 'true' : undefined}
      title={titleText}
    >
      <div className={styles.row}>
        <div className='sr-only' role='status' aria-live='polite' aria-atomic='true' data-testid='team-autonomy-live'>
          {announceText}
        </div>
        {icon}
        <div className={styles.texts} aria-hidden='true'>
          <span className={styles.mainText} data-testid='team-autonomy-main'>
            {mainText}
          </span>
          {detailText ? (
            <span className={styles.detail} aria-live='off' data-testid='team-autonomy-detail'>
              {detailText}
            </span>
          ) : null}
        </div>
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </div>
    </div>
  );
};

export default TeamAutonomyBar;
