/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * REQ-047 Phase 2 file-change card. Renders the structured `file_changes`
 * summary emitted for ApplyPatch / Write / Edit tool results: a compact row for
 * one file, or a collapsed/expandable ledger for several. Failures and rollbacks
 * are always expanded with a visible alert; failed rows never show green
 * additions. Shares the permission panel card chrome (same family as
 * MessageQuestion / MessagePlanApproval) and reuses the preview launcher.
 */

import type { FileChangeEntryStatus, FileChangeOp, IFileChangeEntry, IFileChangeSummary } from '@/common/chat/chatLib';
import { aggregateFileStats, formatPathForDisplay, splitDisplayPath } from '@/common/chat/fileChanges';
import { Card, Spin } from '@arco-design/web-react';
import { Caution, CheckOne, Close, Down, PreviewOpen } from '@icon-park/react';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './components/MessagePermission/PermissionRequestPanel.module.css';
import own from './FileChangeCard.module.css';
import { useFileChangePreview } from './useFileChangePreview';

export type FileChangeCardProps = {
  summary: IFileChangeSummary;
  /** Tool that produced the changes (informational subtitle/tooltip). */
  tool?: string;
  /** Conversation workspace; file paths inside it render workspace-relative. */
  workspace?: string;
};

const MAX_VISIBLE_FILES = 20;
const DEFAULT_EXPAND_FILE_LIMIT = 4;

const OP_LABEL_KEYS = {
  add: 'messages.fileChangeCard.ops.add',
  update: 'messages.fileChangeCard.ops.update',
  delete: 'messages.fileChangeCard.ops.delete',
  move: 'messages.fileChangeCard.ops.move',
} as const;

const OP_BADGE_CLASS: Record<FileChangeOp, string> = {
  add: own.opAdd,
  update: own.opUpdate,
  delete: own.opDelete,
  move: own.opMove,
};

const STATUS_LABEL_KEYS = {
  pending: 'messages.fileChangeCard.status.pending',
  applied: 'messages.fileChangeCard.status.applied',
  failed: 'messages.fileChangeCard.status.failed',
  skipped: 'messages.fileChangeCard.status.skipped',
  rolled_back: 'messages.fileChangeCard.status.rolledBack',
  rollback_failed: 'messages.fileChangeCard.status.rollbackFailed',
} as const;

const STATUS_BADGE_CLASS: Record<FileChangeEntryStatus, string> = {
  pending: own.statusPending,
  applied: '',
  failed: own.statusFailed,
  skipped: own.statusSkipped,
  rolled_back: own.statusRolledBack,
  rollback_failed: own.statusRollbackFailed,
};

type EffectiveResult = IFileChangeSummary['result'];

/** Reconcile a possibly-inconsistent wire `result` with per-file statuses. */
function resolveEffectiveResult(summary: IFileChangeSummary): EffectiveResult {
  const files = Array.isArray(summary?.files) ? summary.files : [];
  const rollback = summary?.rollback;
  const rollbackFailedFiles = files.filter((file) => file.status === 'rollback_failed').length;
  if (summary.result === 'rollback_failed' || rollbackFailedFiles > 0 || (rollback?.failed ?? 0) > 0) {
    return 'rollback_failed';
  }
  if (summary.result === 'pending') return 'pending';
  if (files.length > 0 && files.every((file) => file.status === 'pending')) return 'pending';
  if (summary?.result !== 'applied') return summary?.result ?? 'applied';
  const appliedCount = files.filter((file) => file.status === 'applied').length;
  if (appliedCount === files.length) return 'applied';
  if (appliedCount > 0) return 'partial';
  if (files.some((file) => file.status === 'rolled_back')) return 'rolled_back';
  return 'failed';
}

type FileChangeRowProps = {
  entry: IFileChangeEntry;
  index: number;
  displayPath: string;
  mutedStats: boolean;
  cardPending: boolean;
  leadingIcon?: React.ReactNode;
  onOpenFile: (entry: IFileChangeEntry, displayPath: string) => void;
  onOpenDiff: (entry: IFileChangeEntry, displayPath: string) => void;
  pathButtonRef?: (node: HTMLButtonElement | null) => void;
};

