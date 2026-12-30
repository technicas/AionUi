/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SubagentRawStatus } from '@/common/chat/subagent';
import {
  formatSubagentStepName,
  isSubagentStepBlock,
  isSubagentV2,
  resolveSubagentStatus,
  subagentIdOf,
  subagentMetaParts,
  subagentStatusKey,
  subagentTypeLabel,
} from '@/common/chat/subagent';
import type { TurnActivityBlock } from '@/common/chat/turnActivity';
import { formatElapsedDuration } from '@/common/chat/turnActivity';
import { formatToolLabel } from '@/common/chat/toolStepText';
import type { TFunction } from 'i18next';
import {
  AlarmClock,
  ApplicationOne,
  Book,
  Brain,
  Caution,
  CheckOne,
  Checklist,
  Close,
  Comment,
  Connection,
  Edit,
  FileText,
  Folder,
  Info,
  Link,
  List,
  Lock,
  Pause,
  Right,
  Robot,
  Search,
  Terminal,
  Time,
  Tool,
} from '@icon-park/react';
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import SubagentExcerpt from './SubagentExcerpt';
import SubagentStatusPill from './SubagentStatusPill';
import SubagentTypeChip from '../Subagent/SubagentTypeChip';
import SubagentStepsView from './SubagentStepsView';
import TurnActivityRowDetail, { type TurnActivityMessageLike } from './TurnActivityRowDetail';
import { TurnActivityScrollAnchorContext } from './TurnActivityScrollAnchorContext';
import {
  clearSubagentUnseen,
  notifySubagentTerminal,
  setSubagentRowVisible,
  useSubagentUnseen,
} from './subagentUnseenStore';
import styles from './TurnActivity.module.css';

type TurnActivityRowProps = {
  block: TurnActivityBlock;
  messages?: ReadonlyArray<TurnActivityMessageLike>;
  conversationId?: string;
  depth?: number;
  virtualized?: boolean;
  /** Controlled expansion so the parent owns which rows stay open across re-renders. */
  expanded?: boolean;
  onExpandedChange?: (blockId: string, open: boolean) => void;
  /** Step child rows render the compact non-interactive step appearance. */
  asSubagentStep?: boolean;
};

const STATUS_MAP: Record<string, string> = {
  running: 'running',
  pending: 'pending',
  blocked: 'pending',
  done: 'done',
  completed: 'done',
  success: 'done',
  failed: 'failed',
  error: 'failed',
  denied: 'denied',
  stopped: 'stopped',
  canceled: 'stopped',
  cancelled: 'stopped',
};

const STATUS_LABEL_KEY: Record<string, string> = {
  running: 'running',
  done: 'done',
  failed: 'failed',
  denied: 'denied',
  stopped: 'stopped',
  pending: 'blocked',
  blocked: 'blocked',
};

const STATUS_TONE: Record<string, string> = {
  running: 'info',
  failed: 'danger',
  denied: 'danger',
  pending: 'warning',
  blocked: 'warning',
  stopped: 'neutral',
  done: 'neutral',
};

type IconComponent = React.ElementType;
const KIND_ICON_MAP: Record<string, IconComponent> = {
  thinking: Brain,
  text_note: Comment,
  tool_call: Tool,
  tool_group: Checklist,
  task_plan: Checklist,
  subagent: Robot,
  background_task: Time,
  permission: Lock,
  status: Info,
  error: Caution,
};

export const TOOL_LABEL_ICON_MAP: Record<string, IconComponent> = {
  run: Terminal,
  monitor: AlarmClock,
  read: FileText,
  edit: Edit,
  write: Edit,
  search: Search,
  glob: Search,
  list_files: Folder,
  fetch: Link,
  skill: Book,
  message: Comment,
  task_create: Checklist,
  task_update: Checklist,
  stop_task: Pause,
  agent: Robot,
  raw: Tool,
  generic: Tool,
};

const resolveBlockIcon = (block: TurnActivityBlock): IconComponent | undefined => {
  if (isSubagentV2(block)) return Robot;
  if (block.kind === 'tool_call' && block.label?.kind) {
    const mapped = TOOL_LABEL_ICON_MAP[block.label.kind];
    if (mapped) return mapped;
  }
  if (block.kind === 'tool_group') {
    // REQ-044: a rosterless background task settled in a later turn arrives as
    // a workflow group carrying BackgroundTask progress; label it as the task,
    // not as a multi-agent workflow.
    if (block.progress?.kind === 'background_task') return Time;
    if (block.group_kind === 'workflow') return Connection;
    if (block.group_kind === 'parallel_tasks') return List;
  }
  return KIND_ICON_MAP[block.kind] ?? ApplicationOne;
};

