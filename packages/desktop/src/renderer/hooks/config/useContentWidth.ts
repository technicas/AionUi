/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { configService } from '@/common/config/configService';
import { useConfig } from '@/renderer/hooks/config/useConfig';
import { useCallback } from 'react';

export const CONTENT_WIDTH_OPTIONS = ['narrow', 'medium', 'wide', 'full'] as const;
export type ContentWidth = (typeof CONTENT_WIDTH_OPTIONS)[number];
export const DEFAULT_CONTENT_WIDTH: ContentWidth = 'medium';

export const CONTENT_WIDTH_CONFIG_KEY = 'chat.contentWidth' as const;
/** @deprecated fork.80 legacy key (`team.contentWidth`): read-only compatibility; writes always use the new key. */
export const LEGACY_CONTENT_WIDTH_CONFIG_KEY = 'team.contentWidth' as const;

export const CONTENT_WIDTH_PX: Record<Exclude<ContentWidth, 'full'>, number> = {
  narrow: 720,
  medium: 960,
  wide: 1200,
};

const isContentWidth = (value: unknown): value is ContentWidth => CONTENT_WIDTH_OPTIONS.includes(value as ContentWidth);

/** Anything else (missing, stale, corrupted) falls back to the default (`medium`). */
export const normalizeContentWidth = (value: unknown): ContentWidth =>
  isContentWidth(value) ? value : DEFAULT_CONTENT_WIDTH;

/** Max width in px for a tier; `null` means unlimited (`full`). */
export const contentWidthMaxWidth = (width: ContentWidth): number | null =>
  width === 'full' ? null : CONTENT_WIDTH_PX[width];

/** New key wins; falls back to the legacy fork.80 key, then to `medium`. */
export const resolveContentWidth = (stored: unknown, legacy?: unknown): ContentWidth =>
  isContentWidth(stored) ? stored : isContentWidth(legacy) ? legacy : DEFAULT_CONTENT_WIDTH;

export const useContentWidth = (): [ContentWidth, (width: ContentWidth) => void] => {
  const [stored, setStored] = useConfig(CONTENT_WIDTH_CONFIG_KEY);
  const [legacy] = useConfig(LEGACY_CONTENT_WIDTH_CONFIG_KEY);

  const setWidth = useCallback(
    (width: ContentWidth) => {
      void setStored(width).catch(() => {
        // Persisting failed; keep the value in memory so the view still updates.
        configService.setLocal(CONTENT_WIDTH_CONFIG_KEY, width);
      });
    },
    [setStored]
  );

  return [resolveContentWidth(stored, legacy), setWidth];
};
