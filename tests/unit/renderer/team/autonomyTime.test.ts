import { describe, expect, it } from 'vitest';
import { formatAutonomyElapsedMs, formatAutonomyRemainingMs } from '@/common/utils/autonomyTime';

const units = { hour: '小时', minute: '分' };

describe('formatAutonomyRemainingMs', () => {
  it('rounds minutes up so the last minute never shows 0 early', () => {
    expect(formatAutonomyRemainingMs(0, units)).toBe('0分');
    expect(formatAutonomyRemainingMs(-5_000, units)).toBe('0分');
    expect(formatAutonomyRemainingMs(1, units)).toBe('1分');
    expect(formatAutonomyRemainingMs(59_999, units)).toBe('1分');
    expect(formatAutonomyRemainingMs(60_000, units)).toBe('1分');
    expect(formatAutonomyRemainingMs(3_539_999, units)).toBe('59分');
    expect(formatAutonomyRemainingMs(3_600_000, units)).toBe('1小时');
    expect(formatAutonomyRemainingMs(3_660_000, units)).toBe('1小时 1分');
    expect(formatAutonomyRemainingMs(null, units)).toBeNull();
    expect(formatAutonomyRemainingMs(Number.NaN, units)).toBeNull();
  });
});

describe('formatAutonomyElapsedMs', () => {
  it('floors whole minutes so elapsed time is never overstated', () => {
    expect(formatAutonomyElapsedMs(null, units)).toBeNull();
    expect(formatAutonomyElapsedMs(undefined, units)).toBeNull();
    expect(formatAutonomyElapsedMs(Number.NaN, units)).toBeNull();
    expect(formatAutonomyElapsedMs(0, units)).toBe('0分');
    expect(formatAutonomyElapsedMs(-1_000, units)).toBe('0分');
    expect(formatAutonomyElapsedMs(59_999, units)).toBe('0分');
    expect(formatAutonomyElapsedMs(60_000, units)).toBe('1分');
    expect(formatAutonomyElapsedMs(3_599_999, units)).toBe('59分');
    expect(formatAutonomyElapsedMs(3_600_000, units)).toBe('1小时');
    expect(formatAutonomyElapsedMs(3_660_000, units)).toBe('1小时 1分');
  });

  it('keeps used + remaining within one minute of the budget', () => {
    const budgetMs = 4 * 3_600_000;
    const remainingMs = 3 * 3_600_000 + 52 * 60_000 + 8_000; // 3h52m8s left
    const usedMs = budgetMs - remainingMs;
    expect(formatAutonomyElapsedMs(usedMs, units)).toBe('7分');
    expect(formatAutonomyRemainingMs(remainingMs, units)).toBe('3小时 53分');
  });
});