const resolveRowTone = (block: TurnActivityBlock, status: string | undefined): string => {
  if (block.kind === 'error') return 'danger';
  if (block.kind === 'status') return 'info';
  if (block.kind === 'permission') {
    return status === 'pending' || status === 'blocked' ? 'warning' : 'neutral';
  }
  return status ? (STATUS_TONE[status] ?? 'neutral') : 'neutral';
};

/** Resolve the row title: tool label via formatToolLabel, model text verbatim, fixed words from locale. */
export const blockTitle = (block: TurnActivityBlock, t: TFunction): { text: string; verbatim: boolean } => {
  const titleText = block.title_text;
  const label = block.label ? formatToolLabel(block.label, t) : undefined;

  switch (block.kind) {
    case 'thinking':
      if (titleText) return { text: titleText, verbatim: true };
      return { text: t('conversation.turnActivity.thinking', { defaultValue: 'Thinking' }), verbatim: false };
    case 'text_note':
      if (titleText) return { text: titleText, verbatim: true };
      if (block.description) return { text: block.description, verbatim: true };
      return { text: t('conversation.turnActivity.textNote', { defaultValue: 'Note' }), verbatim: false };
    case 'tool_call':
      if (label) return { text: label.name, verbatim: false };
      if (titleText) return { text: titleText, verbatim: true };
      if (block.raw_name) return { text: block.raw_name, verbatim: true };
      return { text: t('conversation.turnActivity.toolCall', { defaultValue: 'Tool call' }), verbatim: false };
    case 'tool_group':
      // REQ-044: BackgroundTask progress on a group block (cross-turn settle)
      // renders as a background task row; roster workflow groups stay "Workflow".
      if (block.progress?.kind === 'background_task') {
        return {
          text: titleText ?? t('conversation.turnActivity.backgroundTask', { defaultValue: 'Background task' }),
          verbatim: Boolean(titleText),
        };
      }
      if (block.group_kind === 'workflow') {
        return {
          text: titleText ?? t('conversation.turnActivity.workflow', { defaultValue: 'Workflow' }),
          verbatim: Boolean(titleText),
        };
      }
      if (block.group_kind === 'parallel_tasks') {
        return {
          text: titleText ?? t('conversation.turnActivity.parallelTasks', { defaultValue: 'Parallel tasks' }),
          verbatim: Boolean(titleText),
        };
      }
      if (titleText) return { text: titleText, verbatim: true };
      if (label) return { text: label.name, verbatim: false };
      return { text: t('conversation.turnActivity.toolGroup', { defaultValue: 'Tool group' }), verbatim: false };
    case 'task_plan':
      return {
        text: titleText ?? t('conversation.turnActivity.plan', { defaultValue: 'Plan' }),
        verbatim: Boolean(titleText),
      };
    case 'subagent':
      if (titleText) return { text: titleText, verbatim: true };
      if (block.raw_name) return { text: block.raw_name, verbatim: true };
      return { text: t('conversation.turnActivity.subagent', { defaultValue: 'Subagent' }), verbatim: false };
    case 'background_task':
      if (titleText) return { text: titleText, verbatim: true };
      if (block.description) return { text: block.description, verbatim: true };
      return {
        text: t('conversation.turnActivity.backgroundTask', { defaultValue: 'Background task' }),
        verbatim: false,
      };
    case 'permission':
      if (titleText) return { text: titleText, verbatim: true };
      return { text: t('conversation.turnActivity.permission', { defaultValue: 'Permission' }), verbatim: false };
    case 'status':
      if (titleText) return { text: titleText, verbatim: true };
      return { text: t('conversation.turnActivity.status', { defaultValue: 'Status' }), verbatim: false };
    case 'error':
      if (titleText) return { text: titleText, verbatim: true };
      if (block.description) return { text: block.description, verbatim: true };
      return { text: t('conversation.turnActivity.error', { defaultValue: 'Error' }), verbatim: false };
    default:
      if (titleText) return { text: titleText, verbatim: true };
      if (label) return { text: label.name, verbatim: false };
      if (block.raw_name) return { text: block.raw_name, verbatim: true };
      if (block.description) return { text: block.description, verbatim: true };
      return { text: t('conversation.turnActivity.unknownBlock', { defaultValue: 'Activity' }), verbatim: false };
  }
};

