/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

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
  Checklist,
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
import React, { useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import TurnActivityRowDetail, { type TurnActivityMessageLike } from './TurnActivityRowDetail';
import { TurnActivityScrollAnchorContext } from './TurnActivityScrollAnchorContext';
import styles from './TurnActivity.module.css';

type TurnActivityRowProps = {
  block: TurnActivityBlock;
  messages?: ReadonlyArray<TurnActivityMessageLike>;
  conversationId?: string;
  depth?: number;
  virtualized?: boolean;
  /** Controlled expansion for windowed lists so state survives unmount. */
  expanded?: boolean;
  onExpandedChange?: (blockId: string, open: boolean) => void;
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

const TOOL_LABEL_ICON_MAP: Record<string, IconComponent> = {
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

const blockHasDetail = (block: TurnActivityBlock): boolean => {
  if (block.detail_ref && (block.detail_ref.message_id || block.detail_ref.call_id)) return true;
  if (block.description || block.progress) return true;
  if (block.children && block.children.length > 0) return true;
  return block.kind === 'thinking' || block.kind === 'text_note' || block.kind === 'error' || block.kind === 'status';
};

const TurnActivityRow: React.FC<TurnActivityRowProps> = ({
  block,
  messages,
  conversationId,
  depth = 0,
  virtualized = false,
  expanded: controlledExpanded,
  onExpandedChange,
}) => {
  const { t } = useTranslation();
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
  const hasDetail = useMemo(() => blockHasDetail(block), [block]);
  const detailId = `turn-activity-detail-${block.id.replace(/[^\w-]/g, '-')}`;
  const status = block.status ? (STATUS_MAP[block.status] ?? block.status) : undefined;
  const children = block.children ?? [];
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
  const durationText =
    typeof block.started_at_ms === 'number' &&
    typeof block.ended_at_ms === 'number' &&
    Number.isFinite(block.started_at_ms) &&
    Number.isFinite(block.ended_at_ms) &&
    block.ended_at_ms >= block.started_at_ms
      ? formatElapsedDuration(block.ended_at_ms - block.started_at_ms, t)
      : undefined;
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
  const rowAriaLabel = accessibleStatus
    ? `${title.text} · ${accessibleStatus} · ${detailAction}`
    : `${title.text} · ${detailAction}`;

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

  return (
    <div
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
    >
      <div className={`${styles.rowHeader} ${hasDetail ? styles.rowHeaderInteractive : ''}`} {...interactiveProps}>
        <span
          className={styles.rowIcon}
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
        <span className={styles.rowTitleCell}>
          <span
            className={styles.rowTitle}
            data-testid='turn-activity-row-title'
            data-verbatim={title.verbatim ? 'true' : 'false'}
          >
            {title.text}
          </span>
          {rowDescription && (
            <span className={styles.rowDescription} data-testid='turn-activity-row-description'>
              {rowDescription}
            </span>
          )}
        </span>
        <span className={styles.rowMetaCell}>
          {waitingApproval ? (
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
              {durationText}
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
      {expanded && hasDetail && (
        <TurnActivityRowDetail id={detailId} block={block} messages={messages} conversationId={conversationId} />
      )}
      {expanded && children.length > 0 && (
        <div className={styles.children} data-testid='turn-activity-children'>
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
    </div>
  );
};

export default React.memo(TurnActivityRow);
