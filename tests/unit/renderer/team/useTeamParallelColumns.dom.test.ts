/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { storedRef, setMock, setLocalMock } = vi.hoisted(() => ({
  storedRef: { current: undefined as unknown },
  setMock: vi.fn(async () => undefined),
  setLocalMock: vi.fn(),
}));

vi.mock('@/renderer/hooks/config/useConfig', () => ({
  useConfig: () => [storedRef.current, setMock],
}));

vi.mock('@/common/config/configService', () => ({
  configService: { setLocal: setLocalMock },
}));

import {
  DEFAULT_TEAM_PARALLEL_COLUMNS,
  normalizeTeamParallelColumns,
  teamColumnBasisPercent,
  teamColumnStyle,
  useTeamParallelColumns,
} from '@/renderer/pages/team/hooks/useTeamParallelColumns';

beforeEach(() => {
  storedRef.current = undefined;
  setMock.mockClear();
  setLocalMock.mockClear();
});

describe('normalizeTeamParallelColumns', () => {
  it('accepts 2–5 and falls back to the default otherwise', () => {
    expect([2, 3, 4, 5].map(normalizeTeamParallelColumns)).toEqual([2, 3, 4, 5]);
    for (const bad of [undefined, null, 0, 1, 6, '4', 3.5]) {
      expect(normalizeTeamParallelColumns(bad)).toBe(DEFAULT_TEAM_PARALLEL_COLUMNS);
    }
  });
});

describe('teamColumnBasisPercent', () => {
  it('divides the viewport by the configured column count', () => {
    expect(teamColumnBasisPercent(2, 5)).toBe('50%');
    expect(teamColumnBasisPercent(4, 5)).toBe('25%');
    expect(teamColumnBasisPercent(5, 5)).toBe('20%');
    expect(teamColumnBasisPercent(3, 3)).toBe(`${100 / 3}%`);
  });

  it('shrinks the visible count when the team has fewer members', () => {
    expect(teamColumnBasisPercent(3, 2)).toBe('50%');
    expect(teamColumnBasisPercent(5, 1)).toBe('100%');
  });

  it('overflows the viewport once members exceed the configured column count', () => {
    const columns = 3;
    const members = 6;
    const basis = Number.parseFloat(teamColumnBasisPercent(columns, members));
    expect(basis * members).toBeGreaterThan(100);
    const fittingBasis = Number.parseFloat(teamColumnBasisPercent(columns, columns));
    expect(fittingBasis * columns).toBeCloseTo(100);
  });
});

describe('useTeamParallelColumns', () => {
  it('reads the stored value and falls back to 3 when unset', () => {
    storedRef.current = 4;
    expect(renderHook(() => useTeamParallelColumns()).result.current[0]).toBe(4);

    storedRef.current = undefined;
    expect(renderHook(() => useTeamParallelColumns()).result.current[0]).toBe(DEFAULT_TEAM_PARALLEL_COLUMNS);
  });

  it('persists changes and keeps them local when persistence fails', async () => {
    setMock.mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useTeamParallelColumns());

    result.current[1](5);
    await Promise.resolve();

    expect(setMock).toHaveBeenCalledWith(5);
    expect(setLocalMock).toHaveBeenCalledWith('team.parallelColumns', 5);
  });
});

describe('teamColumnStyle', () => {
  it('fills the viewport when there are no more members than columns', () => {
    const style = teamColumnStyle({ columns: 4, memberCount: 3, viewportWidth: 1200, isMobile: false });
    expect(style).toMatchObject({ flex: '1 1 0%', minWidth: 0 });
  });

  it('uses measured pixels so overflow is guaranteed when members exceed columns', () => {
    const style = teamColumnStyle({ columns: 3, memberCount: 6, viewportWidth: 1200, isMobile: false });
    expect(style).toMatchObject({
      flex: '0 0 400px',
      width: '400px',
      maxWidth: '400px',
      flexShrink: 0,
      minWidth: 0,
      boxSizing: 'border-box',
    });
    // 6 columns × 400px = 2400px of content in a 1200px scroller.
    expect(6 * 400).toBeGreaterThan(1200);
  });

  it('falls back to percentages before the first measurement', () => {
    const style = teamColumnStyle({ columns: 2, memberCount: 5, viewportWidth: 0, isMobile: false });
    expect(style).toMatchObject({ flex: '0 0 50%', width: '50%', flexShrink: 0 });
  });

  it('leaves mobile layout untouched', () => {
    expect(teamColumnStyle({ columns: 2, memberCount: 5, viewportWidth: 1200, isMobile: true })).toBeNull();
  });
});
