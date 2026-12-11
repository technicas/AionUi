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

// ---------------------------------------------------------------------------
// Project-relative form — for the inline path context menu's "copy relative path".
// ---------------------------------------------------------------------------

/** A Windows-shaped path (drive letter, or backslashes) — decided from the string, not the host OS. */
const isWindowsShapedPath = (value: string): boolean => /^[a-zA-Z]:[\\/]/.test(value) || value.includes('\\');

/**
 * Express an absolute path relative to a project root, using `/` separators.
 *
 * Returns `undefined` when the path is not inside the root (a shared prefix that
 * does not land on a separator is not containment), and `.` when it IS the root
 * itself — mirroring the Explorer's copy-relative-path behaviour. Windows paths
 * compare case-insensitively because the two strings often come from different
 * sources; POSIX paths do not, where case is meaningful.
 */
export const toProjectRelative = (absolute: string, root?: string): string | undefined => {
  const base = root?.trim().replace(/[\\/]+$/, '');
  if (!base) return undefined;

  const fold = (value: string): string => (isWindowsShapedPath(absolute) ? value.toLowerCase() : value);
  if (!fold(absolute).startsWith(fold(base))) return undefined;

  const rest = absolute.slice(base.length);
  if (rest === '') return '.';
  if (!/^[\\/]/.test(rest)) return undefined;

  const relative = rest
    .replace(/^[\\/]+/, '')
    .replace(/\\/g, '/')
    .replace(/\/+$/, '');
  return relative || '.';
};

// ---------------------------------------------------------------------------
// URLs in inline code — separate recogniser, never mixed with file paths.
// ---------------------------------------------------------------------------

/** Absolute http(s) URL, no whitespace or markup characters. */
const INLINE_URL = /^https?:\/\/[^\s<>"'`]+$/i;

export const detectInlineUrl = (text: string): string | null => {
  const raw = text.trim();
  if (!raw || raw.length > 2048) return null;
  if (!INLINE_URL.test(raw)) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  } catch {
    return null;
  }
  return raw;
};

// ---------------------------------------------------------------------------
// Bare file names (`package.json`, `index.php`) — located at click time only.
// ---------------------------------------------------------------------------

/** One path segment with a letter-led extension; no separators, whitespace or globs. */
const BARE_FILENAME = /^[^.\s/\\][^\s/\\]*\.[A-Za-z][A-Za-z0-9_-]{0,11}$/;
/** `v2.2.2`, `1.5`, `2024.12` — versions, not files. */
const VERSION_LIKE = /^v?\d+(?:\.\d+)+$/i;

/**
 * Extensions a bare name may carry.
 *
 * Deliberately an allowlist rather than "anything after a dot": inline code is
 * full of `console.log`, `Array.prototype` and `event.target`, and every one of
 * those would otherwise become a clickable "file". Only extensions that
 * plausibly name a real file are accepted, and ambiguous ones (`log`, `map`,
 * method-like words) are left out on purpose.
 */
const BARE_FILENAME_EXTENSIONS = new Set([
  'bat',
  'c',
  'cfg',
  'conf',
  'cpp',
  'css',
  'csv',
  'diff',
  'doc',
  'docm',
  'docx',
  'env',
  'go',
  'gif',
  'h',
  'heic',
  'html',
  'htm',
  'ico',
  'ini',
  'java',
  'jpeg',
  'jpg',
  'js',
  'json',
  'jsx',
  'lock',
  'md',
  'markdown',
  'odp',
  'ods',
  'odt',
  'pdf',
  'php',
  'patch',
  'png',
  'ppt',
  'pptm',
  'pptx',
  'ps1',
  'py',
  'rb',
  'rs',
  'scss',
  'sh',
  'sql',
  'svelte',
  'svg',
  'toml',
  'ts',
  'tsx',
  'txt',
  'vue',
  'webp',
  'xls',
  'xlsx',
  'xml',
  'yaml',
  'yml',
  'zip',
]);

/**
 * A bare file name has no directory of its own, so it is only actionable if one
 * of the candidate roots actually contains it. That decision is made when the
 * user clicks — at render time every unknown token would otherwise have to be
 * checked, and a miss must stay silent rather than becoming an error.
 */
export const detectBareFilename = (text: string): { raw: string } | null => {
  const raw = text.trim();
  if (!raw || raw.length > 255) return null;
  if (VERSION_LIKE.test(raw)) return null;
  if (/[<>{}*?|"]/.test(raw)) return null;
  if (!BARE_FILENAME.test(raw)) return null;
  const extension = raw.slice(raw.lastIndexOf('.') + 1).toLowerCase();
  if (!BARE_FILENAME_EXTENSIONS.has(extension)) return null;
  return { raw };
};

export const buildBareFilenameCandidates = (raw: string, workspace: string): string[] => {
  const base = workspace.replace(/[\\/]+$/, '');
  if (!base) return [];
  return [`${base}/${raw}`, ...SUBREPO_ROOTS.map((root) => `${base}/${root}/${raw}`)];
};

/**
 * Locate a bare file name under the candidate roots.
 *
 * Without a probe (WebUI) nothing can be verified, so the file stays inert —
 * unlike a relative path there is no meaningful single candidate to fall back to.
 */
export const resolveBareFilenameAsync = async (
  raw: string,
  workspace?: string,
  probe?: PathExistsProbe
): Promise<InlinePathResolution> => {
  if (!workspace) return { path: null, attempted: [] };
  const candidates = buildBareFilenameCandidates(raw, workspace);
  if (candidates.length === 0) return { path: null, attempted: [] };
  if (!probe) return { path: null, attempted: candidates };

  const attempted: string[] = [];
  for (const candidate of candidates) {
    attempted.push(candidate);
    // eslint-disable-next-line no-await-in-loop
    if (await probe(candidate)) return { path: candidate, attempted };
  }
  return { path: null, attempted };
};
