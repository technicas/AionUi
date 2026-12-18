/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Form, InputNumber } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';
import {
  CONTEXT_LIMIT_MAX,
  CONTEXT_LIMIT_MIN,
  isBlockedContextLimitClear,
  parseContextLimitInput,
} from '@/common/utils/providerContextLimit';

type ProviderContextLimitItemProps = {
  /** Existing provider context_limit in edit mode; blocks clearing a saved value. */
  existingValue?: number;
};

/** Optional provider-level context window (tokens) field shared by add/edit provider forms. */
const ProviderContextLimitItem: React.FC<ProviderContextLimitItemProps> = ({ existingValue }) => {
  const { t } = useTranslation();

  return (
    <Form.Item
      label={t('settings.contextWindow')}
      field='context_limit'
      extra={<div className='text-11px text-t-secondary mt-2'>{t('settings.contextWindowTip')}</div>}
      rules={[
        {
          validator: (value, callback) => {
            if (isBlockedContextLimitClear(existingValue, value)) {
              callback(t('settings.contextWindowClearUnsupported'));
              return;
            }
            if (parseContextLimitInput(value).kind === 'invalid') {
              callback(t('settings.contextWindowRange'));
              return;
            }
            callback();
          },
        },
      ]}
    >
      <InputNumber
        min={CONTEXT_LIMIT_MIN}
        max={CONTEXT_LIMIT_MAX}
        step={1000}
        precision={0}
        placeholder={t('settings.contextWindowPlaceholder')}
        style={{ width: '100%' }}
      />
    </Form.Item>
  );
};

export default ProviderContextLimitItem;
