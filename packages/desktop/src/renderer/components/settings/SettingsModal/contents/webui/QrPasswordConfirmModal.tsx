/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { FormInstance } from '@arco-design/web-react';
import { Form, Input } from '@arco-design/web-react';
import React from 'react';
import { useTranslation } from 'react-i18next';
import AionModal from '@/renderer/components/base/AionModal';

type QrPasswordConfirmModalProps = {
  visible: boolean;
  loading: boolean;
  banner: string | null;
  form: FormInstance;
  onCancel: () => void;
  onSubmit: () => void;
};

const QrPasswordConfirmModal: React.FC<QrPasswordConfirmModalProps> = ({
  visible,
  loading,
  banner,
  form,
  onCancel,
  onSubmit,
}) => {
  const { t } = useTranslation();

  const handleValuesChange = (changed: Record<string, unknown>) => {
    if (changed.currentPassword !== undefined) {
      form.setFields({ currentPassword: { error: undefined } });
    }
  };

  return (
    <AionModal
      visible={visible}
      onCancel={onCancel}
      title={t('settings.webui.qrConfirmPasswordTitle')}
      size='small'
      okText={t('settings.webui.qrConfirmSubmit')}
      cancelText={t('common.cancel')}
      confirmLoading={loading}
      onOk={onSubmit}
    >
      <div className='text-13px text-t-secondary mb-12px'>{t('settings.webui.qrConfirmPasswordDesc')}</div>
      {banner && (
        <div
          role='alert'
          className='mb-12px rd-8px px-10px py-8px text-12px bg-[rgba(var(--danger-6),0.08)] border border-[rgba(var(--danger-6),0.3)] text-[rgb(var(--danger-6))]'
        >
          {banner}
        </div>
      )}
      <Form form={form} id='webui-qr-password-form' layout='vertical' onValuesChange={handleValuesChange}>
        <Form.Item
          label={t('settings.webui.currentPassword')}
          field='currentPassword'
          rules={[{ required: true, message: t('settings.webui.currentPasswordRequired') }]}
        >
          <Input.Password
            placeholder={t('settings.webui.currentPasswordPlaceholder')}
            autoComplete='current-password'
            autoFocus
            onPressEnter={() => {
              if (!loading) onSubmit();
            }}
          />
        </Form.Item>
      </Form>
    </AionModal>
  );
};

export default QrPasswordConfirmModal;
