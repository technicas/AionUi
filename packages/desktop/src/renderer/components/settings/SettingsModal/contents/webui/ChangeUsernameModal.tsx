/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { FormInstance } from '@arco-design/web-react';
import { Button, Form, Input, Tooltip } from '@arco-design/web-react';
import { CheckOne, Copy } from '@icon-park/react';
import React from 'react';
import { useTranslation } from 'react-i18next';
import AionModal from '@/renderer/components/base/AionModal';

export type ChangeUsernameStep = 'form' | 'relogin';

type ChangeUsernameModalProps = {
  visible: boolean;
  authMode: boolean;
  currentUsername: string;
  step: ChangeUsernameStep;
  reloginUsername: string;
  loading: boolean;
  reloginNavigating: boolean;
  banner: string | null;
  form: FormInstance;
  onCancel: () => void;
  onSubmit: () => void;
  onGoToLogin: () => void;
  onCopy: (text: string) => void;
  onBannerClear: () => void;
};

const ChangeUsernameModal: React.FC<ChangeUsernameModalProps> = ({
  visible,
  authMode,
  currentUsername,
  step,
  reloginUsername,
  loading,
  reloginNavigating,
  banner,
  form,
  onCancel,
  onSubmit,
  onGoToLogin,
  onCopy,
  onBannerClear,
}) => {
  const { t } = useTranslation();
  const newUsernameValue = Form.useWatch('newUsername', form);
  const trimmedNewUsername = typeof newUsernameValue === 'string' ? newUsernameValue.trim() : '';
  const isSameAsCurrent = authMode && trimmedNewUsername.length > 0 && trimmedNewUsername === currentUsername;

  const isReloginStep = authMode && step === 'relogin';
  const locked = isReloginStep || loading;

  const handleSubmit = () => {
    if (loading || isSameAsCurrent) return;
    onSubmit();
  };

  const handleValuesChange = (changed: Record<string, unknown>) => {
    const fields: Record<string, { error: undefined }> = {};
    for (const name of Object.keys(changed)) {
      if (name === 'newUsername' || name === 'currentPassword') {
        fields[name] = { error: undefined };
      }
    }
    if (Object.keys(fields).length > 0) form.setFields(fields);
    onBannerClear();
  };

  const formFooter = (
    <div className='flex justify-end gap-10px'>
      <Button onClick={onCancel} disabled={loading}>
        {t('common.cancel')}
      </Button>
      <Button type='primary' loading={loading} disabled={isSameAsCurrent} onClick={handleSubmit}>
        {authMode ? t('settings.webui.changeUsername') : t('common.confirm')}
      </Button>
    </div>
  );

  const reloginFooter = (
    <div className='flex justify-center'>
      <Button
        type='primary'
        autoFocus
        loading={reloginNavigating}
        onClick={onGoToLogin}
        className='min-w-160px'
        data-testid='go-to-login'
      >
        {t('settings.webui.goToLogin')}
      </Button>
    </div>
  );

  return (
    <AionModal
      visible={visible}
      onCancel={isReloginStep ? () => {} : onCancel}
      title={
        isReloginStep
          ? t('settings.webui.usernameChangedReloginTitle')
          : authMode
            ? t('settings.webui.changeUsername')
            : t('settings.webui.setNewUsername')
      }
      size='small'
      showCustomClose={!locked}
      maskClosable={!locked}
      escToExit={!locked}
      footer={isReloginStep ? reloginFooter : formFooter}
    >
      {isReloginStep ? (
        <div className='flex flex-col items-center text-center gap-12px py-8px px-4px'>
          <div className='w-40px h-40px rd-50% bg-[rgba(var(--success-6),0.12)] text-[rgb(var(--success-6))] flex items-center justify-center'>
            <CheckOne theme='outline' size='24' />
          </div>
          <div className='text-16px font-600 text-t-primary'>{t('settings.webui.usernameChangedReloginTitle')}</div>
          <div className='inline-flex items-center gap-8px rd-100px border border-line bg-fill-1 px-10px py-4px font-mono max-w-full'>
            <span dir='ltr' data-testid='relogin-username' className='truncate'>
              {reloginUsername}
            </span>
            <Tooltip content={t('common.copy')}>
              <Button
                type='text'
                size='mini'
                className='rd-100px !px-6px inline-flex items-center !h-24px'
                aria-label={t('common.copy')}
                onClick={() => onCopy(reloginUsername)}
              >
                <Copy size={14} />
              </Button>
            </Tooltip>
          </div>
          <div className='text-13px text-t-secondary leading-relaxed max-w-320px' aria-live='polite'>
            {t('settings.webui.usernameChangedReloginDesc', { username: reloginUsername })}
          </div>
        </div>
      ) : (
        <>
          {authMode && banner && (
            <div
              role='alert'
              className='mb-12px rd-8px px-10px py-8px text-12px bg-[rgba(var(--danger-6),0.08)] border border-[rgba(var(--danger-6),0.3)] text-[rgb(var(--danger-6))]'
            >
              {banner}
            </div>
          )}
          <Form
            form={form}
            id='webui-username-form'
            layout='vertical'
            className='pt-16px'
            onValuesChange={handleValuesChange}
          >
            {authMode && (
              <div className='mb-16px'>
                <div className='text-14px text-t-primary mb-6px'>{t('settings.webui.currentUsername')}</div>
                <div className='flex items-center gap-8px bg-fill-1 border border-line rd-6px px-10px py-6px'>
                  <span
                    data-testid='change-username-current'
                    dir='ltr'
                    className='font-mono text-14px text-t-secondary truncate flex-1'
                    title={currentUsername}
                  >
                    {currentUsername}
                  </span>
                  <Tooltip content={t('common.copy')}>
                    <Button
                      type='text'
                      size='mini'
                      className='rd-100px !px-6px inline-flex items-center !h-24px'
                      aria-label={t('common.copy')}
                      onClick={() => onCopy(currentUsername)}
                    >
                      <Copy size={14} />
                    </Button>
                  </Tooltip>
                </div>
              </div>
            )}
            <Form.Item
              label={t('settings.webui.newUsername')}
              field='newUsername'
              rules={[
                { required: true, message: t('settings.webui.newUsernameRequired') },
                {
                  validator: (value, callback) => {
                    if (typeof value !== 'string') {
                      callback();
                      return;
                    }

                    const trimmed = value.trim();
                    if (trimmed.length < 3) {
                      callback(t('settings.webui.usernameMinLength'));
                      return;
                    }

                    if (trimmed.length > 32) {
                      callback(t('settings.webui.usernameMaxLength'));
                      return;
                    }

                    if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
                      callback(t('settings.webui.usernameFormatError'));
                      return;
                    }

                    if (/^[_-]|[_-]$/.test(trimmed)) {
                      callback(t('settings.webui.usernameEdgeError'));
                      return;
                    }

                    callback();
                  },
                },
              ]}
            >
              <Input
                placeholder={t('settings.webui.newUsernamePlaceholder')}
                dir='ltr'
                autoComplete='username'
                spellCheck={false}
                onPressEnter={handleSubmit}
              />
            </Form.Item>
            {isSameAsCurrent && (
              <div data-testid='username-same-hint' role='note' className='text-12px text-t-secondary -mt-8px mb-12px'>
                {t('settings.webui.usernameSameAsCurrent')}
              </div>
            )}
            {authMode && (
              <Form.Item
                label={t('settings.webui.currentPassword')}
                field='currentPassword'
                rules={[{ required: true, message: t('settings.webui.currentPasswordRequired') }]}
              >
                <Input.Password
                  placeholder={t('settings.webui.currentPasswordPlaceholder')}
                  autoComplete='current-password'
                  onPressEnter={handleSubmit}
                />
              </Form.Item>
            )}
            {authMode && (
              <div
                role='note'
                className='rd-8px px-10px py-8px text-12px leading-relaxed bg-[rgba(var(--warning-6),0.08)] border border-[rgba(var(--warning-6),0.3)] text-[rgb(var(--warning-6))]'
              >
                {t('settings.webui.usernameChangeReloginNotice')}
              </div>
            )}
          </Form>
        </>
      )}
    </AionModal>
  );
};

export default ChangeUsernameModal;
