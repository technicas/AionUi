/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type React from 'react';

import { joinPath } from '@/common/chat/chatLib';
import { diffColors } from '@/renderer/styles/colors';

/**
 * Format raw code string, attempting JSON pretty-print.
 * Falls back to stripped trailing newline if parsing fails.
 */
export const formatCode = (code: string): string => {
  const content = String(code).replace(/\n$/, '');
  try {
    return JSON.stringify(
      JSON.parse(content),
      (_key, value) => {
        return value;
      },
      2
    );
  } catch (_error) {
    return content;
  }
};

/**
 * Conditional render helper — returns trueComponent when condition is true,
 * falseComponent otherwise.
 */
export const logicRender = <T, F>(condition: boolean, trueComponent: T, falseComponent?: F): T | F => {
  return condition ? trueComponent : (falseComponent as F);
};

const safeDecodeURIComponent = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

export type LocalFileLinkReference = {
  filePath: string;
  rawReference: string;
  line?: number;
  column?: number;
  endLine?: number;
  /** Plain fragment such as `#bug-001`; mutually exclusive with line anchors. */
  anchor?: string;
};

type LocalFileLocation = {
  line?: number;
  column?: number;
  endLine?: number;
  anchor?: string;
  source?: 'hash' | 'colon';
};

type LocalFilePathCandidate = {
  filePath: string;
  hashLocation?: LocalFileLocation;
  hasInvalidHash?: boolean;
};

const parseHashLocation = (hash: string): LocalFileLocation | null => {
  const match = /^#L(\d+)(?:-L(\d+))?$/.exec(hash);
  if (!match) return null;

  const [, lineText, endLineText] = match;
  return {
    line: Number(lineText),
    endLine: endLineText == null ? undefined : Number(endLineText),
    source: 'hash',
  };
};

/**
 * Plain HTML anchors (`#bug-001`, `#section`) are standard Markdown/HTML targets,
 * not line references. Line-like fragments (`#L10-l20`, `#l10`) stay reserved so a
 * malformed line reference is not silently treated as an anchor.
 */
const parseHashAnchor = (hash: string): string | null => {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw || /^L\d/i.test(raw)) return null;
  return raw;
};

const parseHashTarget = (hash: string): LocalFileLocation | null => {
  const lineLocation = parseHashLocation(hash);
  if (lineLocation) return lineLocation;
  const anchor = parseHashAnchor(hash);
  return anchor ? { anchor, source: 'hash' } : null;
};

const splitHashLocation = (href: string): LocalFilePathCandidate => {
  const hashIndex = href.indexOf('#');
  if (hashIndex < 0) return { filePath: href };

  const hashLocation = parseHashTarget(href.slice(hashIndex));
  if (!hashLocation) {
    return {
      filePath: href.slice(0, hashIndex),
      hasInvalidHash: true,
    };
  }

  return {
    filePath: href.slice(0, hashIndex),
    hashLocation,
  };
};

const normalizeFilePath = (path: string): string => {
  return /^\/[A-Za-z]:[\\/]/.test(path) ? path.slice(1) : path;
};

