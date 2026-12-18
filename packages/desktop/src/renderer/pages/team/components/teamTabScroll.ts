/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type HorizontalWheelInput = {
  scrollLeft: number;
  /** Maximum scroll distance: scrollWidth - clientWidth. */
  max: number;
  deltaY: number;
  deltaX: number;
  deltaMode?: number;
  clientHeight?: number;
  rtl?: boolean;
};

/** Normalize a wheel delta to pixels (0 = pixel, 1 = line, 2 = page). */
export const normalizeWheelDeltaY = (
  deltaY: number,
  deltaMode: number | undefined,
  clientHeight: number | undefined
): number => {
  if (deltaMode === 1) return deltaY * 16;
  if (deltaMode === 2) return deltaY * (clientHeight && clientHeight > 0 ? clientHeight : 1);
  return deltaY;
};

/**
 * BUG-170 / P5-901: convert a vertical mouse-wheel scroll into a horizontal
 * scroll of the member tab list.
 *
 * Returns the next `scrollLeft`, or `null` when the event should not be
 * intercepted (no overflow, native horizontal gesture / Shift+wheel, at the
 * directional end so the page can take over, or a zero delta).
 *
 * Modern Chromium RTL reports `scrollLeft` from 0 (logical start) to `-max`
 * (logical end), hence the sign rules below.
 */
export const nextHorizontalScroll = ({
  scrollLeft,
  max,
  deltaY,
  deltaX,
  deltaMode,
  clientHeight,
  rtl = false,
}: HorizontalWheelInput): number | null => {
  if (!Number.isFinite(max) || max <= 1) return null;
  if (Math.abs(deltaY) <= Math.abs(deltaX)) return null;
  const dy = normalizeWheelDeltaY(deltaY, deltaMode, clientHeight);
  if (!Number.isFinite(dy) || dy === 0) return null;

  if (rtl) {
    const canMove = dy > 0 ? scrollLeft > -max + 0.5 : scrollLeft < -0.5;
    if (!canMove) return null;
    const next = scrollLeft - dy;
    return Math.min(0, Math.max(-max, next));
  }

  const canMove = dy > 0 ? scrollLeft < max - 0.5 : scrollLeft > 0.5;
  if (!canMove) return null;
  const next = scrollLeft + dy;
  return Math.min(max, Math.max(0, next));
};
