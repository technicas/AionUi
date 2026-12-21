/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Text badges used by the worktree rows and modals (P5-1060 §0.3): a neutral
 * "worktree" identity pill and a primary/warning usage pill. Text is always
 * visible — color is never the only signal.
 */

import React from 'react';
import { useTranslation } from 'react-i18next';

import styles from './worktree.module.css';

export const WorktreeBadge: React.FC<{ className?: string }> = ({ className }) => {
  const { t } = useTranslation();
  return (
    <span data-scm-worktree-badge className={`${styles.badge} ${className ?? ''}`}>
      {t('conversation.explorer.scm.worktrees.badge')}
    </span>
  );
};

export type WorktreeUsageBadgeKind = 'current' | 'in-use';

export const WorktreeUsageBadge: React.FC<{ usage: WorktreeUsageBadgeKind; className?: string }> = ({
  usage,
  className,
}) => {
  const { t } = useTranslation();
  const label =
    usage === 'current'
      ? t('conversation.explorer.scm.worktrees.currentBadge')
      : t('conversation.explorer.scm.worktrees.inUseBadge');
  return (
    <span
      data-scm-worktree-usage={usage}
      className={`${styles.badge} ${usage === 'current' ? styles.badgeCurrent : styles.badgeInUse} ${className ?? ''}`}
    >
      {label}
    </span>
  );
};
