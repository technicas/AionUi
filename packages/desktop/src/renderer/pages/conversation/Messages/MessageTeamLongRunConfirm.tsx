/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TeamAutonomyBudget } from '@/common/types/team/teamTypes';
import { Button, Card } from '@arco-design/web-react';
import { Caution, CheckOne } from '@icon-park/react';
import React, { useEffect, useId, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { formatAutonomyHours, type TeamAutonomyTimeUnits } from '@/renderer/pages/team/hooks/teamAutonomyView';
import styles from './components/MessagePermission/PermissionRequestPanel.module.css';
import own from './MessageTeamLongRunConfirm.module.css';

export type TeamLongRunConfirmStatus = 'pending' | 'approved' | 'rejected' | 'expired';
export type TeamLongRunConfirmSubmitting = 'approve' | 'reject' | null;

export type MessageTeamLongRunConfirmProps = {
  requestId: string;
  reason?: string;
  requestedAt: number;
  budget: TeamAutonomyBudget;
  status: TeamLongRunConfirmStatus;
  submitting: TeamLongRunConfirmSubmitting;
  error: boolean;
  onDecision: (approve: boolean) => void;
  onRetry: () => void;
};

/**
 * REQ-055 long-running mode confirmation card (design §3): state-driven by the
 * autonomy snapshot's `pending_long_running_request` (no message type). The
 * budget rows render the snapshot captured in the request payload, never the
 * settings-page values. Transitions to approved / rejected / expired come from
 * the parent; this component only renders and manages focus for the feedback
 * and error rows (mirroring `MessagePlanApproval`).
 */
const MessageTeamLongRunConfirm: React.FC<MessageTeamLongRunConfirmProps> = ({
  requestId,
  budget,
  status,
  submitting,
  error,
  onDecision,
  onRetry,
}) => {
  const { t } = useTranslation();
  const idPrefix = useId();
  const titleId = `${idPrefix}-title`;
  const statusRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const locked = submitting !== null;

  useEffect(() => {
    if (status === 'approved' || status === 'rejected') statusRef.current?.focus();
  }, [status]);

  useEffect(() => {
    if (error && status === 'pending') errorRef.current?.focus();
  }, [error, status]);

  const units: TeamAutonomyTimeUnits = useMemo(
    () => ({ hour: t('team.autonomy.unitHour'), minute: t('team.autonomy.unitMinute') }),
    [t]
  );
  const durationText = formatAutonomyHours(budget.max_wall_clock_hours, units) ?? '';

  return (
    <Card className={styles.card} bordered={false} data-testid='team-long-run-confirm-card' data-request-id={requestId}>
      <div
        className={`${styles.panel} ${own.panel}`}
        role='region'
        aria-labelledby={titleId}
        aria-busy={locked ? 'true' : undefined}
        data-testid='team-long-run-confirm'
      >
        <div className={own.titleRow}>
          <span className={own.title} id={titleId} data-testid='team-long-run-confirm-title'>
            {t('team.longRunConfirm.title')}
          </span>
          <span className={styles.operationBadge}>{t('settings.teamAutoContinueEnabled')}</span>
        </div>
        <span className={styles.description}>{t('team.longRunConfirm.desc')}</span>

        <div className={`${styles.detailBlock} ${own.budgetBlock}`} data-testid='team-long-run-confirm-budget'>
          <span className={own.budgetTitle}>{t('team.longRunConfirm.budgetTitle')}</span>
          <div className={own.budgetRow}>
            <span className={own.budgetLabel}>{t('settings.teamAutoContinueMaxTurns')}</span>
            <span className={own.budgetValue}>{`${budget.max_turns} ${t('settings.teamAutoContinueUnitTurns')}`}</span>
          </div>
          <div className={own.budgetRow}>
            <span className={own.budgetLabel}>{t('settings.teamAutoContinueMaxDuration')}</span>
            <span className={own.budgetValue}>{durationText}</span>
          </div>
          <div className={own.budgetRow}>
            <span className={own.budgetLabel}>{t('settings.teamAutoContinueMaxNoProgress')}</span>
            <span className={own.budgetValue}>
              {`${budget.max_no_progress} ${t('settings.teamAutoContinueUnitTimes')}`}
            </span>
          </div>
        </div>

        <div className={own.notes}>
          <span className={own.note}>· {t('team.longRunConfirm.noteStop')}</span>
          <span className={own.note}>· {t('team.longRunConfirm.noteNoNotification')}</span>
        </div>

        {status === 'pending' ? (
          <>
            {error ? (
              <div
                ref={errorRef}
                className={`${styles.feedback} ${styles.error} ${own.errorBox}`}
                role='alert'
                aria-live='assertive'
                tabIndex={-1}
                data-testid='team-long-run-confirm-error'
              >
                <Caution theme='outline' size={16} aria-hidden='true' />
                <span className={own.errorText}>{t('messages.askSubmitError')}</span>
                <Button
                  size='mini'
                  type='text'
                  disabled={locked}
                  onClick={onRetry}
                  data-testid='team-long-run-confirm-retry'
                >
                  {t('messages.askRetry')}
                </Button>
              </div>
            ) : null}
            <div className={own.actions}>
              <Button
                type='primary'
                size='small'
                disabled={locked}
                onClick={() => onDecision(true)}
                data-testid='team-long-run-confirm-approve'
              >
                {submitting === 'approve' ? t('messages.askSubmitting') : t('team.longRunConfirm.approve')}
              </Button>
              <Button
                size='small'
                disabled={locked}
                onClick={() => onDecision(false)}
                data-testid='team-long-run-confirm-reject'
              >
                {submitting === 'reject' ? t('messages.askSubmitting') : t('team.longRunConfirm.reject')}
              </Button>
            </div>
          </>
        ) : status === 'approved' || status === 'rejected' ? (
          <div
            ref={statusRef}
            className={`${styles.feedback} ${status === 'approved' ? styles.success : own.rejectedFeedback}`}
            role='status'
            aria-live='polite'
            tabIndex={-1}
            data-testid='team-long-run-confirm-status'
          >
            {status === 'approved' ? <CheckOne theme='outline' size={16} aria-hidden='true' /> : null}
            <span>{status === 'approved' ? t('team.longRunConfirm.approved') : t('team.longRunConfirm.rejected')}</span>
          </div>
        ) : (
          <div className={own.expired} data-testid='team-long-run-confirm-expired'>
            {t('team.longRunConfirm.expired')}
          </div>
        )}
      </div>
    </Card>
  );
};

export default MessageTeamLongRunConfirm;
