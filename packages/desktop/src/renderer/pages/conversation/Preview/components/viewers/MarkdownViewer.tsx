/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { joinPath } from '@/common/chat/chatLib';
import { ipcBridge } from '@/common';
import type { ChatFileRef } from '@/common/types/chatFile';
import CodeBlock from '@/renderer/components/Markdown/CodeBlock';
import LocalFileLink from '@/renderer/components/Markdown/LocalFileLink';
import {
  MARKDOWN_REMARK_PLUGINS,
  MarkdownTable,
  MarkdownTd,
  SANITIZED_HTML_REHYPE_PLUGINS,
} from '@/renderer/components/Markdown/markdownComponents';
import {
  classifyMarkdownLink,
  resolveMarkdownDocumentBase,
  resolveProjectRelativeHref,
} from '@/renderer/components/Markdown/markdownUtils';
import BareDocFileLink from '@/renderer/components/Markdown/BareDocFileLink';
import { BARE_DOC_LINK_TITLE } from '@/renderer/components/Markdown/bareDocFileRemark';
import { revealPathInFolder } from '@/renderer/utils/revealInFolder';
import { Message } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';
import { useTextSelection } from '@/renderer/hooks/ui/useTextSelection';
import 'katex/dist/katex.min.css';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import MarkdownEditor from '../editors/MarkdownEditor';
import SelectionToolbar from '../renderers/SelectionToolbar';
import { useContainerScroll, useContainerScrollTarget } from '../../hooks/useScrollSyncHelpers';
import { useLocalFilePreview } from '../../hooks';
import { useProjectFilePreview } from '../../hooks/useProjectFilePreview';
import { convertLatexDelimiters } from '@/renderer/utils/chat/latexDelimiters';

interface MarkdownPreviewProps {
  content: string; // Markdown 内容 / Markdown content
  viewMode?: 'source' | 'preview'; // 外部控制的视图模式 / External view mode
  onViewModeChange?: (mode: 'source' | 'preview') => void; // 视图模式改变回调（保留以兼容调用方，暂未使用）/ View mode change callback (kept for call-site compatibility, currently unused)
  onContentChange?: (content: string) => void; // 内容改变回调 / Content change callback
  containerRef?: React.RefObject<HTMLDivElement>; // 容器引用，用于滚动同步 / Container ref for scroll sync
  onScroll?: (scrollTop: number, scrollHeight: number, clientHeight: number) => void; // 滚动回调 / Scroll callback
  file_path?: string; // 当前 Markdown 文件的绝对路径 / Absolute file path of current markdown
  workspace?: string;
  /** Plain fragment from a cross-file link (`#bug-001`); scroll to it once rendered. */
  targetAnchor?: string;
  fileRef?: ChatFileRef; // 当前 Markdown 文件的 ChatFileRef（project 文档据此解析相对图片，无需绝对路径）/ The doc's ChatFileRef; project docs resolve relative images through it (no absolute path)
}

const isDataOrRemoteUrl = (value?: string): boolean => {
  if (!value) return false;
  return /^(https?:|data:|blob:|file:)/i.test(value);
};

const isAbsoluteLocalPath = (value?: string): boolean => {
  if (!value) return false;
  return /^([a-zA-Z]:\\|\\\\|\/)/.test(value);
};

/**
 * Debug-only trace for link classification (no href content). When a link still
 * refuses to open on a user's machine, the shapes here say which fallback missed:
 * absolute/relative/empty base, workspace present or not, and the final kind.
 */
const logMarkdownLinkDecision = (
  rawHref: string,
  baseDir: string | undefined,
  workspace: string | undefined,
  kind: string
): void => {
  const baseKind = baseDir ? (isAbsoluteLocalPath(baseDir) ? 'absolute' : 'relative') : 'empty';
  console.debug('[markdown-link]', {
    hrefLength: rawHref.length,
    hasScheme: /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawHref),
    isAbsoluteHref: /^(?:[A-Za-z]:[\\/]|\/)/.test(rawHref),
    baseDir: baseKind,
    workspace: workspace ? 'set' : 'empty',
    kind,
  });
};

