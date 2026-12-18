/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Peoples } from '@icon-park/react';
import React from 'react';
import { useTranslation } from 'react-i18next';
import styles from './TeamTabs.module.css';

type TeamMembersLauncherProps = {
  open: boolean;
  onToggle: () => void;
  buttonRef?: React.Ref<HTMLButtonElement>;
};

/** Fixed "manage members" icon-only button; always enabled (opens the all-members panel). */
const TeamMembersLauncher: React.FC<TeamMembersLauncherProps> = ({ open, onToggle, buttonRef }) => {
  const { t } = useTranslation();
  const label = t('team.manageMembers', { defaultValue: 'Manage members' });
  return (
    <button
      ref={buttonRef}
      type='button'
      id='members-launcher'
      data-testid='team-members-launcher'
      aria-haspopup='dialog'
      aria-controls='members-panel'
      aria-expanded={open}
      aria-label={label}
      title={label}
      onClick={onToggle}
      className={styles.iconButton}
    >
      <Peoples theme='outline' size={16} fill='currentColor' className='leading-none' />
    </button>
  );
};

export default TeamMembersLauncher;
