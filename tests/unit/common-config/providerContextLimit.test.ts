/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  CONTEXT_LIMIT_MAX,
  CONTEXT_LIMIT_MIN,
  isBlockedContextLimitClear,
  isValidContextLimit,
  parseContextLimitInput,
  withContextLimit,
} from '@/common/utils/providerContextLimit';

describe('providerContextLimit (REQ-041)', () => {
  it('parses blank inputs as empty', () => {
    expect(parseContextLimitInput(undefined)).toEqual({ kind: 'empty' });
    expect(parseContextLimitInput(null)).toEqual({ kind: 'empty' });
    expect(parseContextLimitInput('')).toEqual({ kind: 'empty' });
    expect(parseContextLimitInput('   ')).toEqual({ kind: 'empty' });
  });

  it('accepts integers within 1,000..10,000,000', () => {
    expect(CONTEXT_LIMIT_MIN).toBe(1_000);
    expect(CONTEXT_LIMIT_MAX).toBe(10_000_000);
    expect(parseContextLimitInput(1_000)).toEqual({ kind: 'valid', value: 1_000 });
    expect(parseContextLimitInput(1_000_000)).toEqual({ kind: 'valid', value: 1_000_000 });
    expect(parseContextLimitInput(10_000_000)).toEqual({ kind: 'valid', value: 10_000_000 });
    expect(parseContextLimitInput('1000000')).toEqual({ kind: 'valid', value: 1_000_000 });
    expect(parseContextLimitInput(' 200000 ')).toEqual({ kind: 'valid', value: 200_000 });
    expect(isValidContextLimit(1_000_000)).toBe(true);
  });

  it('rejects zero, negative, non-integer and out-of-range values', () => {
    for (const invalid of [0, -1, 999, 10_000_001, 1000.5, 'abc', Number.NaN, Number.POSITIVE_INFINITY, {}]) {
      expect(parseContextLimitInput(invalid), String(invalid)).toEqual({ kind: 'invalid' });
      expect(isValidContextLimit(invalid), String(invalid)).toBe(false);
    }
  });

  it('sets context_limit only for valid values and omits the key for blank/invalid (never 0 or null)', () => {
    expect(withContextLimit({}, 1_000_000)).toEqual({ context_limit: 1_000_000 });
    const blank = withContextLimit({ context_limit: 2_000_000 }, undefined);
    expect(blank).not.toHaveProperty('context_limit');
    expect(blank).toEqual({});
    const emptyString = withContextLimit({ context_limit: 2_000_000 }, '');
    expect(emptyString).not.toHaveProperty('context_limit');
    const invalid = withContextLimit({ context_limit: 2_000_000 }, 0);
    expect(invalid).not.toHaveProperty('context_limit');
    // Original payload is not mutated.
    const original = { context_limit: 1_000_000 };
    withContextLimit(original, undefined);
    expect(original.context_limit).toBe(1_000_000);
  });

  it('blocks clearing an existing positive context_limit only', () => {
    expect(isBlockedContextLimitClear(1_000_000, undefined)).toBe(true);
    expect(isBlockedContextLimitClear(1_000_000, '')).toBe(true);
    expect(isBlockedContextLimitClear(1_000_000, null)).toBe(true);
    expect(isBlockedContextLimitClear(1_000_000, 500_000)).toBe(false);
    expect(isBlockedContextLimitClear(undefined, undefined)).toBe(false);
    expect(isBlockedContextLimitClear(0, undefined)).toBe(false);
  });
});