const FileChangeRow: React.FC<FileChangeRowProps> = ({
  entry,
  index,
  displayPath,
  mutedStats,
  cardPending,
  leadingIcon,
  onOpenFile,
  onOpenDiff,
  pathButtonRef,
}) => {
  const { t } = useTranslation();
  const { fileName, dir } = splitDisplayPath(displayPath);
  const status = entry.status;
  const statusLabel = t(STATUS_LABEL_KEYS[status]);
  const opLabel = t(OP_LABEL_KEYS[entry.op]);
  const rowPending = cardPending || status === 'pending';
  const hasDiff = typeof entry.diff === 'string' && entry.diff.length > 0;
  const canDiff = !rowPending && hasDiff;
  const canFile = !rowPending && !entry.binary && ((entry.op !== 'delete' && entry.op !== 'move') || hasDiff);
  const showError = Boolean(entry.error) && (status === 'failed' || status === 'rollback_failed');
  const showUnavailableNote = !rowPending && !canFile && !canDiff;
  const ariaParams = { op: opLabel, path: displayPath, status: statusLabel };

  return (
    <li className={own.row} data-testid={`file-change-card-row-${index}`} data-op={entry.op} data-status={status}>
      <div className={own.opCell}>
        {leadingIcon}
        <span className={`${own.opBadge} ${OP_BADGE_CLASS[entry.op]}`}>{opLabel}</span>
      </div>
      <div className={own.pathCell}>
        <button
          type='button'
          ref={pathButtonRef}
          className={own.pathButton}
          disabled={!canFile}
          aria-disabled={!canFile}
          aria-label={t('messages.fileChangeCard.openFile', ariaParams)}
          title={entry.path}
          onClick={() => onOpenFile(entry, displayPath)}
          data-testid={`file-change-card-path-${index}`}
        >
          <span className={own.path} dir='ltr'>
            {fileName}
          </span>
          {dir ? (
            <span className={own.pathDir} dir='ltr'>
              {dir}
            </span>
          ) : null}
          {entry.op === 'move' && entry.old_path ? (
            <span className={own.movedFrom} title={t('messages.fileChangeCard.movedFrom', { path: entry.old_path })}>
              <bdi dir='ltr'>{`${entry.old_path} → ${displayPath}`}</bdi>
            </span>
          ) : null}
          {showUnavailableNote ? (
            <span className={own.unavailableNote}>{t('messages.fileChangeCard.previewUnavailable')}</span>
          ) : null}
        </button>
        {status !== 'applied' ? (
          <span className={`${own.statusBadge} ${STATUS_BADGE_CLASS[status]}`} data-testid='file-change-row-status'>
            {statusLabel}
          </span>
        ) : (
          <span className={own.srOnly}>{statusLabel}</span>
        )}
        {showError ? (
          <div className={own.rowError} data-testid={`file-change-card-error-${index}`}>
            {entry.error}
          </div>
        ) : null}
      </div>
      <div className={own.rowActions}>
        <button
          type='button'
          className={own.statsButton}
          disabled={!canDiff}
          aria-disabled={!canDiff}
          aria-label={t('messages.fileChangeCard.viewDiff', ariaParams)}
          onClick={() => onOpenDiff(entry, displayPath)}
          data-testid={`file-change-card-diff-${index}`}
        >
          {entry.binary ? (
            <span className={own.binaryLabel}>{t('messages.fileChangeCard.binary')}</span>
          ) : entry.added === undefined && entry.removed === undefined ? (
            <span className={own.statMuted} aria-hidden='true'>
              —
            </span>
          ) : (
            <>
              {entry.added !== undefined ? (
                <span className={mutedStats ? own.statMuted : own.statAdded} aria-hidden='true'>
                  +{entry.added}
                </span>
              ) : null}
              {entry.removed !== undefined ? (
                <span className={mutedStats ? own.statMuted : own.statRemoved} aria-hidden='true'>
                  −{entry.removed}
                </span>
              ) : null}
              <span className={own.srOnly}>
                {t('messages.fileChangeCard.totalAria', { added: entry.added ?? 0, removed: entry.removed ?? 0 })}
              </span>
            </>
          )}
        </button>
        <button
          type='button'
          className={own.previewButton}
          disabled={!canFile}
          aria-disabled={!canFile}
          aria-label={t('messages.fileChangeCard.previewFile', ariaParams)}
          onClick={() => onOpenFile(entry, displayPath)}
          data-testid={`file-change-card-preview-${index}`}
        >
          <PreviewOpen theme='outline' size={14} fill='currentColor' aria-hidden='true' />
          <span className={own.previewLabel}>{t('messages.fileChangeCard.preview')}</span>
        </button>
      </div>
    </li>
  );
};

