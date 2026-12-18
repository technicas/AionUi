/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * REQ-041: provider-level context window (`context_limit`) form helpers.
 *
 * Blank means "not set" — the field is omitted from create/update payloads so
 * the backend keeps NULL / its stored value. Never send 0 or null for a blank
 * input: AionCore only applies `context_limit` when `> 0` and its update API
 * cannot express an explicit NULL (Option<i64>).
 */

import type { IProvider } from '@/common/config/storage';

export const CONTEXT_LIMIT_MIN = 1_000;
export const CONTEXT_LIMIT_MAX = 10_000_000;

export type ContextLimitParseResult = { kind: 'empty' } | { kind: 'valid'; value: number } | { kind: 'invalid' };

export const parseContextLimitInput = (input: unknown): ContextLimitParseResult => {
  if (input === undefined || input === null) return { kind: 'empty' };
  if (typeof input === 'string' && input.trim() === '') return { kind: 'empty' };
  const value = typeof input === 'number' ? input : typeof input === 'string' ? Number(input.trim()) : Number.NaN;
  if (!Number.isFinite(value) || !Number.isInteger(value)) return { kind: 'invalid' };
  if (value < CONTEXT_LIMIT_MIN || value > CONTEXT_LIMIT_MAX) return { kind: 'invalid' };
  return { kind: 'valid', value };
};

export const isValidContextLimit = (input: unknown): boolean => parseContextLimitInput(input).kind === 'valid';

/**
 * Apply an optional context_limit from a form value onto a provider payload.
 * - valid integer → set `context_limit`
 * - empty / invalid → delete the key (omitted from JSON; create keeps NULL,
 *   update leaves the stored value untouched)
 */
export const withContextLimit = <T extends Pick<IProvider, 'context_limit'>>(provider: T, input: unknown): T => {
  const next = { ...provider };
  const parsed = parseContextLimitInput(input);
  if (parsed.kind === 'valid') {
    next.context_limit = parsed.value;
  } else {
    delete next.context_limit;
  }
  return next;
};

/**
 * The current update API cannot clear a stored context_limit (missing and null
 * both deserialize to None), so block clearing an existing positive value in
 * the edit form instead of silently keeping it.
 */
export const isBlockedContextLimitClear = (existingValue: number | undefined, input: unknown): boolean =>
  typeof existingValue === 'number' && existingValue > 0 && parseContextLimitInput(input).kind === 'empty';
