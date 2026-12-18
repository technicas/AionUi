/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { nextHorizontalScroll, normalizeWheelDeltaY } from '@/renderer/pages/team/components/teamTabScroll';

describe('teamTabScroll (BUG-170 / P5-901)', () => {
  it('normalizes wheel deltaMode (pixel / line / page)', () => {
    expect(normalizeWheelDeltaY(120, 0, 300)).toBe(120);
    expect(normalizeWheelDeltaY(3, 1, 300)).toBe(48);
    expect(normalizeWheelDeltaY(1, 2, 300)).toBe(300);
    expect(normalizeWheelDeltaY(1, undefined, 300)).toBe(1);
  });

  it('converts vertical wheel to horizontal scroll in LTR', () => {
    expect(nextHorizontalScroll({ scrollLeft: 0, max: 600, deltaY: 120, deltaX: 0 })).toBe(120);
    expect(nextHorizontalScroll({ scrollLeft: 550, max: 600, deltaY: 120, deltaX: 0 })).toBe(600);
    expect(nextHorizontalScroll({ scrollLeft: 100, max: 600, deltaY: -150, deltaX: 0 })).toBe(0);
  });

  it('hands back to the page at either directional end in LTR', () => {
    expect(nextHorizontalScroll({ scrollLeft: 600, max: 600, deltaY: 120, deltaX: 0 })).toBeNull();
    expect(nextHorizontalScroll({ scrollLeft: 0, max: 600, deltaY: -120, deltaX: 0 })).toBeNull();
  });

  it('ignores native horizontal gestures, zero deltas and non-overflowing lists', () => {
    expect(nextHorizontalScroll({ scrollLeft: 100, max: 600, deltaY: 10, deltaX: 80 })).toBeNull();
    expect(nextHorizontalScroll({ scrollLeft: 100, max: 600, deltaY: 80, deltaX: 80 })).toBeNull();
    expect(nextHorizontalScroll({ scrollLeft: 100, max: 600, deltaY: 0, deltaX: 0 })).toBeNull();
    expect(nextHorizontalScroll({ scrollLeft: 0, max: 0, deltaY: 120, deltaX: 0 })).toBeNull();
    expect(nextHorizontalScroll({ scrollLeft: 0, max: 1, deltaY: 120, deltaX: 0 })).toBeNull();
  });

  it('scrolls negatively in RTL and hands back at the RTL ends', () => {
    expect(nextHorizontalScroll({ scrollLeft: 0, max: 600, deltaY: 120, deltaX: 0, rtl: true })).toBe(-120);
    expect(nextHorizontalScroll({ scrollLeft: -550, max: 600, deltaY: 120, deltaX: 0, rtl: true })).toBe(-600);
    expect(nextHorizontalScroll({ scrollLeft: -600, max: 600, deltaY: 120, deltaX: 0, rtl: true })).toBeNull();
    expect(nextHorizontalScroll({ scrollLeft: -200, max: 600, deltaY: -120, deltaX: 0, rtl: true })).toBe(-80);
    expect(nextHorizontalScroll({ scrollLeft: 0, max: 600, deltaY: -120, deltaX: 0, rtl: true })).toBeNull();
  });

  it('normalizes line/page deltaMode before stepping', () => {
    expect(nextHorizontalScroll({ scrollLeft: 0, max: 600, deltaY: 2, deltaX: 0, deltaMode: 1 })).toBe(32);
    expect(
      nextHorizontalScroll({ scrollLeft: 0, max: 600, deltaY: 1, deltaX: 0, deltaMode: 2, clientHeight: 200 })
    ).toBe(200);
  });
});
