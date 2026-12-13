/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { detectInlinePath } from '@/renderer/components/Markdown/inlinePathDetection';

/**
 * A-lite path segmentation for expanded tool output (BUG-108).
 *
 * Tool output is an opaque string displayed in a `<pre>`, so the only way to make
 * the paths inside it clickable is to scan the text. This stays deliberately
 * conservative — the same rules the inline-code path chip already uses:
 *   - absolute paths only (drive letter or `/`); relative paths need a workspace
 *     root and are not guessed here,
 *   - URLs (`https://`, `file://`) are never paths: the candidate must not be
 *     preceded by `:` and `detectInlinePath` rejects `://`,
 *   - `..` segments, globs and paths without an extension or trailing separator
 *     stay plain text.
 *
 * The scan is a pure function so it can be unit-tested and memoized by the
 * caller; rendering happens in `ToolOutputText`.
 */

/** Hard cap: larger outputs stay plain text instead of paying for a scan. */
export const TOOL_OUTPUT_SCAN_MAX_CHARS = 1_000_000;
/** Per-output chip cap; the remainder stays plain text. */
export const TOOL_OUTPUT_MAX_PATHS = 200;

export type ToolOutputSegment =
  | { kind: 'text'; text: string }
  | {
      kind: 'path';
      /** Text as it appeared in the output (may include a `:line[:column]` suffix). */
      text: string;
      /** Absolute file path without the line suffix. */
      path: string;
      line?: number;
      column?: number;
      isDirectory: boolean;
    };

export type ToolOutputScanResult = {
  text: string;
  segments: ToolOutputSegment[];
  /** True when a size/path cap was hit and part of the text stayed unsegmented. */
  skipped: boolean;
};

// A candidate must start at a path boundary: not inside a word, URL scheme, or
// another path segment. `[\\/]` after the drive letter is required, and a `/`
// start must not be the first half of `//` (protocol-relative / UNC).
const PATH_CANDIDATE_RE = /(?<![A-Za-z0-9_.\\/:-])(?:[A-Za-z]:[\\/]|\/(?!\/))[^\s"'`<>|?*\r\n]*/g;

// Sentence punctuation glued to a path in logs/prose. `:` is stripped too, so a
// trailing `path:` does not keep the colon in the chip.
const TRAILING_PUNCTUATION_RE = /[.,;:!?)\]}"']+$/;

// `path:145` / `path:145:7` — non-greedy so the first `:<digits>` wins and the
// remainder can still be a column. A Windows drive `C:` is followed by `/`, so
// it cannot match this shape.
const LINE_SUFFIX_RE = /^(.*?)(?::(\d+))(?::(\d+))?$/;

type ParsedCandidate = {
  path: string;
  line?: number;
  column?: number;
  isDirectory: boolean;
};

const parseCandidate = (candidate: string): ParsedCandidate | null => {
  const lineMatch = LINE_SUFFIX_RE.exec(candidate);
  const filePath = lineMatch ? lineMatch[1] : candidate;
  const match = detectInlinePath(filePath);
  if (!match || match.kind !== 'absolute') return null;

  return {
    path: match.raw,
    line: lineMatch ? Number(lineMatch[2]) : undefined,
    column: lineMatch?.[3] == null ? undefined : Number(lineMatch[3]),
    isDirectory: match.isDirectory,
  };
};

export function scanToolOutputPaths(text: string): ToolOutputScanResult {
  if (!text) return { text, segments: [], skipped: false };
  if (text.length > TOOL_OUTPUT_SCAN_MAX_CHARS) {
    return { text, segments: [{ kind: 'text', text }], skipped: true };
  }

  const segments: ToolOutputSegment[] = [];
  let cursor = 0;
  let pathCount = 0;
  let skipped = false;

  PATH_CANDIDATE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PATH_CANDIDATE_RE.exec(text))) {
    if (pathCount >= TOOL_OUTPUT_MAX_PATHS) {
      skipped = true;
      break;
    }

    // The chip text keeps a `:line[:column]` suffix; punctuation that follows it
    // belongs to the surrounding text.
    const cleaned = match[0].replace(TRAILING_PUNCTUATION_RE, '');
    if (!cleaned) continue;

    const parsed = parseCandidate(cleaned);
    if (!parsed) continue;

    if (match.index > cursor) {
      segments.push({ kind: 'text', text: text.slice(cursor, match.index) });
    }
    segments.push({ kind: 'path', text: cleaned, ...parsed });
    cursor = match.index + cleaned.length;
    pathCount += 1;
  }

  if (cursor < text.length) {
    segments.push({ kind: 'text', text: text.slice(cursor) });
  }
  if (segments.length === 0) {
    segments.push({ kind: 'text', text });
  }

  return { text, segments, skipped };
}
