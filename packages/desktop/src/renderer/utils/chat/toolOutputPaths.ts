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
// another path segment. Two shapes:
//
// - Windows (drive letter): the body may contain spaces (`C:\Program Files\...`)
//   so it is matched lazily and accepted only when it ends with a known
//   extension or a trailing separator followed by a boundary. The body is
//   capped at 260 chars (Windows MAX_PATH) so a pathological line cannot make
//   the lazy scan quadratic.
// - POSIX (`/...`): whitespace-free only. Allowing spaces here would let prose
//   between two absolute paths be swallowed (`/dir and see /x/y.md`).
//
// `:` is excluded from both bodies: a trailing `:145` suffix is consumed
// separately, and excluding it stops one candidate from swallowing the next
// `C:\` path on the same line.
const PATH_CANDIDATE_RE =
  /(?<![A-Za-z0-9_.\\/:-])(?:[A-Za-z]:[\\/][^\r\n:"'`<>|?*]{0,260}?(?:\.[A-Za-z0-9][A-Za-z0-9_-]{0,11}|[\\/])(?=[\s,;:!?)\]}>"']|$|\.(?=[\s,;:!?)\]}>"']|$))|\/(?!\/)[^\s:"'`<>|?*]*)/g;

// Sentence punctuation glued to a path in logs/prose. The regex already stops
// before it in most cases; this is a safety net for the `.` sentence case.
const TRAILING_PUNCTUATION_RE = /[.,;:!?)\]}"']+$/;

// `:145` / `:145:7` immediately after the path. Consumed separately because `:`
// is not allowed inside the candidate.
const LINE_SUFFIX_ONLY_RE = /^:(\d+)(?::(\d+))?/;

type ParsedCandidate = {
  path: string;
  isDirectory: boolean;
};

const parseCandidate = (candidate: string): ParsedCandidate | null => {
  // Spaces are only accepted inside a path segment that is followed by a later
  // separator (`Program Files\Git`, `My Docs\a.md`). This is what keeps prose
  // from being swallowed: `C:\temp and config.json` has no separator after its
  // last space and stays text. A spaced *final* filename (`...\my file.txt`) is
  // deliberately not supported yet.
  const lastWhitespace = candidate.search(/\s\S*$/);
  if (lastWhitespace >= 0 && !/[\\/]/.test(candidate.slice(lastWhitespace + 1))) return null;

  const match = detectInlinePath(candidate);
  if (!match || match.kind !== 'absolute') return null;
  return { path: match.raw, isDirectory: match.isDirectory };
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

    const cleaned = match[0].replace(TRAILING_PUNCTUATION_RE, '');
    if (!cleaned) continue;

    const parsed = parseCandidate(cleaned);
    if (!parsed) continue;

    const pathEnd = match.index + cleaned.length;
    const lineMatch = LINE_SUFFIX_ONLY_RE.exec(text.slice(pathEnd));
    const line = lineMatch ? Number(lineMatch[1]) : undefined;
    const column = lineMatch?.[2] == null ? undefined : Number(lineMatch[2]);
    const suffix = lineMatch?.[0] ?? '';

    if (match.index > cursor) {
      segments.push({ kind: 'text', text: text.slice(cursor, match.index) });
    }
    segments.push({ kind: 'path', text: `${cleaned}${suffix}`, line, column, ...parsed });
    cursor = pathEnd + suffix.length;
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
