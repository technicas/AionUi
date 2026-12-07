/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Horizontal delta to bring one column fully into view.
 *
 * `scrollIntoView({inline: 'start'})` always aligned the target to the start
 * edge, which scrolls *right* even when the previous column was already on
 * screen — the left arrow therefore animated right. Computing the minimal
 * delta from the two rects keeps the direction faithful: negative for a column
 * clipped on the left, positive for one clipped on the right, zero when it is
 * already fully visible (nothing to animate).
 */
export const computeColumnScrollDelta = ({
  elementLeft,
  elementRight,
  viewLeft,
  viewRight,
}: {
  elementLeft: number;
  elementRight: number;
  viewLeft: number;
  viewRight: number;
}): number => {
  if (elementLeft < viewLeft) return elementLeft - viewLeft;
  if (elementRight > viewRight) return elementRight - viewRight;
  return 0;
};
