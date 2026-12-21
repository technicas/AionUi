/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Skill requests approval panel (REQ-036, P5-1063 §3.4, P5-1064 §9.5).
 * Portal non-modal dialog anchored to the trigger: header with pending count,
 * pending/processed tabs, request notes, inline reject reason, single-flight
 * approve/reject, and explicit 409/410/403/422 handling.
 */

import { Message, Radio, Spin } from '@arco-design/web-react';
import { Caution, CloseSmall, Lightning } from '@icon-park/react';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import type { TeamSkillCatalogEntry, TeamSkillRequest } from '@/common/types/team/teamTypes';
import type { ActivityIdentityResolver } from '../activity/MessageCard';
import { computePanelPosition } from './panelAnchor';
import { formatPendingCount, requesterDisplayName } from './skillModel';
import { SkillRequestItem, type SkillRequestItemError } from './SkillRequestItem';
import type { SkillRequestActionOutcome, UseTeamSkillRequestsResult } from './useTeamSkills';
import styles from './skills.module.css';

export type SkillRequestsPanelProps = {
  anchorRef: React.RefObject<HTMLElement | null>;
  requests: UseTeamSkillRequestsResult;
  identity: ActivityIdentityResolver;
  catalog?: TeamSkillCatalogEntry[];
  /** Optimistic approval permission (UI allows first; 403 flips to read-only). */
  canApprove?: boolean;
  initialTab?: 'pending' | 'processed';
  onClose: (restoreFocus: boolean) => void;
};

type BusyState = { id: string; action: 'approve' | 'reject' } | null;
type ItemErrorState = { id: string; error: SkillRequestItemError } | null;
type LastAction = { id: string; action: 'approve' | 'reject'; reason?: string } | null;

const PANEL_MAX_WIDTH = 380;
const PANEL_MAX_HEIGHT = 520;

