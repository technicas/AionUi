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

/** Sibling repository roots tried, in order, under a multi-repo workspace. */
const SUBREPO_ROOTS = ['AionUi', 'AionCore', 'aionrs'] as const;

/** Absolute-path existence probe; `false` on any failure so a probe never throws mid-resolution. */
export type PathExistsProbe = (path: string) => Promise<boolean>;

export type InlinePathResolution = {
  path: string | null;
  /** Every candidate consulted, in order — surfaced when nothing exists. */
  attempted: string[];
};

/**
 * Candidate absolute paths for a relative inline path, in priority order.
 *
 * The conversation workspace can be the parent of the repositories (`D:\AionUi`)
 * while the answer's path is repository-relative (`docs/...`), so the workspace
 * itself is tried first and then each sibling repository root. The first real
 * file wins; nothing is assumed from the path's shape.
 */
export const buildInlinePathCandidates = (match: InlinePathMatch, workspace: string): string[] => {
  const base = workspace.replace(/[\\/]+$/, '');
  const relative = match.raw.replace(/^[\\/]+/, '');
  if (!base) return [];
  return [`${base}/${relative}`, ...SUBREPO_ROOTS.map((root) => `${base}/${root}/${relative}`)];
};

/**
 * Resolve a relative path by probing candidates in order.
 *
 * On WebUI (no main process) no probe is passed: the workspace candidate is
 * returned unchanged to preserve the previous behaviour without a false error.
 * Absolute paths never touch the probe.
 */
export const resolveInlinePathAsync = async (
  match: InlinePathMatch,
  workspace?: string,
  probe?: PathExistsProbe
): Promise<InlinePathResolution> => {
  if (match.kind === 'absolute') return { path: match.raw, attempted: [] };
  if (!workspace) return { path: null, attempted: [] };

  const candidates = buildInlinePathCandidates(match, workspace);
  if (candidates.length === 0) return { path: null, attempted: [] };
  if (!probe) return { path: candidates[0], attempted: [candidates[0]] };

  const attempted: string[] = [];
  for (const candidate of candidates) {
    attempted.push(candidate);
    // Priority order is the contract: the first existing candidate wins, so
    // these probes are deliberately sequential (and stop early).
    // eslint-disable-next-line no-await-in-loop
    if (await probe(candidate)) return { path: candidate, attempted };
  }
  return { path: null, attempted };
};
