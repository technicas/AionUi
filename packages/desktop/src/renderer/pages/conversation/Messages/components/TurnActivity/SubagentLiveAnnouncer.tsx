/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useSubagentAnnouncement } from './subagentUnseenStore';
import styles from './TurnActivity.module.css';

/** Single polite live region for terminal subagent announcements (queued in the store). */
const SubagentLiveAnnouncer: React.FC = () => {
  const current = useSubagentAnnouncement();
  return (
    <span
      className={styles.srOnly}
      role='status'
      aria-live='polite'
      aria-atomic='true'
      data-testid='subagent-live-region'
    >
      {current}
    </span>
  );
};

export default React.memo(SubagentLiveAnnouncer);