// Join a project-relative directory with a relative image src, resolving `.`/`..`
// segments. Project `relative_path` is always POSIX ('/'-separated) regardless of
// host OS, so this stays cross-platform (no node `path`, which would use '\' on win).
const joinRelativePosix = (dir: string, rel: string): string => {
  const out: string[] = [];
  for (const seg of `${dir}/${rel}`.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      out.pop();
      continue;
    }
    out.push(seg);
  }
  return out.join('/');
};

interface MarkdownImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  baseDir?: string;
  workspace?: string;
  // The markdown document's own ChatFileRef. For project docs the renderer never
  // has an absolute path, so a relative image is resolved as a sibling project
  // ref (same pe_id, joined relative_path) and read via /api/fs/content — the
  // backend does the pe_id → absolute resolution. No absolute path in the renderer.
  docFileRef?: ChatFileRef;
}

const useImageResolverCache = () => {
  const cacheRef = useRef(new Map<string, string>());
  const inflightRef = useRef(new Map<string, Promise<string>>());

  const resolve = useCallback((key: string, loader: () => Promise<string>): Promise<string> => {
    const cache = cacheRef.current;
    if (cache.has(key)) {
      return Promise.resolve(cache.get(key)!);
    }

    const inflight = inflightRef.current;
    if (inflight.has(key)) {
      return inflight.get(key)!;
    }

    const promise = loader()
      .then((result) => {
        cache.set(key, result);
        return result;
      })
      .finally(() => {
        inflight.delete(key);
      });

    inflight.set(key, promise);
    return promise;
  }, []);

  return resolve;
};

const MarkdownImage: React.FC<MarkdownImageProps> = ({ src, alt, baseDir, workspace, docFileRef, ...props }) => {
  const [resolvedSrc, setResolvedSrc] = useState<string | undefined>(undefined);
  const resolveImage = useImageResolverCache();

  useEffect(() => {
    let cancelled = false;

    const loadImage = () => {
      if (!src) {
        setResolvedSrc(undefined);
        return;
      }

      if (isDataOrRemoteUrl(src)) {
        if (/^https?:/i.test(src)) {
          resolveImage(src, () => ipcBridge.fs.fetchRemoteImage.invoke({ url: src }))
            .then((dataUrl) => {
              if (!cancelled) {
                setResolvedSrc(dataUrl);
              }
            })
            .catch((error) => {
              console.error('[MarkdownPreview] Failed to fetch remote image:', src, error);
              if (!cancelled) {
                setResolvedSrc(src);
              }
            });
          return;
        }
        setResolvedSrc(src);
        return;
      }

      const cleanedSrc = src.replace(/\\/g, '/');

      // Project doc: resolve the image as a sibling project ref and read it via
      // /api/fs/content (backend does pe_id → absolute). The renderer never builds
      // an absolute path here, matching the Explorer "no absolute path" contract.
      if (docFileRef?.kind === 'project' && !isAbsoluteLocalPath(cleanedSrc)) {
        const mdRel = docFileRef.relative_path.replace(/\\/g, '/');
        const slash = mdRel.lastIndexOf('/');
        const dir = slash === -1 ? '' : mdRel.slice(0, slash);
        const imgRel = joinRelativePosix(dir, cleanedSrc);
        const imgRef: ChatFileRef = { kind: 'project', pe_id: docFileRef.pe_id, relative_path: imgRel };
        resolveImage(`project:${docFileRef.pe_id}:${imgRel}`, async () => {
          const dataUrl = await ipcBridge.fs.readContent.invoke({ file: imgRef, encoding: 'dataurl' });
          return dataUrl || src;
        })
          .then((dataUrl) => {
            if (!cancelled) setResolvedSrc(dataUrl);
          })
          .catch((error) => {
            console.error('[MarkdownPreview] Failed to load project image:', { src, imgRel, error });
            if (!cancelled) setResolvedSrc(src);
          });
        return;
      }

      const normalizedBase = baseDir ? baseDir.replace(/\\/g, '/') : undefined;
      const absolutePath = isAbsoluteLocalPath(cleanedSrc)
        ? cleanedSrc
        : normalizedBase
          ? joinPath(normalizedBase, cleanedSrc)
          : cleanedSrc;

      if (!absolutePath) {
        setResolvedSrc(src);
        return;
      }

      resolveImage(absolutePath, async () => {
        const dataUrl = await ipcBridge.fs.getImageBase64.invoke({ path: absolutePath, workspace });
        return dataUrl ?? src;
      })
        .then((dataUrl) => {
          if (!cancelled) {
            setResolvedSrc(dataUrl);
          }
        })
        .catch((error) => {
          console.error('[MarkdownPreview] Failed to load local image:', { src, absolutePath, error });
          if (!cancelled) {
            setResolvedSrc(src);
          }
        });
    };

    loadImage();

    return () => {
      cancelled = true;
    };
  }, [src, baseDir, resolveImage, workspace, docFileRef]);

  if (!resolvedSrc) {
    return alt ? <span>{alt}</span> : null;
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy='no-referrer'
      crossOrigin='anonymous'
      style={{ maxWidth: '100%', width: 'auto', height: 'auto', display: 'block', objectFit: 'contain' }}
      {...props}
    />
  );
};

