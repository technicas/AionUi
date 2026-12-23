/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { configService } from '@/common/config/configService';
import { useConfig } from '@/renderer/hooks/config/useConfig';
import { Message } from '@arco-design/web-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

/** REQ-055: `/api/settings/client` keys for team auto-continue (validated server-side). */
export const TEAM_AUTO_CONTINUE_KEYS = {
  enabled: 'team.autoContinue.enabled',
  maxTurns: 'team.autoContinue.maxTurns',
  maxWallClockHours: 'team.autoContinue.maxWallClockHours',
  maxNoProgress: 'team.autoContinue.maxNoProgress',
} as const;

export const TEAM_AUTO_CONTINUE_DEFAULTS = {
  enabled: true,
  maxTurns: 50,
  maxWallClockHours: 4,
  maxNoProgress: 3,
} as const;

export const TEAM_AUTO_CONTINUE_RANGES = {
  maxTurns: { min: 1, max: 500, step: 5 },
  maxWallClockHours: { min: 1, max: 72, step: 1 },
  maxNoProgress: { min: 1, max: 20, step: 1 },
} as const;

export const normalizeTeamAutoContinueEnabled = (value: unknown): boolean =>
  typeof value === 'boolean' ? value : TEAM_AUTO_CONTINUE_DEFAULTS.enabled;

export const normalizeTeamAutoContinueMaxTurns = (value: unknown): number => {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return TEAM_AUTO_CONTINUE_DEFAULTS.maxTurns;
  return Math.min(500, Math.max(1, n));
};

export const normalizeTeamAutoContinueMaxWallClockHours = (value: unknown): number => {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return TEAM_AUTO_CONTINUE_DEFAULTS.maxWallClockHours;
  return Math.min(72, Math.max(1, n)); // whole hours only
};

export const normalizeTeamAutoContinueMaxNoProgress = (value: unknown): number => {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return TEAM_AUTO_CONTINUE_DEFAULTS.maxNoProgress;
  return Math.min(20, Math.max(1, n));
};

export type TeamAutoContinueConfig = {
  enabled: boolean;
  maxTurns: number;
  maxWallClockHours: number;
  maxNoProgress: number;
};

/**
 * Read/write the four REQ-055 auto-continue settings. Values are normalized on
 * read (missing/corrupt falls back to the defaults). Writes go through
 * `configService.set` (`PUT /api/settings/client`); the cache only changes
 * after the backend accepts the value, so a rejected save (e.g. 400) leaves the
 * previous value on screen without any explicit rollback — we only surface the
 * error toast.
 */
export const useTeamAutoContinueConfig = () => {
  const { t } = useTranslation();
  const [storedEnabled] = useConfig(TEAM_AUTO_CONTINUE_KEYS.enabled);
  const [storedMaxTurns] = useConfig(TEAM_AUTO_CONTINUE_KEYS.maxTurns);
  const [storedMaxWallClockHours] = useConfig(TEAM_AUTO_CONTINUE_KEYS.maxWallClockHours);
  const [storedMaxNoProgress] = useConfig(TEAM_AUTO_CONTINUE_KEYS.maxNoProgress);

  const config: TeamAutoContinueConfig = {
    enabled: normalizeTeamAutoContinueEnabled(storedEnabled),
    maxTurns: normalizeTeamAutoContinueMaxTurns(storedMaxTurns),
    maxWallClockHours: normalizeTeamAutoContinueMaxWallClockHours(storedMaxWallClockHours),
    maxNoProgress: normalizeTeamAutoContinueMaxNoProgress(storedMaxNoProgress),
  };

  const saveSetting = useCallback(
    async (key: keyof typeof TEAM_AUTO_CONTINUE_KEYS, value: boolean | number): Promise<boolean> => {
      try {
        if (key === 'enabled') {
          await configService.set(TEAM_AUTO_CONTINUE_KEYS.enabled, value as boolean);
        } else if (key === 'maxTurns') {
          await configService.set(TEAM_AUTO_CONTINUE_KEYS.maxTurns, value as number);
        } else if (key === 'maxWallClockHours') {
          await configService.set(TEAM_AUTO_CONTINUE_KEYS.maxWallClockHours, value as number);
        } else {
          await configService.set(TEAM_AUTO_CONTINUE_KEYS.maxNoProgress, value as number);
        }
        return true;
      } catch (error) {
        console.warn('[Renderer:teamAutoContinueConfig] save_failed', { key, value, error });
        Message.error(t('settings.teamAutoContinueSaveFailed'));
        return false;
      }
    },
    [t]
  );

  const setEnabled = useCallback(
    (next: boolean) => {
      void saveSetting('enabled', normalizeTeamAutoContinueEnabled(next));
    },
    [saveSetting]
  );
  const setMaxTurns = useCallback(
    (next: number) => saveSetting('maxTurns', normalizeTeamAutoContinueMaxTurns(next)),
    [saveSetting]
  );
  const setMaxWallClockHours = useCallback(
    (next: number) => saveSetting('maxWallClockHours', normalizeTeamAutoContinueMaxWallClockHours(next)),
    [saveSetting]
  );
  const setMaxNoProgress = useCallback(
    (next: number) => saveSetting('maxNoProgress', normalizeTeamAutoContinueMaxNoProgress(next)),
    [saveSetting]
  );

  return {
    config,
    setEnabled,
    setMaxTurns,
    setMaxWallClockHours,
    setMaxNoProgress,
  };
};
