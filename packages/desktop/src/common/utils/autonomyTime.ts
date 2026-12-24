/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/** Time unit labels resolved through i18n (`*.unitHour / *.unitMinute`). */
export type TeamAutonomyTimeUnits = {
  hour: string;
  minute: string;
};

/**
 * Format a remaining-time duration in milliseconds:
 * `≤ 0` → `0分`; `< 60min` → `52分`; whole hours → `4小时`; otherwise `3小时 52分`.
 * Minutes round up so the last minute never shows `0分` early.
 * Returns `null` for missing/non-finite input (callers omit the detail).
 */
export const formatAutonomyRemainingMs = (
  remainingMs: number | null | undefined,
  units: TeamAutonomyTimeUnits
): string | null => {
  if (typeof remainingMs !== 'number' || !Number.isFinite(remainingMs)) return null;
  if (remainingMs <= 0) return `0${units.minute}`;
  const totalMinutes = Math.ceil(remainingMs / 60_000);
  if (totalMinutes < 60) return `${totalMinutes}${units.minute}`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (minutes === 0) return `${hours}${units.hour}`;
  return `${hours}${units.hour} ${minutes}${units.minute}`;
};

/**
 * Format an elapsed duration in milliseconds (whole minutes, floored):
 * `≤ 0` → `0分`; `< 60min` → `N分`; whole hours → `N小时`; otherwise `N小时 M分`.
 * Flooring avoids overstating elapsed time, while remaining time rounds up, so
 * `elapsed + remaining ≈ budget (±1 min)`. Returns `null` for invalid input.
 */
export const formatAutonomyElapsedMs = (
  elapsedMs: number | null | undefined,
  units: TeamAutonomyTimeUnits
): string | null => {
  if (typeof elapsedMs !== 'number' || !Number.isFinite(elapsedMs)) return null;
  if (elapsedMs <= 0) return `0${units.minute}`;
  const totalMinutes = Math.floor(elapsedMs / 60_000);
  if (totalMinutes < 60) return `${totalMinutes}${units.minute}`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (minutes === 0) return `${hours}${units.hour}`;
  return `${hours}${units.hour} ${minutes}${units.minute}`;
};

/** Format a whole-hour duration (used by stoppedMaxDuration and budget text). */
export const formatAutonomyHours = (hours: number | null | undefined, units: TeamAutonomyTimeUnits): string | null => {
  if (typeof hours !== 'number' || !Number.isFinite(hours)) return null;
  return `${hours}${units.hour}`;
};
