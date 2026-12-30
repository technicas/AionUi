/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { createContext } from 'react';

/** Reports the row header element whose expand/collapse gesture should stay anchored in view. */
export type TurnActivityScrollAnchorCapture = (element: HTMLElement | null) => void;

/**
 * Reports whether the outer message list is currently pinned to the bottom and
 * can scroll it there. Provided by MessageList so expanding a turn activity
 * panel while the reader is already at the bottom follows the panel's latest
 * rows (BUG-220); unpinned readers keep the BUG-160 anchor instead.
 */
export type TurnActivityOuterScroll = {
  isPinnedToBottom: () => boolean;
  scrollToBottom: (behavior?: ScrollBehavior) => void;
};

/**
 * Provided by MessageList (outer list) so a row toggle can anchor the clicked
 * row before its height changes.
 */
export const TurnActivityScrollAnchorContext = createContext<TurnActivityScrollAnchorCapture | null>(null);

/** Provided by MessageList alongside the anchor context; optional for standalone panels. */
export const TurnActivityOuterScrollContext = createContext<TurnActivityOuterScroll | null>(null);