const FileChangeCard: React.FC<FileChangeCardProps> = React.memo(({ summary, tool, workspace }) => {
  const { t } = useTranslation();
  const idPrefix = useId();
  const titleId = `${idPrefix}-title`;
  const listId = `${idPrefix}-list`;
  const { openFile, openDiff } = useFileChangePreview();
  const [manualExpanded, setManualExpanded] = useState<boolean | null>(null);
  const [showAll, setShowAll] = useState(false);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const firstHiddenPathRef = useRef<HTMLButtonElement | null>(null);
  const pendingFocusRef = useRef(false);

  const files = Array.isArray(summary?.files) ? summary.files : [];
  const effectiveResult = useMemo(() => resolveEffectiveResult(summary), [summary]);
  const isPending = effectiveResult === 'pending';
  const mutedStats =
    effectiveResult === 'rolled_back' || effectiveResult === 'failed' || effectiveResult === 'rollback_failed';
  const multi = files.length > 1;
  const hasAnyIssue = effectiveResult !== 'applied' || files.some((file) => file.status !== 'applied');
  const defaultExpanded = multi ? (hasAnyIssue ? true : files.length <= DEFAULT_EXPAND_FILE_LIMIT) : true;
  const expanded = manualExpanded ?? defaultExpanded;
  const stats = aggregateFileStats(files);

  const hadIssueRef = useRef(hasAnyIssue);
  useEffect(() => {
    if (hasAnyIssue && !hadIssueRef.current) bannerRef.current?.focus();
    hadIssueRef.current = hasAnyIssue;
  }, [hasAnyIssue]);

  useEffect(() => {
    if (showAll && pendingFocusRef.current) {
      pendingFocusRef.current = false;
      firstHiddenPathRef.current?.focus();
    }
  }, [showAll]);

  const handleOpenFile = useCallback(
    (entry: IFileChangeEntry, displayPath: string) => {
      const { fileName } = splitDisplayPath(displayPath);
      openFile({
        relativePath: displayPath,
        originalPath: entry.path,
        file_name: fileName,
        diff: entry.diff,
      });
    },
    [openFile]
  );

  const handleOpenDiff = useCallback(
    (entry: IFileChangeEntry, displayPath: string) => {
      const { fileName } = splitDisplayPath(displayPath);
      openDiff({ file_name: fileName, diff: entry.diff });
    },
    [openDiff]
  );

  if (!summary || files.length === 0) return null;

  const banner = (() => {
    if (effectiveResult === 'partial') {
      const applied = files.filter((file) => file.status === 'applied').length;
      const notApplied = files.length - applied;
      return {
        kind: 'partial',
        tone: 'warning' as const,
        text: t('messages.fileChangeCard.partial', { applied, total: files.length, failed: notApplied }),
      };
    }
    if (effectiveResult === 'rollback_failed') {
      const failedCount =
        summary.rollback?.failed && summary.rollback.failed > 0
          ? summary.rollback.failed
          : Math.max(1, files.filter((file) => file.status === 'rollback_failed').length);
      return {
        kind: 'rollback-failed',
        tone: 'danger' as const,
        text: t('messages.fileChangeCard.rollbackFailed', { count: failedCount }),
      };
    }
    if (effectiveResult === 'rolled_back' || effectiveResult === 'failed') {
      const rolledBack =
        summary.rollback?.restored !== undefined
          ? summary.rollback.restored
          : files.filter((file) => file.status === 'rolled_back').length;
      if (rolledBack > 0) {
        return {
          kind: 'failed-rolled-back',
          tone: 'danger' as const,
          text: t('messages.fileChangeCard.failedRolledBack', { count: rolledBack }),
        };
      }
      return { kind: 'failed', tone: 'danger' as const, text: t('messages.fileChangeCard.failed') };
    }
    return null;
  })();

  const titleText = (() => {
    if (isPending) return t('messages.fileChangeCard.applying', { count: files.length });
    if (mutedStats) return t('messages.fileChangeCard.titleUnapplied', { count: files.length });
    if (!multi) return formatPathForDisplay(files[0].path, workspace);
    return t('messages.fileChangesCount', { count: files.length });
  })();

  const resultIcon = (() => {
    if (isPending) {
      return (
        <span className={own.iconPending} aria-hidden='true' data-testid='file-change-card-icon-pending'>
          <Spin size={12} />
        </span>
      );
    }
    if (effectiveResult === 'applied') {
      return (
        <CheckOne
          theme='outline'
          size={16}
          className={own.iconSuccess}
          fill='currentColor'
          aria-hidden='true'
          data-testid='file-change-card-icon-applied'
        />
      );
    }
    if (effectiveResult === 'partial') {
      return (
        <Caution
          theme='outline'
          size={16}
          className={own.iconWarning}
          fill='currentColor'
          aria-hidden='true'
          data-testid='file-change-card-icon-partial'
        />
      );
    }
    return (
      <Close
        theme='outline'
        size={16}
        className={own.iconDanger}
        fill='currentColor'
        aria-hidden='true'
        data-testid='file-change-card-icon-failed'
      />
    );
  })();

  const visibleFiles = showAll ? files : files.slice(0, MAX_VISIBLE_FILES);
  const hiddenCount = files.length - visibleFiles.length;
  const showList = multi ? expanded : true;
  const toolHint = tool ? t('messages.fileChangeCard.sourceTool', { tool }) : undefined;

  return (
    <Card className={styles.card} bordered={false} data-testid='file-change-card'>
      <div className={styles.panel} aria-busy={isPending} data-result={effectiveResult}>
        <div
          className={own.region}
          role='region'
          aria-labelledby={titleId}
          data-testid='file-change-card-region'
          data-tool={tool}
        >
          {multi ? (
            <button
              type='button'
              className={own.headerButton}
              aria-expanded={expanded}
              aria-controls={listId}
              aria-label={expanded ? t('messages.fileChangeCard.collapse') : t('messages.fileChangeCard.expand')}
              title={toolHint}
              onClick={() => setManualExpanded(!expanded)}
              data-testid='file-change-card-toggle'
            >
              {resultIcon}
              <span id={titleId} className={own.title}>
                {titleText}
              </span>
              <span className={own.statsTotal}>
                {mutedStats ? (
                  <span className={own.attempted}>
                    {t('messages.fileChangeCard.attempted', { added: stats.added, removed: stats.removed })}
                  </span>
                ) : (
                  <>
                    <span className={own.statAdded} aria-hidden='true'>
                      +{stats.added}
                    </span>
                    <span className={own.statRemoved} aria-hidden='true'>
                      −{stats.removed}
                    </span>
                    <span className={own.srOnly}>
                      {t('messages.fileChangeCard.totalAria', { added: stats.added, removed: stats.removed })}
                    </span>
                  </>
                )}
              </span>
              <Down
                theme='outline'
                size={16}
                fill='currentColor'
                className={`${own.chevron}${expanded ? ` ${own.chevronOpen}` : ''}`}
                aria-hidden='true'
              />
            </button>
          ) : (
            <span id={titleId} className={own.srOnly} title={toolHint}>
              {t('messages.fileChangeCard.title')}
            </span>
          )}
          {banner ? (
            <div
              ref={bannerRef}
              role='alert'
              tabIndex={-1}
              className={`${styles.feedback} ${banner.tone === 'warning' ? own.warning : styles.error}`}
              data-testid={`file-change-card-${banner.kind}-banner`}
            >
              <Caution theme='outline' size={14} fill='currentColor' aria-hidden='true' />
              <span className={own.bannerText}>{banner.text}</span>
            </div>
          ) : null}
          {showList ? (
            <ul id={listId} className={own.list} role='list' data-testid='file-change-card-list'>
              {visibleFiles.map((entry, index) => {
                const displayPath = formatPathForDisplay(entry.path, workspace);
                const isFirstHidden = showAll && index === MAX_VISIBLE_FILES;
                return (
                  <FileChangeRow
                    key={`${entry.path}:${index}`}
                    entry={entry}
                    index={index}
                    displayPath={displayPath}
                    mutedStats={mutedStats}
                    cardPending={isPending}
                    leadingIcon={multi ? undefined : resultIcon}
                    onOpenFile={handleOpenFile}
                    onOpenDiff={handleOpenDiff}
                    pathButtonRef={
                      isFirstHidden
                        ? (node) => {
                            firstHiddenPathRef.current = node;
                          }
                        : undefined
                    }
                  />
                );
              })}
            </ul>
          ) : null}
          {multi && expanded && hiddenCount > 0 ? (
            <button
              type='button'
              className={own.showMore}
              onClick={() => {
                pendingFocusRef.current = true;
                setShowAll(true);
              }}
              data-testid='file-change-card-show-more'
            >
              {t('messages.fileChangeCard.showMore', { count: hiddenCount })}
            </button>
          ) : null}
        </div>
      </div>
    </Card>
  );
});

export default FileChangeCard;
