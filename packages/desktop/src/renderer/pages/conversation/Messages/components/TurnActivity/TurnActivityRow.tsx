/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TurnActivityBlock } from '@/common/chat/turnActivity';
import { formatToolLabel } from '@/common/chat/toolStepText';
import type { TFunction } from 'i18next';
import { Button } from '@arco-design/web-react';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import TurnActivityRowDetail, { type TurnActivityMessageLike } from './TurnActivityRowDetail';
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
  const isRunning = status === 'running';
  const children = block.children ?? [];
  const waitingApproval =
    block.kind === 'permission' &&
    (block.status === undefined ||
      block.status === 'blocked' ||
      block.status === 'pending' ||
      block.status === 'running');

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
    >
      <div className={styles.rowHeader}>
        <span
          className={styles.statusDot}
          data-status={status}
          data-pulse={isRunning ? 'true' : undefined}
          aria-hidden='true'
        />
        <span
          className={`${styles.rowTitle} ${expanded ? styles.rowTitleExpanded : ''}`}
          data-testid='turn-activity-row-title'
          data-verbatim={title.verbatim ? 'true' : 'false'}
        >
          {title.text}
        </span>
        {waitingApproval && (
          <span className={styles.blockedHint} data-testid='turn-activity-row-waiting'>
            {t('conversation.turnActivity.waitingApproval', { defaultValue: 'Waiting for approval' })}
          </span>
        )}
        {hasDetail && (
          <Button
            size='mini'
            type='text'
            className={styles.detailToggle}
            aria-expanded={expanded}
            aria-controls={detailId}
            aria-label={
              expanded
                ? t('conversation.turnActivity.hideDetails', { defaultValue: 'Hide details' })
                : t('conversation.turnActivity.showDetails', { defaultValue: 'Show details' })
            }
            onClick={() => setExpanded(!expanded)}
            data-testid='turn-activity-row-toggle'
          >
            <span aria-hidden='true'>{expanded ? '▾' : '▸'}</span>
          </Button>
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
