/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { configService } from '@/common/config/configService';
import { useConfig } from '@/renderer/hooks/config/useConfig';
import type React from 'react';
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

/**
 * Inline style for one parallel column.
 *
 * - Members ≤ configured columns: `flex: 1 1 0` fills the viewport exactly.
 * - More members than columns: an explicit pixel width derived from the
 *   scroller's real `clientWidth`. Percentages were ambiguous here (they depend
 *   on how the nested flex chain resolves the container width), and the user's
 *   report was that the extra columns were clipped instead of scrolling. A
 *   pixel basis guarantees `columns * width > viewport`, so the existing
 *   `overflow-x: auto` container has something to scroll.
 * - Before the first measurement (and on mobile) the percentage fallback is
 *   kept so there is no layout flash.
 */
export const teamColumnStyle = ({
  columns,
  memberCount,
  viewportWidth,
  isMobile,
}: {
  columns: number;
  memberCount: number;
  viewportWidth: number;
  isMobile: boolean;
}): React.CSSProperties | null => {
  if (isMobile) return null;

  const visible = Math.max(1, Math.min(normalizeTeamParallelColumns(columns), Math.max(1, memberCount)));
  if (memberCount <= visible) {
    return { flex: '1 1 0%', minWidth: 0, scrollSnapAlign: 'start' };
  }

  if (viewportWidth > 0) {
    const widthPx = Math.floor(viewportWidth / visible);
    return {
      flex: `0 0 ${widthPx}px`,
      width: `${widthPx}px`,
      maxWidth: `${widthPx}px`,
      minWidth: 0,
      flexShrink: 0,
      boxSizing: 'border-box',
      scrollSnapAlign: 'start',
    };
  }

  const basis = `${100 / visible}%`;
  return {
    flex: `0 0 ${basis}`,
    width: basis,
    maxWidth: basis,
    minWidth: 0,
    flexShrink: 0,
    scrollSnapAlign: 'start',
  };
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
