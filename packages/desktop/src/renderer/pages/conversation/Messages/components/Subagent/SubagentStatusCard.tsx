/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { NormalizedToolCall } from '@/common/chat/normalizeToolCall';
import type { SubagentRawStatus } from '@/common/chat/subagent';
import {
  backgroundSubagentProgress,
  resolveSubagentStatus,
  subagentIdOf,
  subagentMetaParts,
  subagentStatusKey,
  subagentTypeLabel,
} from '@/common/chat/subagent';
import { formatElapsedDuration } from '@/common/chat/turnActivity';
import { Button } from '@arco-design/web-react';
import { IconDown, IconRight } from '@arco-design/web-react/icon';
import { Robot } from '@icon-park/react';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import SubagentExcerpt from '../TurnActivity/SubagentExcerpt';
import SubagentStatusPill from '../TurnActivity/SubagentStatusPill';
import SubagentStepList from './SubagentStepList';
import SubagentTypeChip from './SubagentTypeChip';
import {
  clearSubagentUnseen,
  notifySubagentTerminal,
  setSubagentRowVisible,
  useSubagentUnseen,
} from '../TurnActivity/subagentUnseenStore';
import taStyles from '../TurnActivity/TurnActivity.module.css';
import styles from './SubagentStatusCard.module.css';

const RUNNING_ELAPSED_MIN_MS = 5000;
const SETTLE_HIGHLIGHT_MS = 1600;

type SubagentStatusCardProps = {
  item: NormalizedToolCall;
};