const encodeHtmlAttribute = (value: string) => value.replace(/&(?!#?[a-z0-9]+;)/gi, '&amp;');

const rewriteExternalMediaUrls = (markdown: string): string => {
  const githubWikiRegex = /https:\/\/github\.com\/([^/]+)\/([^/]+)\/wiki\/([^\s)"'>]+)/gi;
  const rewriteWiki = markdown.replace(githubWikiRegex, (_match, owner, repo, rest) => {
    return `https://raw.githubusercontent.com/wiki/${owner}/${repo}/${rest}`;
  });
  return rewriteWiki.replace(/<(img|a)\b[^>]*>/gi, (tag) => {
    return tag.replace(/(src|href)\s*=\s*(["'])([^"']*)(\2)/gi, (match, attr, quote, value, closingQuote) => {
      return `${attr}=${quote}${encodeHtmlAttribute(value)}${closingQuote}`;
    });
  });
};

const normalizeLocalFileSchemeLinks = (markdown: string): string => {
  return markdown.replace(/file:\/\//gi, '');
};

// Plain heading overrides that apply consistent spacing/size classes and always
// render the current text. Defining them once (memoized at module scope) keeps a
// stable component identity across re-renders so React does not remount headings.
const HEADING_COMPONENTS = Object.fromEntries(
  (
    [
      ['h1', 'text-3xl'],
      ['h2', 'text-2xl'],
      ['h3', 'text-xl'],
      ['h4', 'text-lg'],
      ['h5', 'text-base'],
      ['h6', 'text-sm'],
    ] as const
  ).map(([tag, size], index) => [
    tag,
    ({ children, className, node: _node, ...props }: React.HTMLAttributes<HTMLHeadingElement> & { node?: unknown }) =>
      React.createElement(
        tag,
        {
          className: ['mt-6 mb-2 font-semibold', size, className].filter(Boolean).join(' '),
          'data-heading-level': index + 1,
          ...props,
        },
        children
      ),
  ])
);

/**
 * Markdown 预览组件
 * Markdown preview component
 *
 * 使用 react-markdown + KaTeX 渲染 Markdown，代码块/Mermaid 复用共享 CodeBlock，
 * 原始 HTML 经 rehype-sanitize 脱敏后渲染，支持原文/预览切换。
 * Renders markdown with react-markdown + KaTeX; code/Mermaid reuse the shared
 * CodeBlock, raw HTML is sanitized via rehype-sanitize, source/preview toggle.
 */
const MarkdownPreview: React.FC<MarkdownPreviewProps> = ({
  content,
  viewMode: externalViewMode,
  onContentChange,
  containerRef: externalContainerRef,
  onScroll: externalOnScroll,
  file_path,
  workspace,
  fileRef,
  targetAnchor,
}) => {
  const internalContainerRef = useRef<HTMLDivElement>(null);
  const containerRef = externalContainerRef || internalContainerRef; // 使用外部 ref 或内部 ref / Use external ref or internal ref
  const { t } = useTranslation();
  const handleLocalFileLink = useLocalFilePreview(workspace);
  const openProjectFile = useProjectFilePreview();

  // BUG-035: in-document anchors (`#bug-022`) are navigation, not external
  // links. Without this they rendered as target="_blank" and opened a new
  // window/app route (the login page). Scroll in place; a missing target is
  // silent — never fall back to opening anything.
  //
  // The lookup is scoped to this viewer's container: several preview panels can
  // render the same document (same anchor ids), and a global `getElementById`
  // would scroll whichever panel happens to come first in the DOM.
  // rehype-sanitize prefixes ids with `user-content-` to prevent DOM clobbering;
  // accept both the sanitized and the literal id (heading ids we generate after
  // sanitize are unprefixed).
  const findAnchorTarget = useCallback(
    (rawId: string): HTMLElement | null => {
      const root = containerRef.current;
      if (!root || !rawId) return null;

      let id = rawId;
      try {
        id = decodeURIComponent(rawId);
      } catch {
        // Malformed escape: keep the literal id and try that.
      }

      const sanitizedId = `user-content-${id}`;
      return (
        Array.from(root.querySelectorAll<HTMLElement>('[id]')).find(
          (element) => element.id === id || element.id === sanitizedId
        ) ?? null
      );
    },
    [containerRef]
  );

  const scrollToHash = useCallback(
    (href: string) => {
      const raw = href.startsWith('#') ? href.slice(1) : '';
      if (!raw) return;
      findAnchorTarget(raw)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [findAnchorTarget]
  );

  // 使用滚动同步 Hooks / Use scroll sync hooks
  useContainerScroll(containerRef, externalOnScroll);
  useContainerScrollTarget(containerRef);

  // 使用外部传入的 viewMode，默认预览模式 / Use external viewMode if provided, default to preview
  const viewMode = externalViewMode ?? 'preview';

  // Cross-file link with a plain fragment (`./ISSUES.md#bug-001`): the target file
  // is rendered fresh in this panel, so scroll once its content exists. Reruns on
  // content changes (tab reuse / watched-file reload) until the anchor is found,
  // then stays put so a live reload does not yank the reader back.
  const scrolledAnchorRef = useRef<string | null>(null);
  useEffect(() => {
    if (!targetAnchor || viewMode !== 'preview') return;
    const key = `${file_path ?? ''}#${targetAnchor}`;
    if (scrolledAnchorRef.current === key) return;
    const target = findAnchorTarget(targetAnchor);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    scrolledAnchorRef.current = key;
  }, [targetAnchor, content, viewMode, file_path, findAnchorTarget]);

  // 预览源：转换 LaTeX 分隔符并重写外部媒体 URL / Preview source: convert LaTeX delimiters and rewrite external media URLs
  const previewSource = useMemo(
    () => convertLatexDelimiters(normalizeLocalFileSchemeLinks(rewriteExternalMediaUrls(content))),
    [content]
  );

  // 监听文本选择 / Monitor text selection
  const { selectedText, selectedUrl, selectionPosition, clearSelection } = useTextSelection(containerRef);

  const baseDir = useMemo(() => resolveMarkdownDocumentBase(file_path, workspace), [file_path, workspace]);

  // Memoize component overrides so React keeps a stable identity across re-renders.
  // Code fences and Mermaid diagrams reuse the shared CodeBlock (chat/preview parity);
  // tables reuse the shared table/cell overrides.
  const components = useMemo<Components>(
    () => ({
      ...HEADING_COMPONENTS,
      // Enable diagram drag-to-pan + zoom in the preview panel (matches chat diagrams).
      code: (props: React.HTMLAttributes<HTMLElement> & { node?: unknown }) => (
        <CodeBlock {...(props as Parameters<typeof CodeBlock>[0])} diagramPanZoom />
      ),
      a({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
        const rawHref = typeof href === 'string' ? href : '';
        // BUG-084 follow-up: bare document filenames from prose are clickable
        // only when the document/workspace directory actually contains them.
        if (props.title === BARE_DOC_LINK_TITLE) {
          const name = String(children ?? '').trim() || rawHref.replace(/^\.\//, '');
          logMarkdownLinkDecision(rawHref, baseDir, workspace, 'bare-doc');
          const bases = [baseDir, workspace].filter((value): value is string => Boolean(value));
          const candidates = bases.map((value) => `${value.replace(/[\\/]+$/, '')}/${name}`);
          if (candidates.length === 0) return <>{name}</>;
          return (
            <BareDocFileLink
              name={name}
              candidates={candidates}
              onOpen={handleLocalFileLink}
              onReveal={(path) => void revealPathInFolder(path)}
            />
          );
        }
        // Explorer-opened documents carry only a project ref (no absolute path),
        // so relative links resolve against `fileRef.relative_path` and open the
        // sibling as another project ref. Escaping the project root returns null
        // and falls through to the unresolved message below.
        const projectLink =
          fileRef?.kind === 'project' ? resolveProjectRelativeHref(rawHref, fileRef.relative_path) : null;
        if (projectLink && fileRef?.kind === 'project') {
          logMarkdownLinkDecision(rawHref, baseDir, workspace, 'project');
          const projectReference = {
            filePath: projectLink.relativePath,
            rawReference: projectLink.rawReference,
            line: projectLink.line,
            column: projectLink.column,
            anchor: projectLink.anchor,
          };
          return (
            <LocalFileLink
              reference={projectReference}
              onOpen={() => {
                void openProjectFile(fileRef.pe_id, projectLink.relativePath, projectReference);
              }}
            >
              {children}
            </LocalFileLink>
          );
        }
        const target = classifyMarkdownLink(rawHref, baseDir);
        logMarkdownLinkDecision(rawHref, baseDir, workspace, target.kind);
        if (target.kind === 'anchor') {
          return (
            <a
              href={href}
              {...props}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                scrollToHash(rawHref);
              }}
            >
              {children}
            </a>
          );
        }
        if (target.kind === 'local') {
          return (
            <LocalFileLink
              reference={target.reference}
              onOpen={handleLocalFileLink}
              onReveal={(path) => void revealPathInFolder(path)}
            >
              {children}
            </LocalFileLink>
          );
        }
        if (target.kind === 'unresolved-relative') {
          // BUG-084: a relative link with no resolvable document directory used
          // to fall through to target="_blank", which Electron turned into a
          // blank BrowserWindow. Refuse visibly instead of opening a window.
          return (
            <a
              href={href}
              {...props}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                Message.warning(
                  t('preview.relativeLinkUnresolved', {
                    defaultValue: 'This link points at a local file outside the current document or workspace.',
                  })
                );
              }}
            >
              {children}
            </a>
          );
        }
        return (
          <a href={href} target='_blank' rel='noreferrer' {...props}>
            {children}
          </a>
        );
      },
      img({ src, alt, ...props }: React.ImgHTMLAttributes<HTMLImageElement>) {
        return (
          <MarkdownImage src={src} alt={alt} baseDir={baseDir} workspace={workspace} docFileRef={fileRef} {...props} />
        );
      },
      table: MarkdownTable,
      td: MarkdownTd,
    }),
    [handleLocalFileLink, openProjectFile, scrollToHash, baseDir, workspace, fileRef, t]
  );

  return (
    <div className='flex flex-col w-full h-full overflow-hidden'>
      {/* 内容区域 / Content area */}
      <div
        ref={containerRef}
        className={`flex-1 ${viewMode === 'source' ? 'overflow-hidden' : 'overflow-auto p-32px text-t-primary'}`}
        style={{ minWidth: 0 }}
      >
        {viewMode === 'source' ? (
          // 原文模式：使用编辑器 / Source mode: Use editor
          <MarkdownEditor value={content} onChange={(value) => onContentChange?.(value)} />
        ) : (
          // 预览模式：react-markdown + KaTeX / Preview mode: react-markdown + KaTeX
          <div
            className='aionui-markdown'
            style={{
              wordWrap: 'break-word',
              overflowWrap: 'break-word',
              width: '100%',
              maxWidth: '100%',
              minWidth: 0,
              boxSizing: 'border-box',
            }}
          >
            <ReactMarkdown
              remarkPlugins={MARKDOWN_REMARK_PLUGINS}
              rehypePlugins={SANITIZED_HTML_REHYPE_PLUGINS}
              components={components}
            >
              {previewSource}
            </ReactMarkdown>
          </div>
        )}
      </div>

      {/* 文本选择浮动工具栏 / Text selection floating toolbar */}
      {selectedText && (
        <SelectionToolbar
          selectedText={selectedText}
          selectedUrl={selectedUrl}
          position={selectionPosition}
          onClear={clearSelection}
        />
      )}
    </div>
  );
};

export default MarkdownPreview;
