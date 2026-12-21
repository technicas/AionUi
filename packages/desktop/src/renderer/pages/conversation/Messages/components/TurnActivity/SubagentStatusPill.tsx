/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SubagentRawStatus } from '@/common/chat/subagent';
import { subagentStatusKey, subagentStatusTone } from '@/common/chat/subagent';
import React from 'react';
import { useTranslation } from 'react-i18next';
import styles from './TurnActivity.module.css';

const STATUS_GLYPH: Record<Exclude<SubagentRawStatus, 'running'>, string> = {
  completed: '✓',
  failed: '✕',
  interrupted: '⏸',
  closed: '⏹',
};

type SubagentStatusPillProps = {
  status: SubagentRawStatus;
  className?: string;
};

/** Shared status pill for subagent cards (activity ledger + classic messages). */
const SubagentStatusPill: React.FC<SubagentStatusPillProps> = ({ status, className }) => {
  const { t } = useTranslation();
  const key = subagentStatusKey(status);
  const label = t(`conversation.turnActivity.${key}`, { defaultValue: status });
  const tone = subagentStatusTone(status);
  return (
    <span
      className={`${styles.rowStatusBadge} ${className ?? ''}`}
      data-status={status}
      data-tone={tone}
      data-kind='subagent'
      data-testid='subagent-status-pill'
      title={label}
      aria-label={label}
    >
      {status === 'running' ? (
        <span className={styles.badgePulse} aria-hidden='true' />
      ) : (
        <span className={styles.badgeGlyph} aria-hidden='true'>
          {STATUS_GLYPH[status]}
        </span>
      )}
      <span className={styles.badgeText}>{label}</span>
    </span>
  );
};

export default React.memo(SubagentStatusPill);