/** Classic-mode subagent card (full `content.subagent` or legacy progress fallback). */
const SubagentStatusCard: React.FC<SubagentStatusCardProps> = ({ item }) => {
  const { t, i18n } = useTranslation();
  const reactId = useId();
  const detailId = `subagent-card-detail-${reactId.replace(/[^\w-]/g, '')}`;
  const [expanded, setExpanded] = useState(false);
  const [justFinished, setJustFinished] = useState(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const tRef = useRef(t);
  tRef.current = t;

  const subagent = item.subagent;
  const legacyProgress = backgroundSubagentProgress(item.progress ?? item.groupEntryProgress);
  const isFull = Boolean(subagent);
  const agentType = subagent?.agent_type ?? legacyProgress?.agent_type ?? undefined;
  const typeLabel = subagentTypeLabel(agentType, t);
  const status: SubagentRawStatus = resolveSubagentStatus(subagent, item.status);
  const subagentId = isFull ? subagentIdOf({ subagent_id: subagent?.subagent_id, id: item.key }) : '';
  const name = isFull
    ? (subagent?.name ??
      subagent?.description ??
      item.description ??
      legacyProgress?.description ??
      t('conversation.turnActivity.subagent', { defaultValue: 'Subagent' }))
    : (legacyProgress?.description ??
      item.description ??
      t('conversation.toolSteps.workflow.subagent', {
        taskId: legacyProgress?.task_id ?? item.key,
        defaultValue: `subagent ${legacyProgress?.task_id ?? item.key}`,
      }));
  const description =
    isFull && subagent?.description && subagent.description !== name ? subagent.description : undefined;
  const locale = i18n?.language;
  const metaParts = useMemo(
    () => (isFull ? subagentMetaParts(subagent, t, description, locale) : {}),
    [isFull, subagent, t, description, locale]
  );
  const elapsedMs = isFull ? (subagent?.elapsed_ms ?? legacyProgress?.elapsed_ms) : legacyProgress?.elapsed_ms;
  const showElapsed =
    elapsedMs !== undefined &&
    Number.isFinite(elapsedMs) &&
    (isFull && status === 'running' ? elapsedMs >= RUNNING_ELAPSED_MIN_MS : true);
  const durationText = showElapsed && elapsedMs !== undefined ? formatElapsedDuration(elapsedMs, t) : undefined;

  const steps = subagent?.steps ?? [];
  const hasSteps = isFull && steps.length > 0;
  const hasExcerpt = isFull && status !== 'running' && Boolean(subagent?.error_excerpt || subagent?.result_excerpt);
  const expandable = hasExcerpt || hasSteps;

  const unseenTone = useSubagentUnseen(isFull ? subagentId : '');
  const prevStatusRef = useRef<SubagentRawStatus>(status);
  const nameRef = useRef(name);
  nameRef.current = name;

  useEffect(() => {
    if (!isFull) return;
    const previous = prevStatusRef.current;
    prevStatusRef.current = status;
    if (previous === status) return;
    if (status === 'running') return;
    notifySubagentTerminal(subagentId, nameRef.current, status, tRef.current);
    if (status === 'completed' || status === 'failed') {
      setJustFinished(true);
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      settleTimerRef.current = setTimeout(() => {
        settleTimerRef.current = null;
        setJustFinished(false);
      }, SETTLE_HIGHLIGHT_MS);
    }
  }, [isFull, status, subagentId]);

  useEffect(
    () => () => {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    },
    []
  );

  useEffect(() => {
    if (!isFull || !subagentId) return;
    const element = cardRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSubagentRowVisible(subagentId, false);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setSubagentRowVisible(subagentId, entry.isIntersecting && entry.intersectionRatio >= 0.5);
      },
      { threshold: [0, 0.5, 1] }
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [isFull, subagentId]);

  useEffect(() => {
    if (isFull && expanded && subagentId) clearSubagentUnseen(subagentId);
  }, [isFull, expanded, subagentId]);

  const statusLabel = t(`conversation.turnActivity.${subagentStatusKey(status)}`, { defaultValue: status });
  const detailAction = expanded
    ? t('conversation.turnActivity.hideDetails', { defaultValue: 'Hide details' })
    : t('conversation.turnActivity.showDetails', { defaultValue: 'Show details' });
  const ariaParts = [
    name,
    ...(typeLabel ? [typeLabel.text] : []),
    t('conversation.turnActivity.subagent', { defaultValue: 'Subagent' }),
    statusLabel,
  ];
  if (metaParts.turns) ariaParts.push(metaParts.turns);
  if (metaParts.tokensFull) ariaParts.push(metaParts.tokensFull);
  if (expandable) ariaParts.push(detailAction);
  const ariaLabel = ariaParts.join(' · ');

  const unseenLabel = t('conversation.turnActivity.subagentUnseenAria', {
    defaultValue: 'Finished, not yet viewed',
  });
  const unseenText =
    unseenTone === 'failed'
      ? t('conversation.turnActivity.subagentUnseenFailed', { defaultValue: 'New error' })
      : t('conversation.turnActivity.subagentUnseenDone', { defaultValue: 'New result' });

  const metaNodes: React.ReactNode[] = [];
  if (isFull) {
    if (metaParts.turns) {
      metaNodes.push(
        <bdi dir='ltr' key='turns' data-testid='subagent-meta-turns'>
          {metaParts.turns}
        </bdi>
      );
    }
    if (metaParts.tokens) {
      metaNodes.push(
        <bdi dir='ltr' key='tokens' title={metaParts.tokensFull} data-testid='subagent-meta-tokens'>
          {metaParts.tokens}
        </bdi>
      );
    }
    if (description) {
      metaNodes.push(
        <span key='description' className={styles.description} title={description}>
          {description}
        </span>
      );
    }
  }

  const headerContent = (
    <>
      <span className={styles.icon} data-kind='subagent' aria-hidden='true'>
        <Robot size={14} theme='outline' strokeWidth={4} />
      </span>
      <span className={styles.titleBlock}>
        <span className={styles.titleRow}>
          <span className={styles.name} title={name} data-testid='subagent-card-name'>
            {name}
          </span>
          {typeLabel ? (
            <SubagentTypeChip agentType={agentType} testId='subagent-type-chip' />
          ) : (
            <span className={styles.kindLabel}>
              {t('conversation.turnActivity.subagent', { defaultValue: 'Subagent' })}
            </span>
          )}
        </span>
        {isFull && metaNodes.length > 0 && (
          <span className={styles.meta} data-testid='subagent-card-meta'>
            {metaNodes.map((node, index) => (
              <React.Fragment key={`card-meta-${index}`}>
                {index > 0 && (
                  <span className={styles.metaSep} aria-hidden='true'>
                    ·
                  </span>
                )}
                {node}
              </React.Fragment>
            ))}
          </span>
        )}
      </span>
      <span className={styles.metaRight}>
        {unseenTone && (
          <span
            className={taStyles.unseenBadge}
            data-tone={unseenTone}
            data-subagent-id={subagentId}
            data-testid='subagent-unseen-badge'
            title={unseenLabel}
            aria-label={unseenLabel}
          >
            {unseenText}
          </span>
        )}
        <SubagentStatusPill status={status} />
        {durationText && (
          <span className={styles.elapsed} data-testid='subagent-card-elapsed'>
            <bdi dir='ltr'>{durationText}</bdi>
          </span>
        )}
        {expandable &&
          (expanded ? (
            <IconDown className={styles.arrow} style={{ fontSize: 12 }} aria-hidden='true' />
          ) : (
            <IconRight className={styles.arrow} style={{ fontSize: 12 }} aria-hidden='true' />
          ))}
      </span>
    </>
  );

  return (
    <div
      ref={cardRef}
      className={styles.card}
      data-testid='subagent-status-card'
      data-subagent-minimal={isFull ? 'false' : 'true'}
      data-subagent-status={isFull ? status : undefined}
      data-subagent-id={isFull ? subagentId : undefined}
      data-unseen={isFull && unseenTone ? unseenTone : undefined}
      data-just-finished={isFull && justFinished ? 'true' : undefined}
      data-expanded={expandable ? (expanded ? 'true' : 'false') : undefined}
    >
      {expandable ? (
        <Button
          type='text'
          className={styles.header}
          aria-expanded={expanded}
          aria-controls={detailId}
          aria-label={ariaLabel}
          data-testid='subagent-status-card-toggle'
          onClick={() => setExpanded((value) => !value)}
        >
          {headerContent}
        </Button>
      ) : (
        <div className={styles.header} data-testid='subagent-status-card-header' aria-label={ariaLabel}>
          {headerContent}
        </div>
      )}
      {expanded && expandable && (
        <div id={detailId} className={styles.body} data-testid='subagent-card-body'>
          {hasSteps && <SubagentStepList steps={steps} stepsTotal={subagent?.steps_total} name={name} />}
          {hasExcerpt && subagent?.error_excerpt && (
            <SubagentExcerpt kind='error' text={subagent.error_excerpt} name={name} />
          )}
          {hasExcerpt && subagent?.result_excerpt && (
            <SubagentExcerpt kind='result' text={subagent.result_excerpt} name={name} />
          )}
        </div>
      )}
    </div>
  );
};

export default React.memo(SubagentStatusCard);
