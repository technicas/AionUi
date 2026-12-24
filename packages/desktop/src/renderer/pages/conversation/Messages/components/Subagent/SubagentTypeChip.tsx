/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { subagentTypeLabel } from '@/common/chat/subagent';
import React from 'react';
import { useTranslation } from 'react-i18next';
import styles from './SubagentTypeChip.module.css';

export type SubagentTypeChipProps = {
  agentType?: string;
  testId?: string;
};

/**
 * Read-only subagent type chip (P5-1294/P5-1302): built-in types render a
 * localized primary-tinted label; custom/unknown types render the verbatim
 * (normalized, ≤32 chars) text in a neutral tone. Empty/`general` render null
 * so callers keep their existing DOM unchanged.
 */
const SubagentTypeChip: React.FC<SubagentTypeChipProps> = ({ agentType, testId }) => {
  const { t } = useTranslation();
  const label = subagentTypeLabel(agentType, t);
  if (!label) return null;
  return (
    <span
      className={styles.typeChip}
      data-testid={testId ?? 'subagent-type-chip'}
      data-subagent-type={agentType}
      data-verbatim={label.verbatim ? 'true' : 'false'}
      title={agentType}
    >
      <span className={styles.typeChipLabel}>{label.text}</span>
    </span>
  );
};

export default SubagentTypeChip;