const RUNNING_ELAPSED_MIN_MS = 5000;
const SETTLE_HIGHLIGHT_MS = 1600;

const useRunningClock = (active: boolean): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
};

// Own detail: excludes children, which are rendered as their own rows below.
const blockHasOwnDetail = (block: TurnActivityBlock): boolean => {
  if (block.detail_ref && (block.detail_ref.message_id || block.detail_ref.call_id)) return true;
  if (block.description || block.progress) return true;
  return block.kind === 'thinking' || block.kind === 'text_note' || block.kind === 'error' || block.kind === 'status';
};

// Expandability: a group with only children is still expandable (toggle/arrow/aria).
const blockHasDetail = (block: TurnActivityBlock): boolean =>
  blockHasOwnDetail(block) || Boolean(block.children && block.children.length > 0);

const TurnActivityRow: React.FC<TurnActivityRowProps> = ({
  block,
  messages,
  conversationId,
  depth = 0,
  virtualized = false,
  expanded: controlledExpanded,
  onExpandedChange,
  asSubagentStep = false,
}) => {
  const { t, i18n } = useTranslation();
  const captureScrollAnchor = useContext(TurnActivityScrollAnchorContext);
  const [internalExpanded, setInternalExpanded] = useState(false);
  const expanded = controlledExpanded ?? internalExpanded;
  const setExpanded = (next: boolean) => {
    if (controlledExpanded !== undefined) {
      onExpandedChange?.(block.id, next);
    } else {
      setInternalExpanded(next);
    }
  };
  const title = useMemo(() => blockTitle(block, t), [block, t]);
  const stepMode = asSubagentStep || isSubagentStepBlock(block);
  const isV2 = useMemo(() => isSubagentV2(block), [block]);
  const children = block.children ?? [];
  const subagentMeta = block.subagent;
  const v2TypeLabel = isV2 ? subagentTypeLabel(subagentMeta?.agent_type, t) : undefined;
  const rawStatus: SubagentRawStatus | undefined = isV2 ? resolveSubagentStatus(subagentMeta, block.status) : undefined;
  const subagentId = isV2 ? subagentIdOf(block.id) : '';
  const v2Name = isV2
    ? (block.title_text ?? block.raw_name ?? t('conversation.turnActivity.subagent', { defaultValue: 'Subagent' }))
    : title.text;
  const v2Description = isV2 && block.description && block.description !== v2Name ? block.description : undefined;
  const locale = i18n?.language;
  const v2MetaParts = useMemo(
    () => (isV2 ? subagentMetaParts(subagentMeta, t, v2Description, locale) : {}),
    [isV2, subagentMeta, t, v2Description, locale]
  );
  const hasV2Excerpt =
    isV2 &&
    rawStatus !== undefined &&
    rawStatus !== 'running' &&
    Boolean(subagentMeta?.error_excerpt || subagentMeta?.result_excerpt);
  const hasOwnDetail = useMemo(
    () => (stepMode ? false : isV2 ? children.length > 0 || hasV2Excerpt : blockHasOwnDetail(block)),
    [stepMode, isV2, children.length, hasV2Excerpt, block]
  );
  const hasDetail = useMemo(
    () => (stepMode ? false : isV2 ? hasOwnDetail : blockHasDetail(block)),
    [stepMode, isV2, hasOwnDetail, block]
  );
  const detailId = `turn-activity-detail-${block.id.replace(/[^\w-]/g, '-')}`;
  const status = block.status ? (STATUS_MAP[block.status] ?? block.status) : undefined;
  const waitingApproval =
    block.kind === 'permission' &&
    (block.status === undefined ||
      block.status === 'blocked' ||
      block.status === 'pending' ||
      block.status === 'running');
  const Icon = resolveBlockIcon(block);
  const tone = resolveRowTone(block, status);
  const statusLabelKey = status ? STATUS_LABEL_KEY[status] : undefined;
  const statusLabel = statusLabelKey
    ? t(`conversation.turnActivity.${statusLabelKey}`, { defaultValue: status ?? '' })
    : status;
  const oldDurationText =
    typeof block.started_at_ms === 'number' &&
    typeof block.ended_at_ms === 'number' &&
    Number.isFinite(block.started_at_ms) &&
    Number.isFinite(block.ended_at_ms) &&
    block.ended_at_ms >= block.started_at_ms
      ? formatElapsedDuration(block.ended_at_ms - block.started_at_ms, t)
      : undefined;
  const runningClock = useRunningClock(isV2 && rawStatus === 'running' && subagentMeta?.elapsed_ms === undefined);
  const v2ElapsedMs = useMemo(() => {
    if (!isV2) return undefined;
    const metaElapsed = subagentMeta?.elapsed_ms;
    if (typeof metaElapsed === 'number' && Number.isFinite(metaElapsed)) return metaElapsed;
    const started = block.started_at_ms;
    if (typeof started !== 'number' || !Number.isFinite(started)) return undefined;
    if (rawStatus === 'running') return Math.max(0, runningClock - started);
    const ended = block.ended_at_ms;
    if (typeof ended === 'number' && Number.isFinite(ended) && ended >= started) return ended - started;
    return undefined;
  }, [isV2, subagentMeta, block.started_at_ms, block.ended_at_ms, rawStatus, runningClock]);
  const showV2Elapsed =
    rawStatus === 'running'
      ? v2ElapsedMs !== undefined && v2ElapsedMs >= RUNNING_ELAPSED_MIN_MS
      : v2ElapsedMs !== undefined;
  const durationText = isV2
    ? showV2Elapsed && v2ElapsedMs !== undefined
      ? formatElapsedDuration(v2ElapsedMs, t)
      : undefined
    : oldDurationText;
  const progressDescription = block.progress?.description;
  const descriptionText =
    block.description && block.description !== title.text
      ? block.description
      : progressDescription && progressDescription !== title.text
        ? progressDescription
        : undefined;
  const groupDescription =
    !descriptionText && block.kind === 'tool_group' && !block.group_kind && children.length > 0
      ? t('conversation.turnActivity.toolGroupDesc', {
          count: children.length,
          defaultValue: `${children.length} tool calls`,
        })
      : undefined;
  const rowDescription = descriptionText ?? groupDescription;
  const detailAction = expanded
    ? t('conversation.turnActivity.hideDetails', { defaultValue: 'Hide details' })
    : t('conversation.turnActivity.showDetails', { defaultValue: 'Show details' });
  const accessibleStatus = waitingApproval
    ? t('conversation.turnActivity.waitingApproval', { defaultValue: 'Waiting for approval' })
    : statusLabel;
  const v2StatusLabel = rawStatus
    ? t(`conversation.turnActivity.${subagentStatusKey(rawStatus)}`, { defaultValue: rawStatus })
    : '';
  let rowAriaLabel: string;
  if (isV2 && rawStatus) {
    const parts = [
      v2Name,
      ...(v2TypeLabel ? [v2TypeLabel.text] : []),
      t('conversation.turnActivity.subagent', { defaultValue: 'Subagent' }),
      v2StatusLabel,
    ];
    if (v2MetaParts.turns) parts.push(v2MetaParts.turns);
    if (v2MetaParts.tokensFull) parts.push(v2MetaParts.tokensFull);
    if (hasDetail) parts.push(detailAction);
    rowAriaLabel = parts.join(' · ');
  } else {
    rowAriaLabel = accessibleStatus
      ? `${title.text} · ${accessibleStatus} · ${detailAction}`
      : `${title.text} · ${detailAction}`;
  }

  const unseenTone = useSubagentUnseen(isV2 ? subagentId : '');
  const [justFinished, setJustFinished] = useState(false);
  const prevStatusRef = useRef<SubagentRawStatus | undefined>(rawStatus);
  const nameRef = useRef(v2Name);
  nameRef.current = v2Name;
  const tRef = useRef(t);
  tRef.current = t;
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isV2 || !rawStatus) return;
    const previous = prevStatusRef.current;
    prevStatusRef.current = rawStatus;
    if (previous === undefined || previous === rawStatus) return;
    if (rawStatus === 'running') return;
    notifySubagentTerminal(subagentId, nameRef.current, rawStatus, tRef.current);
    if (rawStatus === 'completed' || rawStatus === 'failed') {
      setJustFinished(true);
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      settleTimerRef.current = setTimeout(() => {
        settleTimerRef.current = null;
        setJustFinished(false);
      }, SETTLE_HIGHLIGHT_MS);
    }
  }, [isV2, rawStatus, subagentId]);

  useEffect(
    () => () => {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    },
    []
  );

  useEffect(() => {
    if (!isV2 || !subagentId) return;
    const element = rowRef.current;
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
  }, [isV2, subagentId]);

  useEffect(() => {
    if (isV2 && expanded && subagentId) clearSubagentUnseen(subagentId);
  }, [isV2, expanded, subagentId]);

  const normalizedStepStatus = STATUS_MAP[block.status ?? ''] ?? 'pending';
  const stepState: 'running' | 'done' | 'failed' | 'other' =
    normalizedStepStatus === 'running'
      ? 'running'
      : normalizedStepStatus === 'done'
        ? 'done'
        : normalizedStepStatus === 'failed'
          ? 'failed'
          : 'other';
  const stepName = formatSubagentStepName(block.label, block.raw_name, t);
  const stepLabelKey =
    stepState === 'running'
      ? 'running'
      : stepState === 'done'
        ? 'done'
        : stepState === 'failed'
          ? 'failed'
          : (STATUS_LABEL_KEY[normalizedStepStatus] ?? 'blocked');
  const stepStatusDefaults: Record<string, string> = {
    running: 'Running',
    done: 'Done',
    failed: 'Failed',
    stopped: 'Stopped',
    denied: 'Denied',
    blocked: 'Blocked',
  };
  const stepStatusText = t(`conversation.turnActivity.${stepLabelKey}`, {
    defaultValue: stepStatusDefaults[stepLabelKey] ?? stepLabelKey,
  });
  const stepAriaLabel = t('conversation.turnActivity.subagentStepAria', {
    tool: stepName.text,
    status: stepStatusText,
    defaultValue: `${stepName.text} · ${stepStatusText}`,
  });

  if (stepMode) {
    const StepIcon = (block.label?.kind ? TOOL_LABEL_ICON_MAP[block.label.kind] : undefined) ?? Tool;
    return (
      <div
        className={`${styles.row} ${styles.subagentStep} ${virtualized ? styles.virtualizedRow : ''}`}
        role='listitem'
        data-testid='turn-activity-row'
        data-block-id={block.id}
        data-block-kind={block.kind}
        data-block-status={block.status ?? ''}
        data-depth={depth}
        data-subagent-step='true'
        data-step-status={stepState}
        aria-label={stepAriaLabel}
      >
        <div className={styles.rowHeader}>
          <span
            className={styles.rowIcon}
            data-tone={stepState === 'running' ? 'info' : undefined}
            data-status={normalizedStepStatus}
            aria-hidden='true'
            data-testid='turn-activity-row-icon'
          >
            <StepIcon size={13} theme='outline' strokeWidth={4} />
          </span>
          <span className={styles.rowTitleCell}>
            <span
              className={styles.rowTitle}
              data-testid='turn-activity-row-title'
              data-verbatim={stepName.verbatim ? 'true' : 'false'}
              title={stepName.text}
            >
              {stepName.text}
            </span>
          </span>
          <span className={styles.rowMetaCell}>
            {stepState === 'failed' ? (
              <>
                <span className={styles.subagentStepGlyph} data-state='failed' aria-hidden='true'>
                  <Close size={12} theme='outline' strokeWidth={4} />
                </span>
                <span className={styles.subagentStepFailed} data-testid='subagent-step-failed'>
                  {stepStatusText}
                </span>
              </>
            ) : stepState === 'done' ? (
              <>
                <span className={styles.subagentStepGlyph} data-state='done' aria-hidden='true'>
                  <CheckOne size={12} theme='outline' strokeWidth={4} />
                </span>
                <span className={styles.srOnly} data-testid='subagent-step-status'>
                  {stepStatusText}
                </span>
              </>
            ) : stepState === 'running' ? (
              <>
                <span className={styles.subagentStepPulse} aria-hidden='true' data-testid='subagent-step-pulse' />
                <span className={styles.srOnly} data-testid='subagent-step-status'>
                  {stepStatusText}
                </span>
              </>
            ) : (
              <>
                <span className={styles.subagentStepDot} aria-hidden='true' />
                <span className={styles.srOnly} data-testid='subagent-step-status'>
                  {stepStatusText}
                </span>
              </>
            )}
            {oldDurationText && (
              <span className={styles.rowMeta} data-testid='turn-activity-row-duration'>
                <bdi dir='ltr'>{oldDurationText}</bdi>
              </span>
            )}
          </span>
        </div>
      </div>
    );
  }

  const metaNodes: React.ReactNode[] = [];
  if (isV2) {
    if (v2MetaParts.turns) {
      metaNodes.push(
        <bdi dir='ltr' key='turns' data-testid='subagent-meta-turns'>
          {v2MetaParts.turns}
        </bdi>
      );
    }
    if (v2MetaParts.tokens) {
      metaNodes.push(
        <bdi dir='ltr' key='tokens' title={v2MetaParts.tokensFull} data-testid='subagent-meta-tokens'>
          {v2MetaParts.tokens}
        </bdi>
      );
    }
    if (v2Description) {
      metaNodes.push(
        <span
          key='description'
          className={styles.rowSubagentDesc}
          title={v2Description}
          data-testid='turn-activity-row-description'
        >
          {v2Description}
        </span>
      );
    }
  }
  const hasMetaRow = isV2 && (metaNodes.length > 0 || Boolean(unseenTone));
  const unseenLabel = t('conversation.turnActivity.subagentUnseenAria', {
    defaultValue: 'Finished, not yet viewed',
  });
  const unseenText =
    unseenTone === 'failed'
      ? t('conversation.turnActivity.subagentUnseenFailed', { defaultValue: 'New error' })
      : t('conversation.turnActivity.subagentUnseenDone', { defaultValue: 'New result' });

  const toggleExpanded = () => setExpanded(!expanded);
  const handleRowClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!hasDetail) return;
    if (typeof window !== 'undefined' && typeof window.getSelection === 'function') {
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && selection.toString().trim().length > 0) {
        return;
      }
    }
    captureScrollAnchor?.(event.currentTarget);
    toggleExpanded();
  };
  const handleRowKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      captureScrollAnchor?.(event.currentTarget);
      toggleExpanded();
    }
  };
  const interactiveProps = hasDetail
    ? {
        role: 'button' as const,
        tabIndex: 0,
        'aria-expanded': expanded,
        'aria-controls': detailId,
        'aria-label': rowAriaLabel,
        'data-testid': 'turn-activity-row-toggle',
        onClick: handleRowClick,
        onKeyDown: handleRowKeyDown,
      }
    : {};

  const rowTitleNode = (
    <span
      className={styles.rowTitle}
      data-testid='turn-activity-row-title'
      data-verbatim={isV2 ? (block.title_text || block.raw_name ? 'true' : 'false') : title.verbatim ? 'true' : 'false'}
      title={isV2 ? v2Name : undefined}
    >
      {isV2 ? v2Name : title.text}
    </span>
  );

  return (
    <div
      ref={rowRef}
      className={`${styles.row} ${virtualized ? styles.virtualizedRow : ''}`}
      role='listitem'
      data-testid='turn-activity-row'
      data-block-id={block.id}
      data-block-kind={block.kind}
      data-block-status={block.status ?? ''}
      data-depth={depth}
      data-virtualized={virtualized ? 'true' : 'false'}
      data-expanded={expanded ? 'true' : 'false'}
      data-waiting={waitingApproval ? 'true' : undefined}
      data-subagent-status={isV2 ? rawStatus : undefined}
      data-subagent-id={isV2 ? subagentId : undefined}
      data-unseen={isV2 && unseenTone ? unseenTone : undefined}
      data-just-finished={isV2 && justFinished ? 'true' : undefined}
    >
      <div
        className={`${styles.rowHeader} ${isV2 ? styles.rowHeaderSubagent : ''} ${
          hasDetail ? styles.rowHeaderInteractive : ''
        }`}
        {...interactiveProps}
      >
        <span
          className={styles.rowIcon}
          data-kind={isV2 ? 'subagent' : undefined}
          data-status={status}
          data-tone={tone}
          data-pulse={status === 'running' ? 'true' : undefined}
          aria-hidden='true'
          data-testid='turn-activity-row-icon'
        >
          {Icon ? (
            <Icon size={depth === 0 ? 14 : 13} theme='outline' strokeWidth={4} />
          ) : (
            <span className={styles.iconFallbackDot} />
          )}
        </span>
        <span className={`${styles.rowTitleCell} ${isV2 ? styles.rowTitleCellStack : ''}`}>
          {isV2 && v2TypeLabel ? (
            <span className={styles.rowTitleLine} data-testid='turn-activity-row-title-line'>
              {rowTitleNode}
              <SubagentTypeChip agentType={subagentMeta?.agent_type} testId='turn-activity-row-type-chip' />
            </span>
          ) : (
            rowTitleNode
          )}
          {!isV2 && rowDescription && (
            <span className={styles.rowDescription} data-testid='turn-activity-row-description'>
              {rowDescription}
            </span>
          )}
          {hasMetaRow && (
            <span className={styles.rowSubagentMeta} data-testid='subagent-meta-row'>
              {metaNodes.map((node, index) => (
                <React.Fragment key={`meta-seg-${index}`}>
                  {index > 0 && (
                    <span className={styles.rowSubagentSep} aria-hidden='true'>
                      ·
                    </span>
                  )}
                  {node}
                </React.Fragment>
              ))}
              {unseenTone && (
                <span
                  className={styles.unseenBadge}
                  data-tone={unseenTone}
                  data-subagent-id={subagentId}
                  data-testid='subagent-unseen-badge'
                  title={unseenLabel}
                  aria-label={unseenLabel}
                >
                  {unseenText}
                </span>
              )}
            </span>
          )}
        </span>
        <span className={styles.rowMetaCell}>
          {isV2 && rawStatus ? (
            <SubagentStatusPill status={rawStatus} />
          ) : waitingApproval ? (
            <span className={styles.rowStatusBadge} data-tone='warning' data-testid='turn-activity-row-waiting'>
              {t('conversation.turnActivity.waitingApproval', { defaultValue: 'Waiting for approval' })}
            </span>
          ) : (
            statusLabel &&
            (status === 'done' ? (
              <span className={styles.srOnly} data-status={status} data-testid='turn-activity-row-status'>
                {statusLabel}
              </span>
            ) : (
              <span
                className={styles.rowStatusBadge}
                data-status={status}
                data-tone={status ? (STATUS_TONE[status] ?? 'neutral') : 'neutral'}
                data-testid='turn-activity-row-status'
              >
                {statusLabel}
              </span>
            ))
          )}
          {durationText && (
            <span className={styles.rowMeta} data-testid='turn-activity-row-duration'>
              {isV2 ? <bdi dir='ltr'>{durationText}</bdi> : durationText}
            </span>
          )}
        </span>
        {hasDetail && (
          <span
            className={`${styles.rowChevron} ${expanded ? styles.rowChevronExpanded : ''}`}
            aria-hidden='true'
            data-testid='turn-activity-row-arrow'
          >
            <Right size={16} theme='outline' strokeWidth={4} />
          </span>
        )}
      </div>
      {isV2 ? (
        expanded &&
        hasDetail && (
          <div id={detailId} data-testid='subagent-detail-body'>
            {children.length > 0 && (
              <SubagentStepsView
                steps={children}
                stepsTotal={subagentMeta?.steps_total}
                name={v2Name}
                renderStep={(child) => (
                  <TurnActivityRow
                    block={child}
                    messages={messages}
                    conversationId={conversationId}
                    depth={depth + 1}
                    asSubagentStep
                  />
                )}
              />
            )}
            {hasV2Excerpt && subagentMeta?.error_excerpt && (
              <SubagentExcerpt kind='error' text={subagentMeta.error_excerpt} name={v2Name} />
            )}
            {hasV2Excerpt && subagentMeta?.result_excerpt && (
              <SubagentExcerpt kind='result' text={subagentMeta.result_excerpt} name={v2Name} />
            )}
          </div>
        )
      ) : (
        <>
          {expanded && hasOwnDetail && (
            <TurnActivityRowDetail id={detailId} block={block} messages={messages} conversationId={conversationId} />
          )}
          {expanded && children.length > 0 && (
            <div
              id={hasOwnDetail ? undefined : detailId}
              className={styles.children}
              data-testid='turn-activity-children'
            >
              {children.map((child) => (
                <TurnActivityRow
                  key={child.id}
                  block={child}
                  messages={messages}
                  conversationId={conversationId}
                  depth={depth + 1}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default React.memo(TurnActivityRow);
