/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * One skill-request note (REQ-036, P5-1063 §3.4): pending state with inline
 * reject reason form, or terminal state (approved/rejected/expired/cancelled).
 * All user-provided text (reason, decision reason, skill names) is rendered as
 * plain text — never parsed as Markdown/HTML.
 */

import { Button, Input, Tag } from '@arco-design/web-react';
import { Caution, Down, Up } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { TeamSkillCatalogEntry, TeamSkillRequest, TeamSkillRequestStatus } from '@/common/types/team/teamTypes';
import { clampStyle, useIsClamped } from '../activity/useIsClamped';
import { formatActivityTime } from '../activity/activityTime';
import type { ActivityIdentityResolver } from '../activity/MessageCard';
import {
  MAX_REJECT_REASON_LENGTH,
  findSkillDescription,
  requestDecider,
  requestStatusKey,
  requesterDisplayName,
} from './skillModel';
import { SkillChip } from './TeamSkillChips';
import styles from './skills.module.css';

export type SkillRequestItemError = {
  kind: 'retryable' | 'forbidden' | 'unknown-skill' | 'unavailable' | 'already-handled' | 'expired' | 'not-found';
  detail?: string;
  unknownSkills?: string[];
};

export type SkillRequestItemProps = {
  request: TeamSkillRequest;
  identity: ActivityIdentityResolver;
  catalog?: TeamSkillCatalogEntry[];
  canApprove: boolean;
  busy: boolean;
  busyAction?: 'approve' | 'reject' | null;
  error?: SkillRequestItemError | null;
  onApprove: () => void;
  onReject: (reason?: string) => void;
  onRetry?: () => void;
  /** Called when a terminal note is re-shown in the processed tab. */
  processed?: boolean;
};

const STATUS_TAG_COLOR: Record<TeamSkillRequestStatus, string> = {
  pending: 'orange',
  approved: 'green',
  rejected: 'red',
  expired: 'gray',
  cancelled: 'gray',
};

const ReasonBlock: React.FC<{ text: string; testIdPrefix: string }> = ({ text, testIdPrefix }) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  const isClamped = useIsClamped(ref, [text, expanded]);
  if (!text) return null;
  return (
    <>
      <p
        ref={ref}
        className={styles.reason}
        style={expanded ? undefined : clampStyle(2)}
        data-testid={`${testIdPrefix}-reason`}
      >
        {text}
      </p>
      {(isClamped || expanded) && (
        <button
          type='button'
          className={styles.reasonToggle}
          data-testid={`${testIdPrefix}-reason-toggle`}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? (
            <Up theme='outline' size='11' fill='currentColor' aria-hidden='true' />
          ) : (
            <Down theme='outline' size='11' fill='currentColor' aria-hidden='true' />
          )}
          {expanded
            ? t('team.activity.collapse', { defaultValue: 'Collapse' })
            : t('team.activity.expand', { defaultValue: 'Expand' })}
        </button>
      )}
    </>
  );
};

