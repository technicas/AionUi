/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Button, Tooltip } from '@arco-design/web-react';
import { Copy } from '@icon-park/react';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/renderer/hooks/context/AuthContext';
import ChangePasswordModal from '@/renderer/components/settings/SettingsModal/contents/webui/ChangePasswordModal';
import ChangeUsernameModal from '@/renderer/components/settings/SettingsModal/contents/webui/ChangeUsernameModal';
import QrPasswordConfirmModal from '@/renderer/components/settings/SettingsModal/contents/webui/QrPasswordConfirmModal';
import AuthQrSection from '@/renderer/components/settings/SettingsModal/contents/webui/AuthQrSection';
import { useAccountSecurity } from '@/renderer/components/settings/SettingsModal/contents/webui/useAccountSecurity';

/**
 * Browser auth-mode account security page content: username, password and QR
 * login cards. Data comes exclusively from AuthContext + same-origin HTTP —
 * never from `webui.getStatus` (no provider exists in the browser runtime).
 */
const AccountSecurityContent: React.FC = () => {
  const { t } = useTranslation();
  const auth = useAuth();
  const authMode = auth.authMode === true;
  const username = auth.user?.username ?? '';
  const qrBaseUrl = typeof window !== 'undefined' ? window.location.origin : null;

  const sec = useAccountSecurity({
    authMode,
    currentUsername: username,
    qrActive: authMode && auth.status === 'authenticated',
    qrBaseUrl,
  });

  return (
    <div className='space-y-12px'>
      <div className='space-y-6px'>
        <h2 className='text-20px font-500 text-t-primary m-0'>{t('settings.account')}</h2>
        <p className='m-0 text-13px text-t-secondary leading-relaxed'>{t('settings.accountDesc')}</p>
      </div>

      {/* Username card */}
      <div className='px-[12px] md:px-[28px] py-14px bg-2 rd-16px'>
        <div className='flex flex-wrap items-center justify-between gap-12px py-12px'>
          <div className='min-w-0 flex-1 space-y-4px'>
            <div className='text-14px text-t-primary'>{t('settings.webui.username')}</div>
            <div className='text-12px text-t-tertiary'>{t('settings.accountUsernameDesc')}</div>
          </div>
          <div className='flex flex-wrap items-center justify-end gap-8px shrink-0'>
            <div className='inline-flex items-center gap-8px rd-100px border border-line bg-fill-1 px-10px py-4px min-w-0'>
              <span dir='ltr' data-testid='account-username' className='text-14px text-t-primary truncate'>
                {username}
              </span>
              <Tooltip content={t('common.copy')}>
                <Button
                  type='text'
                  size='mini'
                  className='rd-100px !px-6px inline-flex items-center !h-24px'
                  aria-label={t('common.copy')}
                  onClick={() => sec.copy(username)}
                >
                  <Copy size={14} />
                </Button>
              </Tooltip>
            </div>
            <Button
              size='small'
              data-testid='account-change-username'
              disabled={!username}
              onClick={sec.openUsernameModal}
            >
              {t('settings.webui.changeUsername')}
            </Button>
          </div>
        </div>
      </div>

      {/* Password card */}
      <div className='px-[12px] md:px-[28px] py-14px bg-2 rd-16px'>
        <div className='flex flex-wrap items-center justify-between gap-12px py-12px'>
          <div className='min-w-0 flex-1 space-y-4px'>
            <div className='text-14px text-t-primary'>{t('settings.accountPassword')}</div>
            <div className='text-12px text-t-tertiary'>{t('settings.accountPasswordDesc')}</div>
          </div>
          <div className='shrink-0'>
            <Button size='small' data-testid='account-change-password' onClick={sec.openPasswordModal}>
              {t('settings.webui.changePassword')}
            </Button>
          </div>
        </div>
      </div>

      {/* QR login card */}
      <div className='px-[12px] md:px-[28px] py-14px bg-2 rd-16px'>
        <AuthQrSection qr={sec.authQr} onCopy={sec.copy} divider={false} />
      </div>

      <ChangeUsernameModal
        visible={sec.usernameModalVisible}
        authMode
        currentUsername={username}
        step={sec.usernameModalStep}
        reloginUsername={sec.reloginUsername}
        loading={sec.usernameLoading}
        reloginNavigating={sec.reloginNavigating}
        banner={sec.usernameBanner}
        form={sec.usernameForm}
        onCancel={sec.cancelUsernameModal}
        onSubmit={sec.submitUsername}
        onGoToLogin={sec.goToLoginFromUsername}
        onCopy={sec.copy}
        onBannerClear={sec.clearUsernameBanner}
      />

      <ChangePasswordModal
        visible={sec.passwordModalVisible}
        authMode
        step={sec.passwordStep}
        loading={sec.passwordLoading}
        reloginNavigating={sec.passwordReloginNavigating}
        banner={sec.passwordBanner}
        form={sec.passwordForm}
        onCancel={sec.cancelPasswordModal}
        onSubmit={sec.submitPasswordChange}
        onGoToLogin={sec.goToLoginFromPassword}
        onBannerClear={sec.clearPasswordBanner}
      />

      <QrPasswordConfirmModal
        visible={sec.authQr.confirmOpen}
        loading={sec.authQr.confirmLoading}
        banner={sec.authQr.confirmBanner}
        form={sec.authQr.form}
        onCancel={sec.authQr.closeConfirm}
        onSubmit={() => void sec.authQr.submitPassword()}
      />
    </div>
  );
};

export default AccountSecurityContent;
