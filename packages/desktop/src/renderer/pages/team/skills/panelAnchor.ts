/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Pure anchored-popover placement shared by the skills popover and the skill
 * requests panel (same rule as TeamMembersPanel's updatePosition): RTL-aware
 * horizontal anchor, viewport clamping, flip above when below overflows.
 */

export type AnchorRectLike = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export type PanelSize = { width: number; height: number };
export type ViewportSize = { width: number; height: number };
export type PanelPosition = { left: number; top: number };

const EDGE_MARGIN = 8;
const ANCHOR_GAP = 6;
const FALLBACK_POSITION: PanelPosition = { left: 8, top: 60 };

export const computePanelPosition = (
  anchor: AnchorRectLike | null | undefined,
  panel: PanelSize,
  viewport: ViewportSize,
  rtl: boolean
): PanelPosition => {
  const vw = viewport.width > 0 ? viewport.width : 1024;
  const vh = viewport.height > 0 ? viewport.height : 768;
  const width = Math.min(panel.width, Math.max(0, vw - EDGE_MARGIN * 2));
  const height = Math.min(panel.height, Math.max(0, vh - EDGE_MARGIN * 2));
  if (!anchor) return FALLBACK_POSITION;
  const preferredLeft = rtl ? anchor.right - width : anchor.left;
  const maxLeft = Math.max(EDGE_MARGIN, vw - width - EDGE_MARGIN);
  const left = Math.min(Math.max(EDGE_MARGIN, preferredLeft), maxLeft);
  let top = anchor.bottom + ANCHOR_GAP;
  if (top + height > vh - EDGE_MARGIN) {
    top = Math.max(EDGE_MARGIN, anchor.top - ANCHOR_GAP - height);
  }
  return { left, top };
};
