/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { normalizeSessionDisplayMode, type SessionDisplayMode } from '@/renderer/hooks/chat/useSessionDisplayMode';
import { Select } from '@arco-design/web-react';
import React from 'react';
import { useTranslation } from 'react-i18next';

export type SessionDisplayModeSelectProps = {
  value: SessionDisplayMode;
  onChange: (mode: SessionDisplayMode) => void;
  activityDisabled?: boolean;
};

const SessionDisplayModeSelect: React.FC<SessionDisplayModeSelectProps> = ({ value, onChange, activityDisabled }) => {
  const { t } = useTranslation();
  return (
    <div className='flex flex-col items-end gap-4px'>
      <Select
        value={value}
        onChange={(next) => onChange(normalizeSessionDisplayMode(next))}
        style={{ width: 180 }}
        data-testid='session-display-mode-select'
        options={[
          { label: t('settings.sessionDisplayModeClassic', { defaultValue: 'Classic (default)' }), value: 'classic' },
          {
            label: t('settings.sessionDisplayModeActivity', { defaultValue: 'Activity summary' }),
            value: 'activity',
            disabled: Boolean(activityDisabled),
          },
        ]}
      />
      {activityDisabled && (
        <span className='text-11px leading-16px text-warning' data-testid='session-display-mode-unavailable'>
          {t('settings.sessionDisplayModeUnavailable', {
            defaultValue: 'Activity summary is currently disabled by a global switch.',
          })}
        </span>
      )}
    </div>
  );
};

export default React.memo(SessionDisplayModeSelect);