export const SkillRequestItem: React.FC<SkillRequestItemProps> = ({
  request,
  identity,
  catalog,
  canApprove,
  busy,
  busyAction,
  error,
  onApprove,
  onReject,
  onRetry,
  processed = false,
}) => {
  const { t } = useTranslation();
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const rejectButtonRef = useRef<HTMLButtonElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const memberName = requesterDisplayName(request, identity.nameOf);
  const color = identity.colorOf(request.requester_slot_id);
  const skillsLabel = request.skills.join(', ');
  const time = formatActivityTime(request.created_at);
  const decidedTime = request.decided_at ? formatActivityTime(request.decided_at) : undefined;
  const statusLabel = t(requestStatusKey(request.status), { defaultValue: request.status });

  const errorText = useMemo(() => {
    if (!error) return undefined;
    switch (error.kind) {
      case 'retryable':
        return t('team.skillRequests.actionFailed');
      case 'forbidden':
        return t('team.skillRequests.noPermission');
      case 'unknown-skill': {
        const names = (error.unknownSkills ?? []).join(', ') || error.detail || skillsLabel;
        return t('team.skillRequests.errUnknownSkill', { skills: names });
      }
      case 'already-handled':
        return `${t('team.skillRequests.alreadyHandled')} ${t('team.skillRequests.alreadyHandledHint')}`;
      case 'not-found':
        return `${t('team.skillRequests.alreadyHandled')} ${t('team.skillRequests.alreadyHandledHint')}`;
      case 'expired':
        return t('team.skillRequests.expiredHint');
      case 'unavailable':
        return error.detail || t('team.skillRequests.actionFailed');
      default:
        return t('team.skillRequests.actionFailed');
    }
  }, [error, skillsLabel, t]);

  useEffect(() => {
    if (rejecting) {
      const frame = requestAnimationFrame(() => textareaRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [rejecting]);

  useEffect(() => {
    if (error) errorRef.current?.focus?.();
  }, [error]);

  const cancelReject = useCallback(() => {
    setRejecting(false);
    setRejectReason('');
    requestAnimationFrame(() => rejectButtonRef.current?.focus());
  }, []);

  const submitReject = useCallback(() => {
    const trimmed = rejectReason.trim();
    onReject(trimmed.length > 0 ? trimmed : undefined);
  }, [onReject, rejectReason]);

  const decider = requestDecider(request);
  const decidedBy =
    decider.kind === 'user'
      ? t('team.skillRequests.decidedByUser')
      : decider.kind === 'lead'
        ? decider.name || t('team.skillRequests.decidedByLead')
        : undefined;

  const itemLabel = t('team.skillRequests.itemAria', {
    member: memberName || t('team.skillRequests.requesterUnknown'),
    skills: skillsLabel,
  });

  if (processed || request.status !== 'pending') {
    const hint =
      request.status === 'expired'
        ? t('team.skillRequests.expiredHint')
        : request.status === 'cancelled'
          ? t('team.skillRequests.cancelledHint')
          : undefined;
    const showDecisionReason = request.status === 'rejected' ? request.decision_reason : undefined;
    const showRequestReason = request.status === 'rejected' ? undefined : request.reason;
    return (
      <article
        className={styles.card}
        role='group'
        aria-label={itemLabel}
        data-testid={`team-skill-requests-item-${request.id}`}
        data-request-status={request.status}
      >
        <div className={styles.metaRow}>
          <span className={styles.requesterDot} style={{ backgroundColor: color }} aria-hidden='true' />
          <span className={styles.requester}>
            <span className={styles.srOnly}>{t('team.skillRequests.requesterLabel')}: </span>
            <bdi>{memberName || t('team.skillRequests.requesterUnknown')}</bdi>
          </span>
          <Tag
            size='small'
            color={STATUS_TAG_COLOR[request.status] ?? 'gray'}
            data-testid={`team-skill-requests-status-${request.id}`}
          >
            {statusLabel}
          </Tag>
          <span className={styles.time} title={time.full}>
            {time.label}
          </span>
        </div>
        <div className={styles.skillRow}>
          {request.skills.map((skill) => (
            <SkillChip
              key={skill}
              name={skill}
              kind='team'
              sourceLabel={t('team.skills.group.team')}
              description={findSkillDescription(catalog, skill)}
              testId={`team-skill-requests-skill-${request.id}-${skill}`}
            />
          ))}
        </div>
        {decidedBy && (
          <span className={styles.decidedMeta} data-testid={`team-skill-requests-decided-${request.id}`}>
            {decidedTime ? t('team.skillRequests.decidedAt', { by: decidedBy, time: decidedTime.label }) : decidedBy}
          </span>
        )}
        {hint && <span className={styles.decidedMeta}>{hint}</span>}
        {showDecisionReason && (
          <ReasonBlock text={showDecisionReason} testIdPrefix={`team-skill-requests-decision-reason-${request.id}`} />
        )}
        {showRequestReason && (
          <ReasonBlock text={request.reason ?? ''} testIdPrefix={`team-skill-requests-reason-${request.id}`} />
        )}
        {request.applied_skills && request.applied_skills.length > 0 && (
          <span className={styles.decidedMeta}>
            {t('team.skillRequests.appliedSkills', { skills: request.applied_skills.join(', ') })}
          </span>
        )}
        {request.already_present_skills && request.already_present_skills.length > 0 && (
          <span className={styles.decidedMeta}>
            {t('team.skillRequests.alreadyPresentSkills', { skills: request.already_present_skills.join(', ') })}
          </span>
        )}
      </article>
    );
  }

  return (
    <article
      className={styles.card}
      role='group'
      aria-label={itemLabel}
      aria-busy={busy ? 'true' : undefined}
      data-testid={`team-skill-requests-item-${request.id}`}
      data-request-status='pending'
    >
      <div className={styles.metaRow}>
        <span className={styles.requesterDot} style={{ backgroundColor: color }} aria-hidden='true' />
        <span className={styles.requester}>
          <span className={styles.srOnly}>{t('team.skillRequests.requesterLabel')}: </span>
          <bdi>{memberName || t('team.skillRequests.requesterUnknown')}</bdi>
        </span>
        <span className={styles.time} title={time.full}>
          {time.label}
        </span>
        <Tag size='small' color='orange'>
          {statusLabel}
        </Tag>
      </div>
      <div className={styles.skillRow}>
        {request.skills.map((skill) => (
          <SkillChip
            key={skill}
            name={skill}
            kind='team'
            sourceLabel={t('team.skills.group.team')}
            description={findSkillDescription(catalog, skill)}
            testId={`team-skill-requests-skill-${request.id}-${skill}`}
          />
        ))}
      </div>
      <ReasonBlock text={request.reason ?? ''} testIdPrefix={`team-skill-requests-reason-${request.id}`} />

      {error && (
        <div
          ref={errorRef}
          tabIndex={-1}
          role='alert'
          aria-live='assertive'
          className={styles.errorBar}
          data-testid={`team-skill-requests-error-${request.id}`}
        >
          <Caution theme='outline' size='12' aria-hidden='true' />
          <span>{errorText}</span>
          {error.kind === 'retryable' && onRetry && (
            <button
              type='button'
              className={styles.retryLink}
              data-testid={`team-skill-requests-retry-${request.id}`}
              onClick={onRetry}
            >
              {t('team.skillRequests.retryAction')}
            </button>
          )}
        </div>
      )}

      {rejecting ? (
        <div className={styles.rejectForm}>
          <Input.TextArea
            ref={textareaRef as never}
            data-testid={`team-skill-requests-reject-reason-${request.id}`}
            value={rejectReason}
            disabled={busy}
            autoSize={{ minRows: 2, maxRows: 4 }}
            maxLength={MAX_REJECT_REASON_LENGTH}
            placeholder={t('team.skillRequests.rejectReasonPlaceholder')}
            aria-label={t('team.skillRequests.rejectReasonPlaceholder')}
            onChange={(value) => setRejectReason(value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                if (!busy) cancelReject();
              }
            }}
          />
          <span className={styles.rejectHint}>{t('team.skillRequests.rejectReasonHint')}</span>
          <div className={styles.actions}>
            <Button
              size='small'
              data-testid={`team-skill-requests-reject-cancel-${request.id}`}
              disabled={busy}
              onClick={cancelReject}
            >
              {t('common.cancel', { defaultValue: 'Cancel' })}
            </Button>
            <Button
              type='primary'
              status='danger'
              size='small'
              loading={busy && busyAction === 'reject'}
              data-testid={`team-skill-requests-reject-confirm-${request.id}`}
              disabled={busy}
              onClick={submitReject}
            >
              {busy && busyAction === 'reject'
                ? t('team.skillRequests.rejecting')
                : t('team.skillRequests.rejectConfirm')}
            </Button>
          </div>
        </div>
      ) : (
        canApprove && (
          <div className={styles.actions}>
            <Button
              ref={rejectButtonRef as never}
              size='small'
              data-testid={`team-skill-requests-reject-${request.id}`}
              disabled={busy}
              onClick={() => setRejecting(true)}
            >
              {t('team.skillRequests.reject')}
            </Button>
            <Button
              type='primary'
              size='small'
              loading={busy && busyAction === 'approve'}
              data-testid={`team-skill-requests-approve-${request.id}`}
              disabled={busy}
              onClick={onApprove}
            >
              {busy && busyAction === 'approve' ? t('team.skillRequests.approving') : t('team.skillRequests.approve')}
            </Button>
          </div>
        )
      )}
    </article>
  );
};

export default SkillRequestItem;