export const SkillRequestsPanel: React.FC<SkillRequestsPanelProps> = ({
  anchorRef,
  requests,
  identity,
  catalog,
  canApprove = true,
  initialTab = 'pending',
  onClose,
}) => {
  const { t } = useTranslation();
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const [tab, setTab] = useState<'pending' | 'processed'>(initialTab);
  const [position, setPosition] = useState<{ left: number; top: number }>({ left: 8, top: 60 });
  const [busy, setBusy] = useState<BusyState>(null);
  const [itemError, setItemError] = useState<ItemErrorState>(null);
  const [lastAction, setLastAction] = useState<LastAction>(null);
  const [forbidden, setForbidden] = useState(false);
  const inFlightRef = useRef(false);

  const effectiveCanApprove = canApprove && !forbidden;

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const panel = {
      width: Math.min(PANEL_MAX_WIDTH, vw - 16),
      height: Math.min(vh * 0.7, PANEL_MAX_HEIGHT),
    };
    const rect = anchor?.getBoundingClientRect() ?? null;
    const rtl = anchor ? getComputedStyle(anchor).direction === 'rtl' : false;
    setPosition(computePanelPosition(rect, panel, { width: vw, height: vh }, rtl));
  }, [anchorRef]);

  useEffect(() => {
    updatePosition();
    window.addEventListener('resize', updatePosition);
    const raf = requestAnimationFrame(() => panelRef.current?.focus());
    return () => {
      window.removeEventListener('resize', updatePosition);
      cancelAnimationFrame(raf);
    };
  }, [updatePosition]);

  // Outside click closes the panel (anchored trigger excluded).
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (panelRef.current?.contains(event.target)) return;
      if (anchorRef.current?.contains(event.target)) return;
      onClose(true);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [anchorRef, onClose]);

  const memberNameOf = useCallback(
    (request: TeamSkillRequest) => requesterDisplayName(request, identity.nameOf),
    [identity]
  );

  const runAction = useCallback(
    async (id: string, action: 'approve' | 'reject', reason?: string) => {
      if (inFlightRef.current || forbidden) return;
      inFlightRef.current = true;
      setBusy({ id, action });
      setItemError(null);
      setLastAction({ id, action, reason });
      let outcome: SkillRequestActionOutcome;
      try {
        outcome = action === 'approve' ? await requests.approve(id) : await requests.reject(id, reason);
      } finally {
        inFlightRef.current = false;
        setBusy(null);
      }
      const handleFailure = (kind: SkillRequestItemError['kind'], extra?: Partial<SkillRequestItemError>) => {
        setItemError({ id, error: { kind, ...extra } });
      };
      switch (outcome.kind) {
        case 'ok': {
          const request = outcome.response.request;
          const member = memberNameOf(request);
          if (action === 'approve') {
            const applied = outcome.response.applied ?? request.applied_skills ?? [];
            const already = outcome.response.already_present ?? request.already_present_skills ?? [];
            if (applied.length === 0 && already.length > 0) {
              Message.info(t('team.skillRequests.approvedResultAlready', { member, skill: already.join(', ') }));
            } else {
              Message.success(
                t('team.skillRequests.approvedToast', {
                  member,
                  skill: (applied.length > 0 ? applied : request.skills).join(', '),
                })
              );
            }
          } else {
            Message.success(t('team.skillRequests.rejectedToast', { member }));
          }
          return;
        }
        case 'already-handled':
          Message.info(t('team.skillRequests.alreadyHandled'));
          handleFailure('already-handled');
          void requests.refresh();
          return;
        case 'not-found':
          Message.info(t('team.skillRequests.alreadyHandled'));
          handleFailure('not-found');
          void requests.refresh();
          return;
        case 'expired':
          Message.info(t('team.skillRequests.expiredHint'));
          handleFailure('expired');
          void requests.refresh();
          return;
        case 'forbidden':
          setForbidden(true);
          Message.error(t('team.skillRequests.noPermission'));
          handleFailure('forbidden');
          return;
        case 'unknown-skill':
          handleFailure('unknown-skill', { detail: outcome.detail, unknownSkills: outcome.unknownSkills });
          Message.error(
            t('team.skillRequests.errUnknownSkill', {
              skills: outcome.unknownSkills.join(', ') || outcome.detail || id,
            })
          );
          return;
        case 'unavailable':
          handleFailure('unavailable', { detail: outcome.detail });
          Message.error(outcome.detail || t('team.skillRequests.actionFailed'));
          return;
        case 'error':
        default:
          handleFailure('retryable');
          Message.error(t('team.skillRequests.actionFailed'));
      }
    },
    [forbidden, memberNameOf, requests, t]
  );

  const approve = useCallback(
    (id: string) => {
      void runAction(id, 'approve');
    },
    [runAction]
  );
  const reject = useCallback(
    (id: string, reason?: string) => {
      void runAction(id, 'reject', reason);
    },
    [runAction]
  );
  const retry = useCallback(() => {
    if (!lastAction) return;
    void runAction(lastAction.id, lastAction.action, lastAction.reason);
  }, [lastAction, runAction]);

  const panelBusy = Boolean(busy) || requests.busy;
  const list = tab === 'pending' ? requests.pending : requests.processed;
  const title = t('team.skillRequests.title');
  const pendingTabLabel = t('team.skillRequests.tabPending', { count: requests.pendingCount });
  const processedTabLabel = t('team.skillRequests.tabProcessed');
  const footHint = t('team.skillRequests.emptyHint');

  const renderBody = () => {
    if (requests.loading) {
      return (
        <div className={styles.loadingState} role='status' data-testid='team-skill-requests-loading'>
          <Spin size={16} />
          <span>{t('team.skillRequests.loading')}</span>
        </div>
      );
    }
    if (requests.error) {
      return (
        <div className={styles.list}>
          <div className={styles.errorBar} role='alert' data-testid='team-skill-requests-load-error'>
            <Caution theme='outline' size='13' aria-hidden='true' />
            <span>{t('team.skillRequests.loadFailed')}</span>
            <button
              type='button'
              className={styles.retryLink}
              data-testid='team-skill-requests-load-retry'
              onClick={() => void requests.refresh()}
            >
              {t('common.retry', { defaultValue: 'Retry' })}
            </button>
          </div>
        </div>
      );
    }
    if (list.length === 0) {
      return (
        <div className={styles.emptyState} data-testid='team-skill-requests-empty'>
          <Lightning theme='outline' size='20' className={styles.emptyIcon} aria-hidden='true' />
          <span className={styles.emptyTitle}>
            {tab === 'pending' ? t('team.skillRequests.empty') : t('team.skillRequests.emptyProcessed')}
          </span>
          {tab === 'pending' && <span>{footHint}</span>}
        </div>
      );
    }
    return (
      <div className={styles.list} data-testid={`team-skill-requests-list-${tab}`}>
        {list.map((request) => (
          <SkillRequestItem
            key={request.id}
            request={request}
            identity={identity}
            catalog={catalog}
            processed={tab === 'processed'}
            canApprove={effectiveCanApprove}
            busy={panelBusy && (busy?.id === request.id || requests.busy)}
            busyAction={busy?.id === request.id ? busy.action : null}
            error={itemError?.id === request.id ? itemError.error : null}
            onApprove={() => approve(request.id)}
            onReject={(reason) => reject(request.id, reason)}
            onRetry={retry}
          />
        ))}
      </div>
    );
  };

  const totalPendingLabel = formatPendingCount(requests.pendingCount);

  return createPortal(
    <div
      ref={panelRef}
      id={panelId}
      role='dialog'
      aria-modal='false'
      aria-labelledby={`${panelId}-title`}
      data-testid='team-skill-requests-panel'
      tabIndex={-1}
      className={styles.panel}
      style={{ left: position.left, top: position.top }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onClose(true);
        }
      }}
    >
      <div className={styles.panelHeader}>
        <span className={styles.panelTitle} id={`${panelId}-title`}>
          {title}
        </span>
        {requests.pendingCount > 0 && (
          <span className={`${styles.countBadge} ${styles.countBadgeWarn}`} aria-hidden='true'>
            {totalPendingLabel}
          </span>
        )}
        <button
          type='button'
          className={styles.panelClose}
          data-testid='team-skill-requests-close'
          aria-label={t('common.close', { defaultValue: 'Close' })}
          onClick={() => onClose(true)}
        >
          <CloseSmall theme='outline' size='15' fill='currentColor' aria-hidden='true' />
        </button>
      </div>

      <div className={styles.tabsRow}>
        <Radio.Group
          type='button'
          size='small'
          value={tab}
          onChange={(value: 'pending' | 'processed') => setTab(value)}
          aria-label={t('team.skillRequests.title')}
        >
          <Radio value='pending' data-testid='team-skill-requests-tab-pending'>
            {pendingTabLabel}
          </Radio>
          <Radio value='processed' data-testid='team-skill-requests-tab-processed'>
            {processedTabLabel}
          </Radio>
        </Radio.Group>
      </div>

      {(!effectiveCanApprove || forbidden) && (
        <div className={styles.infoBar} role='status' data-testid='team-skill-requests-no-permission'>
          <Caution theme='outline' size='13' aria-hidden='true' />
          <span>{t('team.skillRequests.noPermission')}</span>
        </div>
      )}

      {renderBody()}

      <p className={styles.panelFootNote}>{footHint}</p>
    </div>,
    document.body
  );
};

export default SkillRequestsPanel;
