/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { FormInstance } from '@arco-design/web-react';
import { Button, Form, Input } from '@arco-design/web-react';
import { CheckOne } from '@icon-park/react';
import React from 'react';
import { useTranslation } from 'react-i18next';
import AionModal from '@/renderer/components/base/AionModal';

export type ChangePasswordStep = 'form' | 'relogin';

type ChangePasswordModalProps = {
  visible: boolean;
  authMode: boolean;
  step: ChangePasswordStep;
  loading: boolean;
  reloginNavigating: boolean;
  banner: string | null;
  form: FormInstance;
  onCancel: () => void;
  onSubmit: () => void;
  onGoToLogin: () => void;
  onBannerClear: () => void;
};

const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  visible,
  authMode,
  step,
  loading,
  reloginNavigating,
  banner,
  form,
  onCancel,
  onSubmit,
  onGoToLogin,
  onBannerClear,
}) => {
  const { t } = useTranslation();
  const isReloginStep = authMode && step === 'relogin';
  const locked = isReloginStep || loading;

  const handleSubmit = () => {
    if (loading) return;
    onSubmit();
  };

  const handleValuesChange = (changed: Record<string, unknown>) => {
    const fields: Record<string, { error: undefined }> = {};
    for (const name of Object.keys(changed)) {
      if (name === 'currentPassword' || name === 'newPassword' || name === 'confirmPassword') {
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
      <Button type='primary' loading={loading} onClick={handleSubmit} data-testid='change-password-submit'>
        {authMode ? t('settings.webui.changePassword') : t('common.confirm')}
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
        data-testid='go-to-login-password'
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
          ? t('settings.webui.passwordChangedReloginTitle')
          : authMode
            ? t('settings.webui.changePassword')
            : t('settings.webui.setNewPassword')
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
          <div className='text-16px font-600 text-t-primary'>{t('settings.webui.passwordChangedReloginTitle')}</div>
          <div className='text-13px text-t-secondary leading-relaxed max-w-320px' aria-live='polite'>
            {t('settings.webui.passwordChangedReloginDesc')}
          </div>
        </div>
      ) : (
        <>
          {banner && (
            <div
              role='alert'
              className='mb-12px rd-8px px-10px py-8px text-12px bg-[rgba(var(--danger-6),0.08)] border border-[rgba(var(--danger-6),0.3)] text-[rgb(var(--danger-6))]'
            >
              {banner}
            </div>
          )}
          <Form
            form={form}
            id='webui-password-form'
            layout='vertical'
            className='pt-16px'
            onValuesChange={handleValuesChange}
          >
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
            <Form.Item
              label={t('settings.webui.newPassword')}
              field='newPassword'
              rules={[
                { required: true, message: t('settings.webui.newPasswordRequired') },
                { minLength: 8, message: t('settings.webui.passwordMinLength') },
              ]}
            >
              <Input.Password
                placeholder={t('settings.webui.newPasswordPlaceholder')}
                autoComplete='new-password'
                onPressEnter={handleSubmit}
              />
            </Form.Item>
            <Form.Item
              label={t('settings.webui.confirmPassword')}
              field='confirmPassword'
              rules={[
                { required: true, message: t('settings.webui.confirmPasswordRequired') },
                {
                  validator: (value, callback) => {
                    if (value !== form.getFieldValue('newPassword')) {
                      callback(t('settings.webui.passwordMismatch'));
                    } else {
                      callback();
                    }
                  },
                },
              ]}
            >
              <Input.Password
                placeholder={t('settings.webui.confirmPasswordPlaceholder')}
                autoComplete='new-password'
                onPressEnter={handleSubmit}
              />
            </Form.Item>
          </Form>
        </>
      )}
    </AionModal>
  );
};

export default ChangePasswordModal;
