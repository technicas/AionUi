/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { formatElapsedDuration } from '@/common/chat/turnActivity';
import type { SessionDisplayMode } from '@/renderer/hooks/chat/useSessionDisplayMode';
import { Brain, Edit, FileText, Info, Terminal } from '@icon-park/react';
import React from 'react';
import { useTranslation } from 'react-i18next';
import styles from './SessionDisplayModeCards.module.css';

export type SessionDisplayModeCardsProps = {
  value: SessionDisplayMode;
  onChange: (mode: SessionDisplayMode) => void;
  activityDisabled?: boolean;
};

const ModePreview: React.FC<{ mode: SessionDisplayMode; workingLabel: string; elapsedLabel: string }> = ({
  mode,
  workingLabel,
  elapsedLabel,
}) => (
  <span className={styles.preview} aria-hidden='true'>
    <span className={styles.bubble} />
    {mode === 'activity' && (
      <>
        <span className={styles.mpRow}>
          <span className={`${styles.mpDot} ${styles.mpDotPulse}`}>
            <Brain size={9} theme='outline' strokeWidth={4} aria-hidden='true' />
          </span>
          <span className={styles.mpTitle}>{workingLabel}</span>
          <span className={styles.mpSub}>{elapsedLabel}</span>
        </span>
        <span className={styles.mpPanel}>
          <span className={styles.mpRow}>
            <span className={styles.mpDot}>
              <FileText size={9} theme='outline' strokeWidth={4} aria-hidden='true' />
            </span>
            <span className={`${styles.mpLine} ${styles.mpLineW80}`} />
            <span />
          </span>
          <span className={styles.mpRow}>
            <span className={styles.mpDot}>
              <Edit size={9} theme='outline' strokeWidth={4} aria-hidden='true' />
            </span>
            <span className={`${styles.mpLine} ${styles.mpLineW60}`} />
            <span />
          </span>
          <span className={styles.mpRow}>
            <span className={styles.mpDot}>
              <Terminal size={9} theme='outline' strokeWidth={4} aria-hidden='true' />
            </span>
            <span className={`${styles.mpLine} ${styles.mpLineW80}`} />
            <span />
          </span>
        </span>
      </>
    )}
    {mode === 'classic' && (
      <>
        <span className={styles.mpRow}>
          <span className={styles.mpDot}>
            <FileText size={9} theme='outline' strokeWidth={4} aria-hidden='true' />
          </span>
          <span className={`${styles.mpLine} ${styles.mpLineW80}`} />
          <span />
        </span>
        <span className={styles.mpRow}>
          <span className={styles.mpDot}>
            <Edit size={9} theme='outline' strokeWidth={4} aria-hidden='true' />
          </span>
          <span className={`${styles.mpLine} ${styles.mpLineW60}`} />
          <span />
        </span>
        <span className={styles.mpRow}>
          <span className={styles.mpDot}>
            <Terminal size={9} theme='outline' strokeWidth={4} aria-hidden='true' />
          </span>
          <span className={`${styles.mpLine} ${styles.mpLineW80}`} />
          <span />
        </span>
      </>
    )}
    <span className={`${styles.mpLine} ${styles.mpLineW60}`} />
  </span>
);

const SessionDisplayModeCards: React.FC<SessionDisplayModeCardsProps> = ({ value, onChange, activityDisabled }) => {
  const { t } = useTranslation();
  const workingLabel = t('conversation.turnActivity.working', { defaultValue: 'Working' });
  const elapsedLabel = formatElapsedDuration(12000, t);
  const options: Array<{
    mode: SessionDisplayMode;
    name: string;
    badge: string;
    desc: string;
    disabled?: boolean;
  }> = [
    {
      mode: 'activity',
      name: t('settings.sessionDisplayModeActivity', { defaultValue: 'Activity summary' }),
      badge: t('settings.sessionDisplayModeRecommended', { defaultValue: 'Recommended' }),
      desc: t('settings.sessionDisplayModeActivityDesc', {
        defaultValue:
          'Uses a unified activity header and an expandable step list; the process is cleaner and results stand out. Best for most users.',
      }),
      disabled: activityDisabled,
    },
    {
      mode: 'classic',
      name: t('settings.sessionDisplayModeClassic', { defaultValue: 'Classic (default)' }),
      badge: t('settings.sessionDisplayModeDefault', { defaultValue: 'Default' }),
      desc: t('settings.sessionDisplayModeClassicDesc', {
        defaultValue:
          'Keeps the existing thinking cards, tool step cards and plans; the interface matches the previous version. Users who prefer the old layout can keep using it.',
      }),
    },
  ];

  return (
    <div className={styles.root}>
      <div
        className={styles.cards}
        role='radiogroup'
        aria-label={t('settings.sessionDisplayMode', { defaultValue: 'Conversation display mode' })}
      >
        {options.map((option) => {
          const selected = value === option.mode;
          const disabled = Boolean(option.disabled);
          return (
            <label
              key={option.mode}
              className={`${styles.card} ${selected ? styles.cardOn : ''} ${disabled ? styles.cardDisabled : ''}`}
              data-mode-card={option.mode}
              data-selected={selected ? 'true' : 'false'}
            >
              <input
                type='radio'
                name='session-display-mode'
                className={styles.radioInput}
                value={option.mode}
                checked={selected}
                disabled={disabled}
                aria-checked={selected}
                aria-disabled={disabled ? 'true' : undefined}
                onChange={() => onChange(option.mode)}
              />
              <ModePreview mode={option.mode} workingLabel={workingLabel} elapsedLabel={elapsedLabel} />
              <span className={styles.body}>
                <span className={styles.head}>
                  <span className={styles.name}>{option.name}</span>
                  <span className={styles.badge}>{option.badge}</span>
                  <span className={styles.radio} aria-hidden='true' />
                </span>
                <span className={styles.desc}>{option.desc}</span>
                {disabled && (
                  <span className={styles.unavailable} data-testid='session-display-mode-unavailable'>
                    {t('settings.sessionDisplayModeUnavailable', {
                      defaultValue: 'Activity summary is currently disabled by a global switch.',
                    })}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
      <div className={styles.foot}>
        <Info size={14} theme='outline' strokeWidth={4} aria-hidden='true' />
        <span>
          {t('settings.sessionDisplayModeFooter', {
            defaultValue:
              'Switching takes effect immediately and is remembered. Activity summary only affects turns rendered afterwards; classic mode keeps the interface identical to the previous version.',
          })}
        </span>
      </div>
    </div>
  );
};

export default React.memo(SessionDisplayModeCards);
