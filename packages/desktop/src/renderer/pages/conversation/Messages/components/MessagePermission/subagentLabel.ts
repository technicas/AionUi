/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type ParsedSubagentLabel = {
  /** Name between `[subagent ` and the first `]` (trimmed; empty name is a parse failure). */
  name: string;
  /** Description body with the prefix removed (empty body → ''). */
  body: string;
};

const SUBAGENT_PREFIX = '[subagent ';

/**
 * Parse the `[subagent <name>] ` prefix added by aionrs `SubagentOriginEmitter`
 * (same rule as AionCore `subagent_label`: `[subagent ` up to the first `]`).
 * Returns null on malformed input so callers keep the plain card unchanged.
 */
export function parseSubagentLabel(description: string | undefined | null): ParsedSubagentLabel | null {
  if (typeof description !== 'string' || !description.startsWith(SUBAGENT_PREFIX)) return null;
  const rest = description.slice(SUBAGENT_PREFIX.length);
  const close = rest.indexOf(']');
  if (close <= 0) return null;
  const name = rest.slice(0, close).trim();
  if (!name) return null;
  const after = rest.slice(close + 1);
  const body = after.startsWith(' ') ? after.slice(1) : after;
  return { name, body };
}
