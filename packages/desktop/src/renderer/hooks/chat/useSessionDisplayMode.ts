/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { configService } from '@/common/config/configService';
import { useConfig } from '@/renderer/hooks/config/useConfig';
import { useCallback } from 'react';

/**
 * Presentation mode for the conversation stream (REQ-037).
 *
 * - `classic` (default): existing thinking / tool / plan rendering, untouched.
 * - `activity`: TurnActivity header + panel, hiding the legacy rows it covers.
 */
export type SessionDisplayMode = 'classic' | 'activity';

export const DEFAULT_SESSION_DISPLAY_MODE: SessionDisplayMode = 'classic';

export const SESSION_DISPLAY_MODE_CONFIG_KEY = 'chat.sessionDisplayMode' as const;

/** Missing, stale, or corrupted values fall back to `classic`. */
export const normalizeSessionDisplayMode = (value: unknown): SessionDisplayMode =>
  value === 'activity' ? 'activity' : DEFAULT_SESSION_DISPLAY_MODE;

/**
 * Frontend kill switch. The backend feature flag stops generating/persisting
 * activities; when either side disables it, the UI must fall back to classic.
 */
export const isTurnActivityKillSwitchDisabled = (): boolean => {
  const globalFlag = (globalThis as { __AIONUI_TURN_ACTIVITY_DISABLED__?: boolean }).__AIONUI_TURN_ACTIVITY_DISABLED__;
  if (globalFlag === true) return true;
  const meta = import.meta as ImportMeta & { env?: Record<string, string | boolean | undefined> };
  const envValue = meta.env?.VITE_AIONUI_TURN_ACTIVITY;
  return envValue === '0' || envValue === false || envValue === 'false';
};

/**
 * Effective display mode: kill switch forces classic regardless of the stored
 * setting; otherwise the normalized persisted setting decides.
 */
export const resolveSessionDisplayMode = (
  mode: unknown,
  killSwitchDisabled: boolean = isTurnActivityKillSwitchDisabled()
): SessionDisplayMode => (killSwitchDisabled ? 'classic' : normalizeSessionDisplayMode(mode));

export const useSessionDisplayMode = (): [SessionDisplayMode, (mode: SessionDisplayMode) => void] => {
  const [stored, setStored] = useConfig(SESSION_DISPLAY_MODE_CONFIG_KEY);

  const setMode = useCallback(
    (mode: SessionDisplayMode) => {
      void setStored(mode).catch(() => {
        // Keep the choice in memory when persistence fails; the view still updates.
        configService.setLocal(SESSION_DISPLAY_MODE_CONFIG_KEY, mode);
      });
    },
    [setStored]
  );

  return [normalizeSessionDisplayMode(stored), setMode];
};
