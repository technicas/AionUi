/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Conservative recogniser for file paths written inside an inline code span.
 *
 * Only inline code is scanned (never prose), and even there a candidate must be
 * unambiguous: an absolute path with an extension or a trailing separator, or a
 * repository-relative path under a known top-level directory. A bare file name,
 * a slash-free word, a URL, a glob, or anything with `..` is rejected — those
 * appear constantly in normal answers and turning them into clickable targets
 * would be worse than leaving a path inert.
 */

export type InlinePathMatch = {
  /** The trimmed text exactly as it appeared inside the code span. */
  raw: string;
  kind: 'absolute' | 'relative';
  /** Trailing separator, i.e. the path points at a directory. */
  isDirectory: boolean;
};

/** Top-level directories that make a relative path recognisable as repo-relative. */
const KNOWN_RELATIVE_ROOTS = new Set(['docs', 'packages', 'scripts', 'resources', 'tests', 'src']);

/** `.md`, `.tar.gz`, `.d.ts` — 1–12 chars after the final dot. */
const HAS_EXTENSION = /\.[A-Za-z0-9][A-Za-z0-9_-]{0,11}$/;

const WINDOWS_ABSOLUTE = /^[A-Za-z]:[\\/]/;
const POSIX_ABSOLUTE = /^\//;

export const detectInlinePath = (text: string): InlinePathMatch | null => {
  const raw = text.trim();
  if (!raw || raw.length > 512) return null;
  // Multi-line code is a block, not a path. Control characters never belong in one.
  if (/[\r\n\t]/.test(raw)) return null;
  // URLs and pseudo-URLs (`https://`, `file://`, `vscode://`) are not local paths.
  if (/:\/\//.test(raw)) return null;
  // Shell globs / placeholders / angle-bracket templates.
  if (/[<>{}*?|"]/.test(raw)) return null;
  // Never leave the workspace through a traversal segment.
  if (/(^|[\\/])\.\.([\\/]|$)/.test(raw)) return null;

  const isDirectory = /[\\/]$/.test(raw);
  if (!isDirectory && !HAS_EXTENSION.test(raw)) return null;

  if (WINDOWS_ABSOLUTE.test(raw) || POSIX_ABSOLUTE.test(raw)) {
    return { raw, kind: 'absolute', isDirectory };
  }

  const normalized = raw.replace(/\\/g, '/');
  const [first] = normalized.split('/');
  if (!KNOWN_RELATIVE_ROOTS.has(first) || !normalized.includes('/')) return null;

  return { raw, kind: 'relative', isDirectory };
};

/**
 * Absolute path to preview / reveal, or `null` when a relative path has no
 * workspace to resolve against. Absolute paths are passed through unchanged —
 * the backend canonicalises them when revealing.
 */
export const resolveInlinePath = (match: InlinePathMatch, workspace?: string): string | null => {
  if (match.kind === 'absolute') return match.raw;
  if (!workspace) return null;
  const base = workspace.replace(/[\\/]+$/, '');
  if (!base) return null;
  const relative = match.raw.replace(/^[\\/]+/, '');
  return `${base}/${relative}`;
};
