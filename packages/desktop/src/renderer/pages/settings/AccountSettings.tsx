/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Navigate } from 'react-router-dom';
import AppLoader from '@/renderer/components/layout/AppLoader';
import SettingsPageWrapper from '@/renderer/pages/settings/components/SettingsPageWrapper';
import AccountSecurityContent from '@/renderer/components/settings/AccountSecurity/AccountSecurityContent';
import { useOptionalAuth } from '@/renderer/hooks/context/AuthContext';
import { isElectronDesktop } from '@/renderer/utils/platform';

/**
 * `/settings/account` — browser auth-mode account security page.
 * - Desktop shell: redirect to the existing WebUI settings page.
 * - `authMode === null` (probe unresolved): loading state, no content flash.
 * - `authMode !== true` (local backend / legacy backend / probe failed):
 *   fail-closed redirect to the settings home.
 */
const AccountSettings: React.FC = () => {
  const isDesktop = isElectronDesktop();
  const auth = useOptionalAuth();
  const authMode = auth?.authMode ?? null;

  if (isDesktop) return <Navigate to='/settings/webui' replace />;
  if (authMode === null) return <AppLoader />;
  if (authMode !== true) return <Navigate to='/settings/agent' replace />;

  return (
    <SettingsPageWrapper>
      <AccountSecurityContent />
    </SettingsPageWrapper>
  );
};

export default AccountSettings;
