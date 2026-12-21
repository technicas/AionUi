/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Guid-page worktree context banner (REQ-053, P5-1060 §3.2). Shown only when the
 * Guid page was navigated from the SCM panel with a worktree workspace that is
 * still the selected workspace. Dismissing only hides the banner — the worktree
 * context stays attached to the conversation created from this workspace.
 */

import type { TConversationWorktreeMeta } from '@/common/config/storage';
import { Button, Tooltip } from '@arco-design/web-react';
import { CheckOne, Close, Copy, RightBranchOne } from '@icon-park/react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './GuidWorktreeContextBanner.module.css';

export type GuidWorktreeContextBannerProps = {
  worktree: TConversationWorktreeMeta;
  /** Absolute path of the worktree workspace (the Guid `dir`). */
  workspace: string;
  /** Switch the workspace back to the primary repository (only when primary_path is known). */
  onUseRepo?: () => void;
  onDismiss: () => void;
};

const GuidWorktreeContextBanner: React.FC<GuidWorktreeContextBannerProps> = ({
  worktree,
  workspace,
  onUseRepo,
  onDismiss,
}) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  const copyPath = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(workspace).then(
        () => {
          setCopied(true);
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => setCopied(false), 1600);
        },
        () => {}
      );
    }
  }, [workspace]);

  const name = worktree.name;
  const branch = worktree.branch;
  const repo = worktree.repo_name;
  const body =
    branch && repo
      ? t('guid.worktreeContext.body', { name, branch, repo })
      : branch
        ? t('guid.worktreeContext.bodyNoRepo', { name, branch })
        : repo
          ? t('guid.worktreeContext.bodyNoBranch', { name, repo })
          : t('guid.worktreeContext.bodyMinimal', { name });

  return (
    <section
      className={styles.banner}
      role='region'
      aria-labelledby='guid-worktree-context-title'
      data-testid='guid-worktree-context'
    >
      <div className={styles.header}>
        <RightBranchOne theme='outline' size='13' aria-hidden='true' className={styles.branchIcon} />
        <span className={styles.badge}>{t('guid.worktreeContext.workspaceBadge')}</span>
        <span id='guid-worktree-context-title' className={styles.title}>
          {t('guid.worktreeContext.title')}
        </span>
        <Button
          className={styles.closeButton}
          type='text'
          size='mini'
          data-testid='guid-worktree-context-dismiss'
          aria-label={t('guid.worktreeContext.dismiss')}
          icon={<Close theme='outline' size='12' aria-hidden='true' />}
          onClick={onDismiss}
        />
      </div>
      <div className={styles.inner}>
        <p className={styles.body}>{body}</p>
        <p className={styles.body}>{t('guid.worktreeContext.currentSessionUntouched')}</p>
        <div className={styles.pathRow}>
          <code className={styles.path} dir='ltr'>
            {workspace}
          </code>
          <Tooltip content={copied ? t('common.copySuccess') : t('guid.worktreeContext.copyPath')} mini>
            <Button
              type='text'
              size='mini'
              className={styles.copyButton}
              data-testid='guid-worktree-context-copy'
              aria-label={t('guid.worktreeContext.copyPath')}
              icon={
                copied ? (
                  <CheckOne theme='outline' size='12' aria-hidden='true' />
                ) : (
                  <Copy theme='outline' size='12' aria-hidden='true' />
                )
              }
              onClick={copyPath}
            />
          </Tooltip>
        </div>
      </div>
      {worktree.primary_path && onUseRepo && (
        <div className={styles.actions}>
          <Button size='mini' data-testid='guid-worktree-context-use-repo' onClick={onUseRepo}>
            {t('guid.worktreeContext.useRepo')}
          </Button>
        </div>
      )}
    </section>
  );
};

export default GuidWorktreeContextBanner;
