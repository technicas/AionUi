/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { configService } from '@/common/config/configService';
import { useConfig } from '@/renderer/hooks/config/useConfig';
import { useCallback } from 'react';

export const TEAM_CONTENT_WIDTH_OPTIONS = ['narrow', 'medium', 'wide', 'full'] as const;
export type TeamContentWidth = (typeof TEAM_CONTENT_WIDTH_OPTIONS)[number];
export const DEFAULT_TEAM_CONTENT_WIDTH: TeamContentWidth = 'medium';

export const TEAM_CONTENT_WIDTH_PX: Record<Exclude<TeamContentWidth, 'full'>, number> = {
  narrow: 720,
  medium: 960,
  wide: 1200,
};

/** Anything else (missing, stale, corrupted) falls back to the default (`medium`). */
export const normalizeTeamContentWidth = (value: unknown): TeamContentWidth =>
  TEAM_CONTENT_WIDTH_OPTIONS.includes(value as TeamContentWidth)
    ? (value as TeamContentWidth)
    : DEFAULT_TEAM_CONTENT_WIDTH;

/** Max width in px for a tier; `null` means unlimited (`full`). */
export const teamContentWidthMaxWidth = (width: TeamContentWidth): number | null =>
  width === 'full' ? null : TEAM_CONTENT_WIDTH_PX[width];

export const useTeamContentWidth = (): [TeamContentWidth, (width: TeamContentWidth) => void] => {
  const [stored, setStored] = useConfig('team.contentWidth');

  const setWidth = useCallback(
    (width: TeamContentWidth) => {
      void setStored(width).catch(() => {
        // Persisting failed; keep the value in memory so the view still updates.
        configService.setLocal('team.contentWidth', width);
      });
    },
    [setStored]
  );

  return [normalizeTeamContentWidth(stored), setWidth];
};