const normalizeLocalFileHrefToPath = (href: string): LocalFilePathCandidate | null => {
  if (/^https?:\/\//i.test(href)) return null;

  if (/^file:/i.test(href)) {
    try {
      const url = new URL(href);
      const path = normalizeFilePath(safeDecodeURIComponent(url.pathname));
      const rawHash = safeDecodeURIComponent(url.hash);
      if (!rawHash) return { filePath: path };

      const hashLocation = parseHashTarget(rawHash);
      return hashLocation ? { filePath: path, hashLocation } : { filePath: path, hasInvalidHash: true };
    } catch {
      const stripped = href.replace(/^file:(?:\/\/)?/i, '');
      const candidate = splitHashLocation(stripped);
      return {
        ...candidate,
        filePath: normalizeFilePath(candidate.filePath),
      };
    }
  }

  const candidate = splitHashLocation(href);
  const path = candidate.filePath;

  if (/^[A-Za-z]:[\\/]/.test(path)) {
    return {
      ...candidate,
      filePath: path,
    };
  }

  if (/^\/[A-Za-z]:[\\/]/.test(path)) {
    return {
      ...candidate,
      filePath: path.slice(1),
    };
  }

  if (/^\/(Users|home|tmp|private|var|mnt|Volumes)\//.test(path)) return candidate;
  if (/^\/[^/?#]+\/.+\.[^/?#/.]+$/.test(path)) return candidate;

  return null;
};

const splitLocationSuffix = (filePath: string): Omit<LocalFileLinkReference, 'rawReference'> & LocalFileLocation => {
  const lineColumnMatch = /^(.*):(\d+):(\d+)$/.exec(filePath);
  if (lineColumnMatch) {
    const [, pathWithoutLocation, lineText, columnText] = lineColumnMatch;
    if (normalizeLocalFileHrefToPath(pathWithoutLocation)) {
      return {
        filePath: pathWithoutLocation,
        line: Number(lineText),
        column: Number(columnText),
        source: 'colon',
      };
    }
  }

  const lineMatch = /^(.*):(\d+)$/.exec(filePath);
  if (!lineMatch) return { filePath };

  const [, pathWithoutLocation, lineText] = lineMatch;
  if (!normalizeLocalFileHrefToPath(pathWithoutLocation)) return { filePath };

  return {
    filePath: pathWithoutLocation,
    line: Number(lineText),
    source: 'colon',
  };
};

const formatRawReference = (
  reference: Omit<LocalFileLinkReference, 'rawReference'>,
  source?: 'hash' | 'colon'
): string => {
  const anchorSuffix = reference.anchor ? `#${reference.anchor}` : '';
  if (reference.line == null) return `${reference.filePath}${anchorSuffix}`;

  if (source === 'hash') {
    return `${reference.filePath}#L${reference.line}${reference.endLine == null ? '' : `-L${reference.endLine}`}`;
  }

  return `${reference.filePath}:${reference.line}${reference.column == null ? '' : `:${reference.column}`}${anchorSuffix}`;
};

export const resolveLocalFileLinkReference = (
  rawHref: string,
  resolvedHref?: string
): LocalFileLinkReference | null => {
  const href = safeDecodeURIComponent((rawHref || resolvedHref || '').trim());
  if (!href) return null;

  const candidate = normalizeLocalFileHrefToPath(href);
  if (!candidate || candidate.hasInvalidHash) return null;

  const colonReference = splitLocationSuffix(candidate.filePath);
  const hashLocation = candidate.hashLocation;
  const reference =
    hashLocation == null
      ? colonReference
      : {
          ...colonReference,
          ...hashLocation,
          filePath: colonReference.filePath,
        };

  if (!normalizeLocalFileHrefToPath(reference.filePath)) return null;

  const source = hashLocation?.line == null ? colonReference.source : 'hash';
  const { source: _source, ...publicReference } = reference;
  return {
    ...publicReference,
    rawReference: formatRawReference(publicReference, source),
  };
};

export const resolveLocalFileLinkPath = (rawHref: string, resolvedHref?: string): string | null => {
  return resolveLocalFileLinkReference(rawHref, resolvedHref)?.filePath ?? null;
};

const ABSOLUTE_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/**
 * Resolve a document-relative href against the containing directory.
 *
 * `./features/x.md`, `AGENTS.md` and `../up.md` all become absolute paths so the
 * existing local-file classifier can accept them. Returns null for hrefs that
 * are already absolute, carry a scheme, or have no base directory.
 */
export function resolveRelativeLocalHref(rawHref: string, baseDir?: string): string | null {
  const href = (rawHref || '').trim();
  if (!href || !baseDir) return null;
  if (href.startsWith('/') || href.startsWith('\\') || href.startsWith('//')) return null;
  if (ABSOLUTE_SCHEME_RE.test(href)) return null;

  const base = baseDir.replace(/\\/g, '/').replace(/\/+$/, '');
  if (!base) return null;

  const segments = base.split('/');
  for (const segment of href.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      if (segments.length > 1) segments.pop();
      continue;
    }
    segments.push(segment);
  }
  const joined = segments.join('/');
  return joined && joined !== base ? joined : null;
}

const ABSOLUTE_LOCAL_DIR_RE = /^(?:[A-Za-z]:[\\/]|\\\\|\/)/;

/**
 * Directory of the document being previewed, used as the base for relative
 * links. Three shapes are handled:
 *   - absolute file_path (including `file:///D:/...`) → its own directory;
 *   - relative file_path + workspace → workspace + directory;
 *   - anything else → undefined, so callers keep the "unresolved" message.
 *
 * The returned directory keeps a trailing separator for absolute paths and is
 * joined without one for workspace-relative paths; `resolveRelativeLocalHref`
 * accepts both.
 */
export function resolveMarkdownDocumentBase(filePath?: string, workspace?: string): string | undefined {
  const raw = (filePath || '').trim();
  if (!raw) return undefined;

  // file: URLs and absolute paths are normalized by the same resolver the link
  // classifier uses; a plain relative path stays relative.
  const normalized = (resolveLocalFileLinkReference(raw)?.filePath ?? raw).replace(/\\/g, '/');
  const slash = normalized.lastIndexOf('/');

  if (slash < 0) {
    if (!workspace || !normalized) return undefined;
    return workspace.replace(/[\\/]+$/, '');
  }

  const dir = normalized.slice(0, slash + 1);
  if (ABSOLUTE_LOCAL_DIR_RE.test(dir)) return dir;
  if (!workspace) return undefined;
  return joinPath(workspace, dir);
}

export type ProjectRelativeLink = {
  /** Project-relative path (always `/`-separated), never absolute. */
  relativePath: string;
  rawReference: string;
  anchor?: string;
  line?: number;
  column?: number;
};

/**
 * Resolve a document-relative Markdown link inside a project-ref document
 * (explorer-opened files have no absolute path at all). `./bugs/x.md` and
 * `../up.md` become sibling project-relative paths; a link that walks above the
 * project root is refused instead of producing an invalid ref.
 *
 * In-document anchors, absolute paths and schemes are not project-relative and
 * return null so the caller keeps its existing handling.
 */
export function resolveProjectRelativeHref(rawHref: string, docRelativePath: string): ProjectRelativeLink | null {
  const href = safeDecodeURIComponent((rawHref || '').trim());
  if (!href) return null;
  if (href.startsWith('#') || href.startsWith('/') || href.startsWith('\\')) return null;
  if (ABSOLUTE_SCHEME_RE.test(href) || /^file:/i.test(href)) return null;

  const hashIndex = href.indexOf('#');
  const anchor = hashIndex >= 0 ? safeDecodeURIComponent(href.slice(hashIndex + 1)) : '';
  const beforeHash = hashIndex >= 0 ? href.slice(0, hashIndex) : href;

  const lineMatch = /^(.*?)(?::(\d+))(?::(\d+))?$/.exec(beforeHash);
  const rawPath = (lineMatch ? lineMatch[1] : beforeHash).replace(/\\/g, '/');
  if (!rawPath) return null;
  // Globs/templates are not paths; keep the same conservative surface as the
  // local-file classifier.
  if (/[<>{}*?|"]/.test(rawPath)) return null;

  const docDir = (docRelativePath || '').replace(/\\/g, '/');
  const docSlash = docDir.lastIndexOf('/');
  const segments = (docSlash >= 0 ? docDir.slice(0, docSlash) : '').split('/').filter(Boolean);

  for (const segment of rawPath.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      if (segments.length === 0) return null;
      segments.pop();
      continue;
    }
    segments.push(segment);
  }

  const relativePath = segments.join('/');
  if (!relativePath) return null;

  const line = lineMatch ? Number(lineMatch[2]) : undefined;
  const column = lineMatch?.[3] == null ? undefined : Number(lineMatch[3]);
  const lineSuffix = line == null ? '' : `:${line}${column == null ? '' : `:${column}`}`;
  const anchorSuffix = anchor ? `#${anchor}` : '';

  return {
    relativePath,
    rawReference: `${relativePath}${lineSuffix}${anchorSuffix}`,
    anchor: anchor || undefined,
    line,
    column,
  };
}

export type MarkdownLinkTarget =
  | { kind: 'anchor'; href: string }
  | { kind: 'external'; href: string }
  | { kind: 'local'; reference: LocalFileLinkReference }
  | { kind: 'unresolved-relative'; href: string };

/**
 * Classify a Markdown link so renderers never hand a local path to Electron's
 * default window-open path (BUG-084: a relative href rendered as
 * `<a target="_blank">` made Electron spawn a blank BrowserWindow).
 *
 * Order matters: in-document anchors, explicit local references, external
 * schemes, then document-relative local paths. A relative href with no base
 * directory (or an invalid file: URL) stays "unresolved" — callers must show a
 * message instead of opening a window.
 */
export function classifyMarkdownLink(rawHref: string, baseDir?: string): MarkdownLinkTarget {
  const href = (rawHref || '').trim();
  if (!href) return { kind: 'unresolved-relative', href };
  if (href.startsWith('#')) return { kind: 'anchor', href };
  if (href.startsWith('//')) return { kind: 'external', href };

  const direct = resolveLocalFileLinkReference(href);
  if (direct) return { kind: 'local', reference: direct };

  // file: that the classifier rejected is a malformed/local path, never a URL
  // worth opening in a window.
  if (/^file:/i.test(href)) return { kind: 'unresolved-relative', href };
  if (ABSOLUTE_SCHEME_RE.test(href) || href.startsWith('/') || href.startsWith('\\')) {
    return { kind: 'external', href };
  }

  const resolved = resolveRelativeLocalHref(href, baseDir);
  const relativeReference = resolved ? resolveLocalFileLinkReference(resolved) : null;
  if (relativeReference) return { kind: 'local', reference: relativeReference };
  return { kind: 'unresolved-relative', href };
}

export const toLocalFileHref = (filePath: string): string => {
  const normalized = filePath.replace(/\\/g, '/');
  const withScheme = /^[A-Za-z]:\//.test(normalized) ? `file:///${normalized}` : `file://${normalized}`;
  return encodeURI(withScheme);
};

/**
 * Get line background style for diff rendering.
 * Highlights additions (green), deletions (red), and hunk headers (blue).
 */
export const getDiffLineStyle = (line: string, isDark: boolean): React.CSSProperties => {
  if (line.startsWith('+') && !line.startsWith('+++')) {
    return { backgroundColor: isDark ? diffColors.additionBgDark : diffColors.additionBgLight };
  }
  if (line.startsWith('-') && !line.startsWith('---')) {
    return { backgroundColor: isDark ? diffColors.deletionBgDark : diffColors.deletionBgLight };
  }
  if (line.startsWith('@@')) {
    return { backgroundColor: isDark ? diffColors.hunkBgDark : diffColors.hunkBgLight };
  }
  return {};
};

export type DiagramSize = { width: number; height: number };

/**
 * Cap an inline SVG diagram at min(container, natural width): narrow diagrams
 * (e.g. top-down layouts) render 1:1 at their natural size instead of being
 * stretched across the message column; wide diagrams still fit the column.
 * Shared by MermaidBlock and WavedromBlock.
 */
export const withResponsiveSvg = (svg: string): string => {
  const intrinsicWidth = getSvgIntrinsicSize(svg)?.width;
  const maxWidth = intrinsicWidth ? `min(100%, ${intrinsicWidth}px)` : '100%';
  return svg.replace(/<svg\b([^>]*)>/i, (_match, attrs: string) => {
    if (/style\s*=/.test(attrs)) {
      return `<svg${attrs.replace(
        /style\s*=\s*(["'])(.*?)\1/i,
        (_styleMatch, quote: string, styleValue: string) =>
          ` style=${quote}${styleValue};max-width: ${maxWidth}; height: auto; display: block;${quote}`
      )}>`;
    }
    return `<svg${attrs} style="max-width: ${maxWidth}; height: auto; display: block;">`;
  });
};

/**
 * Extract a diagram SVG's natural size from its markup so callers can size it by
 * its own aspect ratio instead of by the container. Mermaid always emits a
 * viewBox; numeric width/height attributes are a fallback for hand-written SVGs.
 */
export const getSvgIntrinsicSize = (svg: string): DiagramSize | null => {
  const svgTag = /<svg\b[^>]*>/i.exec(svg)?.[0];
  if (!svgTag) return null;

  const viewBox = /viewBox\s*=\s*["']\s*[\d.eE+-]+\s+[\d.eE+-]+\s+([\d.eE+-]+)\s+([\d.eE+-]+)\s*["']/i.exec(svgTag);
  if (viewBox) {
    const width = parseFloat(viewBox[1]);
    const height = parseFloat(viewBox[2]);
    if (width > 0 && height > 0) return { width, height };
  }

  const widthAttr = /width\s*=\s*["']([\d.]+)\s*(?:px)?["']/i.exec(svgTag);
  const heightAttr = /height\s*=\s*["']([\d.]+)\s*(?:px)?["']/i.exec(svgTag);
  if (widthAttr && heightAttr) {
    const width = parseFloat(widthAttr[1]);
    const height = parseFloat(heightAttr[1]);
    if (width > 0 && height > 0) return { width, height };
  }
  return null;
};
