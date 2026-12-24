import { describe, expect, it } from 'vitest';
import {
  formatNoticeDeadline,
  LONG_RUN_GUIDANCE_KIND,
  parseTeamLongRunGuidance,
} from '@/renderer/pages/conversation/Messages/utils/teamNotice';

const approvedRaw = () => ({
  kind: 'long_running_guidance',
  decision: 'approved',
  budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
  decided_at: 1_798_108_500_000,
  deadline_at: 1_798_122_900_000,
});

describe('parseTeamLongRunGuidance', () => {
  it('parses a valid approved payload and keeps the known fields', () => {
    expect(parseTeamLongRunGuidance(approvedRaw())).toEqual({
      kind: LONG_RUN_GUIDANCE_KIND,
      decision: 'approved',
      budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
      decided_at: 1_798_108_500_000,
      deadline_at: 1_798_122_900_000,
    });
  });

  it('parses a valid declined payload and ignores budget/deadline if present', () => {
    expect(
      parseTeamLongRunGuidance({
        kind: 'long_running_guidance',
        decision: 'declined',
        decided_at: 1_798_108_500_000,
        budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
        deadline_at: 1_798_122_900_000,
      })
    ).toEqual({
      kind: 'long_running_guidance',
      decision: 'declined',
      decided_at: 1_798_108_500_000,
    });
  });

  it('ignores unknown extra fields', () => {
    const parsed = parseTeamLongRunGuidance({ ...approvedRaw(), future_field: 'x' });
    expect(parsed?.decision).toBe('approved');
    expect(parsed && 'future_field' in parsed).toBe(false);
  });

  it.each([
    ['non-object', 'text'],
    ['null', null],
    ['missing kind', { decision: 'declined' }],
    ['unknown kind', { kind: 'future_notice', decision: 'approved' }],
    ['unknown decision', { kind: 'long_running_guidance', decision: 'maybe' }],
    ['approved without budget', { kind: 'long_running_guidance', decision: 'approved', deadline_at: 1 }],
    [
      'approved with non-object budget',
      { kind: 'long_running_guidance', decision: 'approved', budget: 'x', deadline_at: 1 },
    ],
    [
      'approved with non-number budget field',
      {
        kind: 'long_running_guidance',
        decision: 'approved',
        budget: { max_turns: '50', max_wall_clock_hours: 4, max_no_progress: 3 },
        deadline_at: 1,
      },
    ],
    [
      'approved with missing deadline',
      {
        kind: 'long_running_guidance',
        decision: 'approved',
        budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
      },
    ],
    [
      'approved with non-positive deadline',
      {
        kind: 'long_running_guidance',
        decision: 'approved',
        budget: { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 },
        deadline_at: 0,
      },
    ],
  ])('returns null for malformed payload: %s', (_label, raw) => {
    expect(parseTeamLongRunGuidance(raw)).toBeNull();
  });
});

describe('formatNoticeDeadline', () => {
  const nowSameYear = new Date(2026, 5, 1, 12, 0, 0).getTime();

  it('formats a same-year deadline as MM-DD HH:mm in local time', () => {
    const deadline = new Date(2026, 11, 24, 15, 0, 0).getTime();
    expect(formatNoticeDeadline(deadline, nowSameYear)).toBe('12-24 15:00');
  });

  it('includes the year when the deadline falls in another year', () => {
    const deadline = new Date(2027, 0, 1, 2, 0, 0).getTime();
    expect(formatNoticeDeadline(deadline, nowSameYear)).toBe('2027-01-01 02:00');
  });

  it('zero-pads month, day, hour and minute', () => {
    const deadline = new Date(2026, 0, 5, 9, 7, 0).getTime();
    expect(formatNoticeDeadline(deadline, nowSameYear)).toBe('01-05 09:07');
  });

  it.each([Number.NaN, 0, -1, Number.POSITIVE_INFINITY])('returns empty string for invalid input %s', (value) => {
    expect(formatNoticeDeadline(value, nowSameYear)).toBe('');
  });
});
