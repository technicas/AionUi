/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import type { Options as ReactMarkdownOptions } from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkBreaks from 'remark-breaks';
import { remarkBareDocFileLinks } from './bareDocFileRemark';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';

/**
 * Shared remark plugin set for every markdown surface: GFM tables/strikethrough,
 * `$...$` / `$$...$$` math, and hard line breaks. Kept as a single module-level
 * constant so all renderers stay in sync and React sees a stable reference.
 */
export const MARKDOWN_REMARK_PLUGINS = [remarkGfm, remarkMath, remarkBreaks, remarkBareDocFileLinks];

/**
 * Rehype pipeline for surfaces that render raw HTML embedded in semi-trusted
 * document content (the file preview panel reads arbitrary local/agent-authored
 * markdown). Order is load-bearing:
 *   1. rehype-raw      — parse embedded HTML strings into real HAST nodes
 *   2. rehype-sanitize — drop dangerous nodes/attributes (`<script>`, `<iframe>`,
 *                        `srcdoc`, inline `on*` handlers, `javascript:` URLs)
 *   3. rehype-katex    — runs AFTER sanitize, so KaTeX's own markup is never
 *                        stripped. The default sanitize schema already preserves
 *                        the `language-*` / `math-inline` / `math-display` classes
 *                        that remark-math emits, so formulas still render.
 *
 * Sanitizing before KaTeX (not after) is what lets raw HTML be shown safely while
 * math keeps working — this is the behaviour that must not regress.
 */
type HastNode = {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
  value?: string;
};

const SLUG_DISALLOWED = /[^\p{L}\p{N}\p{M}_-]+/gu;

/** GitHub-compatible-ish slug: lowercase, spaces to dashes, keep letters (CJK
 *  included), digits, marks, `_` and `-`; collapse/trim dashes. */
const toHeadingSlug = (text: string): string => {
  const slug = text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(SLUG_DISALLOWED, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'section';
};

const hastText = (node: HastNode): string => {
  if (node.type === 'text') return node.value ?? '';
  return (node.children ?? []).map(hastText).join('');
};

/**
 * BUG-035 residual: give headings a stable `id` so `[x](#heading)` links have a
 * real scroll target. Runs after sanitize (we generate the id ourselves, so the
 * sanitizer must not strip it) and is a small in-repo equivalent of rehype-slug;
 * no extra dependency. Duplicate headings get `-1`, `-2`, … suffixes.
 */
export const rehypeHeadingIds = () => (tree: HastNode) => {
  const seen = new Map<string, number>();
  const walk = (node: HastNode) => {
    if (node.type === 'element' && /^h[1-6]$/.test(node.tagName ?? '') && !node.properties?.id) {
      const base = toHeadingSlug(hastText(node));
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      node.properties = { ...node.properties, id: count === 0 ? base : `${base}-${count}` };
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(tree);
};

export const SANITIZED_HTML_REHYPE_PLUGINS: ReactMarkdownOptions['rehypePlugins'] = [
  rehypeRaw,
  [
    rehypeSanitize,
    {
      ...defaultSchema,
      // `source`/`picture` are not needed for chat or preview rendering. Their
      // `srcSet` attribute is not covered by rehype-sanitize's `protocols` map
      // nor by react-markdown's urlTransform, so it can load `file:`/`data:`
      // resources (e.g. local images on a packaged file:// page) behind both
      // filters. Dropping the tags closes that bypass; `<img>` fallbacks are
      // still rendered and keep their `src` handling.
      tagNames: defaultSchema.tagNames?.filter((tag) => tag !== 'picture' && tag !== 'source'),
      attributes: {
        ...defaultSchema.attributes,
        // BUG-035: explicit in-document anchors (`<a id="bug-022"></a>`) are the
        // scroll targets written by the docs. Only `id` is added; every other
        // attribute/tag stays on the default allowlist.
        a: [...(defaultSchema.attributes?.a ?? []), 'id'],
      },
      protocols: {
        ...defaultSchema.protocols,
        // `file:` stays allowed for local image previews via LocalImageView.
        // `data:` is intentionally NOT allowed: it has no product use here and
        // widens the sanitize surface unnecessarily.
        src: [...(defaultSchema.protocols?.src || []), 'file'],
        href: [
          ...(defaultSchema.protocols?.href || []),
          'file',
          // Allow Windows drive letter paths (e.g. C:/path) parsed as protocols
          ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        ],
      },
    },
  ],
  rehypeHeadingIds,
  rehypeKatex,
];

/**
 * Default rehype pipeline for chat and standard markdown surfaces.
 * Uses rehype-raw with sanitized HTML tags (rehypeSanitize) followed by KaTeX.
 * This allows benign tags like `<kbd>` while stripping dangerous
 * markup (`<script>`, `<iframe>`, inline event handlers, etc.).
 */
export const DEFAULT_REHYPE_PLUGINS = SANITIZED_HTML_REHYPE_PLUGINS;

/** Table override shared by the chat and preview renderers: horizontal scroll + collapsed borders. */
export const MarkdownTable = ({ node: _node, ...rest }: Record<string, unknown>) => (
  <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
    <table
      {...(rest as React.TableHTMLAttributes<HTMLTableElement>)}
      style={{
        ...(rest as { style?: React.CSSProperties }).style,
        borderCollapse: 'collapse',
        border: '1px solid var(--bg-3)',
        minWidth: '100%',
      }}
    />
  </div>
);

/** Table-cell override shared by the chat and preview renderers: consistent padding + borders.
 *  No minimum width — narrow columns (ID, type) size to their content and the
 *  remaining space goes to long columns, which wrap instead of being squeezed. */
export const MarkdownTd = ({ node: _node, ...rest }: Record<string, unknown>) => (
  <td
    {...(rest as React.TdHTMLAttributes<HTMLTableCellElement>)}
    style={{
      ...(rest as { style?: React.CSSProperties }).style,
      padding: '8px',
      border: '1px solid var(--bg-3)',
      wordBreak: 'break-word',
    }}
  />
);
