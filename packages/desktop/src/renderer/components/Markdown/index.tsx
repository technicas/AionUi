/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import ReactMarkdown, { defaultUrlTransform, type Components } from 'react-markdown';

import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';

// Import KaTeX CSS to make it available in the document
import 'katex/dist/katex.min.css';

import { isElectronDesktop, openExternalUrl } from '@/renderer/utils/platform';
import { parseHttpUrl } from '@/renderer/utils/url';
import { useOptionalPreviewContext } from '@/renderer/pages/conversation/Preview/context/PreviewContext';
import { Dropdown, Menu, Message } from '@arco-design/web-react';
import classNames from 'classnames';
import React, { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { convertLatexDelimiters } from '@renderer/utils/chat/latexDelimiters';
import LocalImageView from '@renderer/components/media/LocalImageView';
import CodeBlock from './CodeBlock';
import InlinePathCode from './InlinePathCode';
import InlineUrlCode from './InlineUrlCode';
import { detectBareFilename, detectInlinePath, detectInlineUrl } from './inlinePathDetection';
import LocalFileLink from './LocalFileLink';
import { isHttpUrl, openUrlInSystemBrowser } from './openInSystemBrowser';
import ShadowView from './ShadowView';
import {
  DEFAULT_REHYPE_PLUGINS,
  MARKDOWN_REMARK_PLUGINS,
  MarkdownTable,
  MarkdownTd,
  rehypeHeadingIds,
} from './markdownComponents';
import { classifyMarkdownLink, resolveLocalFileLinkPath } from './markdownUtils';
import BareDocFileLink from './BareDocFileLink';
import { BARE_DOC_LINK_TITLE } from './bareDocFileRemark';
import { buildBareFilenameCandidates } from './inlinePathDetection';
import { revealPathInFolder } from '@/renderer/utils/revealInFolder';
import type { LocalFileLinkReference } from './markdownUtils';

const isLocalFilePath = (src: string): boolean => {
  if (src.startsWith('http://') || src.startsWith('https://')) return false;
  if (src.startsWith('data:')) return false;
  return true;
};

type MarkdownViewProps = {
  children: string;
  hiddenCodeCopyButton?: boolean;
  codeStyle?: React.CSSProperties;
  className?: string;
  onRef?: (el?: HTMLDivElement | null) => void;
  onLocalFileLink?: (path: string, reference?: LocalFileLinkReference) => void | Promise<void>;
  /**
   * Base directory for repository-relative paths written in inline code
   * (`docs/...`, `packages/...`). Absolute paths work without it.
   */
  workspace?: string;
  /** Enable raw HTML rendering in markdown content. Use with caution — only for trusted sources. */
  allowHtml?: boolean;
};

const MarkdownView: React.FC<MarkdownViewProps> = React.memo(
  ({
    hiddenCodeCopyButton,
    codeStyle,
    className,
    onRef,
    onLocalFileLink,
    workspace,
    allowHtml,
    children: childrenProp,
  }) => {
    const { t } = useTranslation();
    const preview = useOptionalPreviewContext();

    const normalizedChildren = useMemo(() => {
      if (typeof childrenProp === 'string') {
        let text = childrenProp.replace(/file:\/\//g, '');
        text = convertLatexDelimiters(text);
        return text;
      }
      return childrenProp;
    }, [childrenProp]);

    // BUG-035: `#anchor` links navigate inside the document. Treating them as
    // external opened a new window/app route (the login page). Scroll in place;
    // a missing target stays silent.
    const scrollToHash = useCallback((href: string) => {
      const raw = href.startsWith('#') ? href.slice(1) : '';
      if (!raw) return;
      let id = raw;
      try {
        id = decodeURIComponent(raw);
      } catch {
        // Malformed escape: keep the literal id and try that.
      }
      // rehype-sanitize prefixes ids with `user-content-` to prevent DOM
      // clobbering. Accept both the sanitized and the literal id (heading ids we
      // generate after sanitize are unprefixed).
      const target = document.getElementById(id) ?? document.getElementById(`user-content-${id}`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, []);

    // Shared left-click behaviour for both markdown links and inline-code URLs:
    // prefer the built-in browser tab; fall back to the system browser.
    const openUrlLeftClick = useCallback(
      (href: string) => {
        if (!href) return;
        const httpUrl = parseHttpUrl(href);
        if (httpUrl && preview) {
          preview.openBrowserTab(httpUrl);
          return;
        }
        openExternalUrl(href).catch((error: unknown) => {
          console.error(t('messages.openLinkFailed'), error);
        });
      },
      [t, preview]
    );

    const handleLinkClick = useCallback(
      (e: React.MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault();
        e.stopPropagation();
        const anchor = e.currentTarget as HTMLAnchorElement;
        const rawHref = anchor.getAttribute('href') ?? '';
        if (rawHref.startsWith('#')) {
          scrollToHash(rawHref);
          return;
        }
        openUrlLeftClick(anchor.href);
      },
      [openUrlLeftClick, scrollToHash]
    );

    // Memoize components so React preserves component identity across re-renders.
    // Without this, every streaming update creates new function references → React
    // unmounts/remounts all custom components → hooks & DOM state are lost.
    const components = useMemo<Components>(
      () => ({
        span: ({
          node: _node,
          className: cn,
          children: ch,
          ...rest
        }: React.HTMLAttributes<HTMLSpanElement> & { node?: unknown }) => (
          <span {...rest} className={cn}>
            {ch}
          </span>
        ),
        code: (props: React.HTMLAttributes<HTMLElement> & { node?: unknown }) => {
          // Inline code that is unambiguously a path becomes actionable: left
          // click opens it in the preview panel, right click reveals it in the
          // OS file manager. Everything else (fenced blocks, math spans,
          // ordinary inline code) goes to CodeBlock unchanged.
          const inlineText = typeof props.children === 'string' ? props.children : '';
          const inlineClass = typeof props.className === 'string' ? props.className : '';
          if (inlineText && !inlineClass && !inlineText.includes('\n')) {
            const url = detectInlineUrl(inlineText);
            if (url) {
              return (
                <InlineUrlCode url={url} onOpen={openUrlLeftClick}>
                  {props.children as React.ReactNode}
                </InlineUrlCode>
              );
            }
            const match = detectInlinePath(inlineText);
            if (match) {
              return (
                <InlinePathCode match={match} workspace={workspace} onOpen={onLocalFileLink}>
                  {props.children as React.ReactNode}
                </InlinePathCode>
              );
            }
            const bare = detectBareFilename(inlineText);
            if (bare) {
              return (
                <InlinePathCode bareFilename={bare.raw} workspace={workspace} onOpen={onLocalFileLink}>
                  {props.children as React.ReactNode}
                </InlinePathCode>
              );
            }
          }
          return (
            <CodeBlock
              {...(props as Parameters<typeof CodeBlock>[0])}
              codeStyle={codeStyle}
              hiddenCodeCopyButton={hiddenCodeCopyButton}
              diagramPanZoom
            />
          );
        },
        a: ({ node: _node, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { node?: unknown }) => {
          const anchorProps = rest;
          const rawHref = typeof anchorProps.href === 'string' ? anchorProps.href : '';
          // BUG-084 follow-up: a bare document filename from prose becomes
          // clickable only when it exists under the workspace (or a sibling repo
          // root). Missing names stay plain text.
          if (anchorProps.title === BARE_DOC_LINK_TITLE) {
            const name = String(anchorProps.children ?? rawHref.replace(/^\.\//, ''));
            if (!workspace) return <>{name}</>;
            return (
              <BareDocFileLink
                name={name}
                candidates={buildBareFilenameCandidates(name, workspace)}
                onOpen={onLocalFileLink}
                onReveal={(path) => void revealPathInFolder(path)}
              />
            );
          }
          // BUG-084: relative paths resolve against the conversation workspace;
          // anything still unresolved is refused visibly instead of being handed
          // to Electron's default window-open path (which produced a blank window).
          const target = classifyMarkdownLink(rawHref, workspace);
          if (target.kind === 'local') {
            return (
              <LocalFileLink
                reference={target.reference}
                onOpen={onLocalFileLink}
                onReveal={(path) => void revealPathInFolder(path)}
              >
                {anchorProps.children}
              </LocalFileLink>
            );
          }
          const anchor =
            target.kind === 'anchor' ? (
              <a {...anchorProps} href={anchorProps.href} onClick={handleLinkClick} />
            ) : target.kind === 'unresolved-relative' ? (
              <a
                {...anchorProps}
                href={anchorProps.href}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  Message.warning(
                    t('preview.relativeLinkUnresolved', {
                      defaultValue: 'This link points at a local file outside the current document or workspace.',
                    })
                  );
                }}
              />
            ) : (
              <a {...anchorProps} href={anchorProps.href} target='_blank' rel='noreferrer' onClick={handleLinkClick} />
            );
          if (!isElectronDesktop() || !isHttpUrl(rawHref)) return anchor;
          return (
            <Dropdown
              trigger='contextMenu'
              droplist={
                <Menu
                  onClickMenuItem={(key: string) => {
                    if (key === 'openInSystemBrowser') {
                      void openUrlInSystemBrowser(rawHref).catch(() => {
                        console.error('[markdown-link] failed to open URL in system browser');
                      });
                    }
                  }}
                >
                  <Menu.Item key='openInSystemBrowser'>{t('common.openInSystemBrowser')}</Menu.Item>
                </Menu>
              }
            >
              {anchor}
            </Dropdown>
          );
        },
        table: MarkdownTable,
        td: MarkdownTd,
        img: ({ node: _node, ...rest }: React.ImgHTMLAttributes<HTMLImageElement> & { node?: unknown }) => {
          const imgProps = rest;
          if (isLocalFilePath(imgProps.src || '')) {
            const src = decodeURIComponent(imgProps.src || '');
            return <LocalImageView src={src} alt={imgProps.alt || ''} className={imgProps.className} />;
          }
          return <img {...imgProps} alt={imgProps.alt || ''} />;
        },
      }),
      [codeStyle, hiddenCodeCopyButton, handleLinkClick, onLocalFileLink, openUrlLeftClick, workspace, t]
    );

    const rehypePlugins = useMemo(
      () => (allowHtml ? [rehypeRaw, rehypeHeadingIds, rehypeKatex] : DEFAULT_REHYPE_PLUGINS),
      [allowHtml]
    );

    return (
      <div className={classNames('relative w-full', className)}>
        <ShadowView>
          <div ref={onRef} className='markdown-shadow-body'>
            <ReactMarkdown
              remarkPlugins={MARKDOWN_REMARK_PLUGINS}
              rehypePlugins={rehypePlugins}
              components={components}
              urlTransform={(url) => (resolveLocalFileLinkPath(url) ? url : defaultUrlTransform(url))}
            >
              {normalizedChildren}
            </ReactMarkdown>
          </div>
        </ShadowView>
      </div>
    );
  }
);

MarkdownView.displayName = 'MarkdownView';

export default MarkdownView;
