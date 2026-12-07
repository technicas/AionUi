/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { computeColumnScrollDelta } from '@/renderer/pages/team/utils/teamViewScroll';

const r = (left: number, right: number) => ({ elementLeft: left, elementRight: right });

describe('computeColumnScrollDelta', () => {
  it('scrolls left (negative) when the target column is clipped on the left', () => {
    expect(computeColumnScrollDelta({ ...r(100, 500), viewLeft: 300, viewRight: 1500 })).toBe(-200);
  });

  it('scrolls right (positive) when the target column is clipped on the right', () => {
    expect(computeColumnScrollDelta({ ...r(1300, 1700), viewLeft: 300, viewRight: 1500 })).toBe(200);
  });

  it('does nothing when the column is fully visible', () => {
    expect(computeColumnScrollDelta({ ...r(400, 800), viewLeft: 300, viewRight: 1500 })).toBe(0);
  });
});
