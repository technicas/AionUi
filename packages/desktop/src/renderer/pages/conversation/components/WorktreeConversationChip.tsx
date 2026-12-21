/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Conversation-header chip for conversations started in a linked worktree
 * (REQ-053, P5-1060 §3.3). Pure status label — no click action. Reads
 * `conversation.extra.worktree`; renders nothing when the metadata is absent or
 * malformed (older conversations / a backend that drops unknown extra fields:
 * degrade by hiding, never guess).
 */

import type { TConversationWorktreeMeta } from '@/common/config/storage';
import { Tooltip } from '@arco-design/web-react';
import { RightBranchOne } from '@icon-park/react';
import React from 'react';
import { useTranslation } from 'react-i18next';
import styles from './WorktreeConversationChip.module.css';

export type WorktreeConversationChipProps = {
  conversation?: { extra?: unknown } | null;
};

const readWorktreeMeta = (extra: unknown): TConversationWorktreeMeta | undefined => {
  if (!extra || typeof extra !== 'object') return undefined;
  const candidate = (extra as { worktree?: unknown }).worktree;
  if (!candidate || typeof candidate !== 'object') return undefined;
  const record = candidate as Record<string, unknown>;
  if (typeof record.name !== 'string' || record.name.trim().length === 0) return undefined;
  const meta: TConversationWorktreeMeta = { name: record.name };
  if (typeof record.branch === 'string' && record.branch.length > 0) meta.branch = record.branch;
  if (typeof record.repo_name === 'string' && record.repo_name.length > 0) meta.repo_name = record.repo_name;
  if (typeof record.primary_path === 'string' && record.primary_path.length > 0) {
    meta.primary_path = record.primary_path;
  }
  return meta;
};

const WorktreeConversationChip: React.FC<WorktreeConversationChipProps> = ({ conversation }) => {
  const { t } = useTranslation();
  const meta = readWorktreeMeta(conversation?.extra);
  if (!meta) return null;

  const { name, branch, repo_name: repo } = meta;
  const label =
    branch && repo
      ? t('conversation.worktreeChip.ariaLabel', { name, branch, repo })
      : branch
        ? t('conversation.worktreeChip.ariaLabelNoRepo', { name, branch })
        : repo
          ? t('conversation.worktreeChip.ariaLabelNoBranch', { name, repo })
          : t('conversation.worktreeChip.ariaLabelMinimal', { name });

  return (
    <Tooltip content={label} mini>
      <span role='note' aria-label={label} data-testid='worktree-conversation-chip' className={styles.chip}>
        <RightBranchOne theme='outline' size='12' aria-hidden='true' className={styles.icon} />
        <span className={styles.label}>{t('conversation.worktreeChip.label')}</span>
      </span>
    </Tooltip>
  );
};

export default WorktreeConversationChip;
