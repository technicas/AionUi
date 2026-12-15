/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import { useRealtimeConnectionPhase } from './useRealtimeConnectionPhase';
import type { NoticePhase } from './realtimeNoticeState';

const PHASE_KEYS: Record<Exclude<NoticePhase, 'hidden'>, string> = {
  reconnecting: 'team.realtime.reconnecting',
  disconnected: 'team.realtime.disconnected',
  recovered: 'team.realtime.recovered',
};

/**
 * Non-blocking status pill shown while the realtime socket is reconnecting or
 * unavailable, plus a short confirmation when it recovers. Positioned as a
 * fixed overlay below the titlebar so it never shifts layout or blocks input.
 */
const RealtimeConnectionNotice: React.FC = () => {
  const { t } = useTranslation();
  const phase = useRealtimeConnectionPhase();

  if (phase === 'hidden') return null;
  const recovered = phase === 'recovered';

  return (
    <div
      className='fixed left-1/2 z-30 -translate-x-1/2 pointer-events-none'
      style={{ top: 'calc(var(--titlebar-height, 48px) + 8px)' }}
      role='status'
      aria-live='polite'
    >
      <div
        className='flex items-center gap-6px rounded-full border border-solid px-12px py-6px text-12px shadow-sm'
        style={{
          background: 'var(--color-fill-2)',
          color: 'var(--text-secondary)',
          borderColor: recovered ? 'var(--success)' : 'var(--warning)',
        }}
      >
        <span
          className='inline-block size-6px rounded-full shrink-0'
          style={{ background: recovered ? 'var(--success)' : 'var(--warning)' }}
          aria-hidden='true'
        />
        <span>{t(PHASE_KEYS[phase])}</span>
      </div>
    </div>
  );
};

export default RealtimeConnectionNotice;
