import { describe, expect, it } from 'vitest';
import {
  normalizeTeamAutoContinueEnabled,
  normalizeTeamAutoContinueMaxNoProgress,
  normalizeTeamAutoContinueMaxTurns,
  normalizeTeamAutoContinueMaxWallClockHours,
  TEAM_AUTO_CONTINUE_DEFAULTS,
  TEAM_AUTO_CONTINUE_KEYS,
  TEAM_AUTO_CONTINUE_RANGES,
} from '@/renderer/pages/team/hooks/useTeamAutoContinueConfig';

describe('team auto-continue config normalizers', () => {
  it('exposes the four client settings keys and defaults from the contract', () => {
    expect(TEAM_AUTO_CONTINUE_KEYS).toEqual({
      enabled: 'team.autoContinue.enabled',
      maxTurns: 'team.autoContinue.maxTurns',
      maxWallClockHours: 'team.autoContinue.maxWallClockHours',
      maxNoProgress: 'team.autoContinue.maxNoProgress',
    });
    expect(TEAM_AUTO_CONTINUE_DEFAULTS).toEqual({
      enabled: true,
      maxTurns: 50,
      maxWallClockHours: 4,
      maxNoProgress: 3,
    });
    expect(TEAM_AUTO_CONTINUE_RANGES).toEqual({
      maxTurns: { min: 1, max: 500, step: 5 },
      maxWallClockHours: { min: 1, max: 72, step: 1 },
      maxNoProgress: { min: 1, max: 20, step: 1 },
    });
  });

  it('enabled normalizer: only booleans pass, everything else falls back to true', () => {
    expect(normalizeTeamAutoContinueEnabled(true)).toBe(true);
    expect(normalizeTeamAutoContinueEnabled(false)).toBe(false);
    expect(normalizeTeamAutoContinueEnabled(undefined)).toBe(true);
    expect(normalizeTeamAutoContinueEnabled(null)).toBe(true);
    expect(normalizeTeamAutoContinueEnabled('false')).toBe(true);
    expect(normalizeTeamAutoContinueEnabled(0)).toBe(true);
  });

  it.each([
    [undefined, 50],
    [null, 1],
    ['', 1],
    ['abc', 50],
    [Number.NaN, 50],
    [Infinity, 50],
    [0, 1],
    [-5, 1],
    [1, 1],
    [50, 50],
    [500, 500],
    [999, 500],
    [50.4, 50],
    [50.6, 51],
    ['80', 80],
  ])('maxTurns normalizer: %o → %o', (input, expected) => {
    expect(normalizeTeamAutoContinueMaxTurns(input)).toBe(expected);
  });

  it.each([
    [undefined, 4],
    [Number.NaN, 4],
    ['', 1],
    [0, 1],
    [-1, 1],
    [4, 4],
    [72, 72],
    [73, 72],
    [4.5, 5],
    [1.2, 1],
    ['24', 24],
  ])('maxWallClockHours normalizer: %o → %o', (input, expected) => {
    expect(normalizeTeamAutoContinueMaxWallClockHours(input)).toBe(expected);
  });

  it.each([
    [undefined, 3],
    [Number.NaN, 3],
    ['x', 3],
    [0, 1],
    [-2, 1],
    [3, 3],
    [20, 20],
    [25, 20],
    [2.5, 3],
    ['7', 7],
  ])('maxNoProgress normalizer: %o → %o', (input, expected) => {
    expect(normalizeTeamAutoContinueMaxNoProgress(input)).toBe(expected);
  });
});
