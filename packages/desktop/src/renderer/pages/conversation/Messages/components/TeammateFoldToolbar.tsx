/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import styles from './TeammateFold.module.css';

type TeammateFoldToolbarProps = {
  /** Body element ids (IDREFS for aria-controls) of foldable teammate rows in timeline order. */
  bodyIds: string[];
  allOpen: boolean;
  onToggleAll: (open: boolean) => void;
};

/** "Show all / Collapse" for foldable teammate replies (reuses existing i18n keys). */
const TeammateFoldToolbar: React.FC<TeammateFoldToolbarProps> = ({ bodyIds, allOpen, onToggleAll }) => {
  const { t } = useTranslation();
  return (
    <div className={styles.tfBulk} data-testid='teammate-fold-toolbar'>
      <button
        type='button'
        className={styles.tfBulkBtn}
        data-testid='teammate-fold-all'
        aria-expanded={allOpen}
        aria-controls={bodyIds.join(' ')}
        onClick={() => onToggleAll(!allOpen)}
      >
        {allOpen
          ? t('common.collapse', { defaultValue: 'Collapse' })
          : t('conversation.turnActivity.expandAll', { defaultValue: 'Show all' })}
      </button>
    </div>
  );
};

export default TeammateFoldToolbar;
