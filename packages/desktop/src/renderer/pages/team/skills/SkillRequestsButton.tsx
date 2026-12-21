/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Header entry for pending skill requests (REQ-036, P5-1063 §3.2). Rendered
 * only when there is at least one pending request; the always-available entry
 * lives in the "All members" panel header.
 */

import { Lightning } from '@icon-park/react';
import React from 'react';
import { useTranslation } from 'react-i18next';

import { formatPendingCount } from './skillModel';
import styles from './skills.module.css';

export type SkillRequestsButtonProps = {
  pendingCount: number;
  open: boolean;
  panelId?: string;
  buttonRef?: React.RefObject<HTMLButtonElement | null>;
  onClick: () => void;
};

export const SkillRequestsButton: React.FC<SkillRequestsButtonProps> = ({
  pendingCount,
  open,
  panelId,
  buttonRef,
  onClick,
}) => {
  const { t } = useTranslation();
  if (pendingCount <= 0) return null;
  return (
    <button
      ref={buttonRef}
      type='button'
      className={styles.entryButton}
      data-testid='team-skill-requests-btn'
      aria-haspopup='dialog'
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      aria-label={t('team.skillRequests.entryAria', { count: pendingCount })}
      onClick={onClick}
    >
      <Lightning theme='outline' size='12' fill='currentColor' aria-hidden='true' />
      <span className={styles.entryButtonLabel}>{t('team.skillRequests.title')}</span>
      <span className={styles.entryCount} aria-hidden='true'>
        {formatPendingCount(pendingCount)}
      </span>
    </button>
  );
};

export default SkillRequestsButton;
