/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { configService } from '@/common/config/configService';
import { useConfig } from '@/renderer/hooks/config/useConfig';
import { useCallback } from 'react';

export const TEAM_PARALLEL_COLUMN_OPTIONS = [2, 3, 4, 5] as const;
export const DEFAULT_TEAM_PARALLEL_COLUMNS = 3;

export type TeamParallelColumns = (typeof TEAM_PARALLEL_COLUMN_OPTIONS)[number];

/** Anything else (missing, stale, corrupted) falls back to the default. */
export const normalizeTeamParallelColumns = (value: unknown): TeamParallelColumns => {
  return TEAM_PARALLEL_COLUMN_OPTIONS.includes(value as TeamParallelColumns)
    ? (value as TeamParallelColumns)
    : DEFAULT_TEAM_PARALLEL_COLUMNS;
};

/**
 * Width basis for one parallel column, as a percentage of the scroll container.
 *
 * Percentages make the layout follow the container's real width with no pixel
 * constants. With fewer members than the configured column count the existing
 * columns share the whole viewport (`min`); with more, the total exceeds 100% and
 * the existing horizontal scroll takes over.
 */
export const teamColumnBasisPercent = (columns: number, memberCount: number): string => {
  const visible = Math.max(1, Math.min(normalizeTeamParallelColumns(columns), Math.max(1, memberCount)));
  return `${100 / visible}%`;
};

export const useTeamParallelColumns = (): [TeamParallelColumns, (columns: TeamParallelColumns) => void] => {
  const [stored, setStored] = useConfig('team.parallelColumns');

  const setColumns = useCallback(
    (columns: TeamParallelColumns) => {
      void setStored(columns).catch(() => {
        // Persisting failed; keep the value in memory so the view still updates.
        configService.setLocal('team.parallelColumns', columns);
      });
    },
    [setStored]
  );

  return [normalizeTeamParallelColumns(stored), setColumns];
};
