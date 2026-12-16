/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { createContext } from 'react';

/** Reports the row header element whose expand/collapse gesture should stay anchored in view. */
export type TurnActivityScrollAnchorCapture = (element: HTMLElement | null) => void;

/**
 * Provided by MessageList (outer list) and TurnActivityPanel (windowed inner list)
 * so a row toggle can anchor the clicked row before its height changes.
 */
export const TurnActivityScrollAnchorContext = createContext<TurnActivityScrollAnchorCapture | null>(null);
