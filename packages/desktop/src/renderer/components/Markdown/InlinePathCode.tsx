/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { getContentTypeByExtension } from '@/renderer/pages/conversation/Preview/fileUtils';
import { isElectronDesktop } from '@/renderer/utils/platform';
import { revealPathInFolder } from '@/renderer/utils/revealInFolder';
import { Dropdown, Menu, Message } from '@arco-design/web-react';
import React, { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  resolveBareFilenameAsync,
  resolveInlinePathAsync,
  type InlinePathMatch,
  type PathExistsProbe,
} from './inlinePathDetection';

type InlinePathCodeCommonProps = {
  /** Base directory for repository-relative and bare file names. */
  workspace?: string;
  /** Opens a file in the preview panel. Absent on surfaces without a preview. */
  onOpen?: (path: string) => void;
  className?: string;
  children?: React.ReactNode;
};

type InlinePathCodeProps = InlinePathCodeCommonProps &
  ({ match: InlinePathMatch; bareFilename?: never } | { bareFilename: string; match?: never });

/**
 * An inline code span that turned out to be a file path or a bare file name.
 *
 * Resolution runs at click time, not at render time: the conversation workspace
 * may be the parent of several repositories, and a bare name (`package.json`)
 * is only actionable if one of those roots actually contains it. Left click
 * opens a previewable file in the existing preview panel; the context menu's
 * "Show in folder" goes through the backend shell endpoint, which canonicalises
 * the path and rejects missing entries. Formats the preview cannot render
 * (`doc`, `heic`, …) keep the context menu but have no left-click action.
 */
const InlinePathCode: React.FC<InlinePathCodeProps> = (props) => {
  const { match, bareFilename, workspace, onOpen, className, children } = props;
  const { t } = useTranslation();
  const desktop = isElectronDesktop();

  const isDirectory = Boolean(match && match.isDirectory);
  const hasBase = bareFilename ? Boolean(workspace) : Boolean(match && (match.kind === 'absolute' || workspace));
  // Extension → preview capability is a pure filename decision, so it is safe
  // to apply at render time and keeps unsupported formats from looking clickable.
  const previewable = !isDirectory && getContentTypeByExtension(match?.raw ?? bareFilename ?? '') !== 'unsupported';
  const canOpen = Boolean(onOpen && hasBase && previewable);
  const canReveal = desktop && hasBase;

  const probe = useMemo<PathExistsProbe | undefined>(
    () =>
      desktop
        ? async (candidate) => {
            try {
              return await ipcBridge.fs.pathExists.invoke({ path: candidate });
            } catch {
              return false;
            }
          }
        : undefined,
    [desktop]
  );

  const resolve = useCallback(
    () =>
      bareFilename
        ? resolveBareFilenameAsync(bareFilename, workspace, probe)
        : resolveInlinePathAsync(match as InlinePathMatch, workspace, probe),
    [bareFilename, match, workspace, probe]
  );

  const reportFailure = useCallback(
    (baseKey: 'preview.missingFile.title' | 'preview.openLocationFailed', attempted: string[]) => {
      const suffix = attempted.length > 0 ? ` (tried: ${attempted.join(' | ')})` : '';
      try {
        Message.error(`${t(baseKey)}${suffix}`);
      } catch {
        // Arco portals can miss the Shadow DOM; the failure is non-critical.
        console.error('[inline-path] resolution failed', { attempted });
      }
    },
    [t]
  );

  const handleClick = useCallback(
    async (event: React.MouseEvent<HTMLElement>) => {
      if (!canOpen || !onOpen) return;
      event.preventDefault();
      event.stopPropagation();
      const { path: resolved, attempted } = await resolve();
      if (!resolved) {
        // A bare name that cannot be located stays silent by design; there was
        // never a path to promise the user.
        if (!bareFilename) reportFailure('preview.missingFile.title', attempted);
        return;
      }
      onOpen(resolved);
    },
    [bareFilename, canOpen, onOpen, resolve, reportFailure]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (!canOpen || !onOpen) return;
      event.preventDefault();
      void (async () => {
        const { path: resolved, attempted } = await resolve();
        if (!resolved) {
          if (!bareFilename) reportFailure('preview.missingFile.title', attempted);
          return;
        }
        onOpen(resolved);
      })();
    },
    [bareFilename, canOpen, onOpen, resolve, reportFailure]
  );

  const reveal = useCallback(async () => {
    const { path: resolved, attempted } = await resolve();
    if (!resolved) {
      if (!bareFilename) reportFailure('preview.openLocationFailed', attempted);
      return;
    }
    try {
      const revealed = await revealPathInFolder(resolved);
      if (!revealed) reportFailure('preview.openLocationFailed', attempted);
    } catch {
      reportFailure('preview.openLocationFailed', attempted);
    }
  }, [bareFilename, resolve, reportFailure]);

  const title = canOpen ? t('preview.openInPanelTooltip') : canReveal ? t('preview.openLocation') : undefined;

  const code = (
    <code
      className={className}
      style={{
        fontWeight: 'bold',
        // Any actionable path shows the affordance, including formats the
        // preview cannot render: those have no left-click action but do have a
        // right-click menu, and without the hint the user never looks for it.
        ...(canOpen || canReveal ? { cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: '2px' } : {}),
      }}
      title={title}
      role={canOpen ? 'button' : undefined}
      tabIndex={canOpen ? 0 : undefined}
      onClick={canOpen ? handleClick : undefined}
      onKeyDown={canOpen ? handleKeyDown : undefined}
    >
      {children}
    </code>
  );

  if (!canReveal) return code;

  return (
    <Dropdown
      trigger='contextMenu'
      droplist={
        <Menu
          onClickMenuItem={(key: string) => {
            if (key === 'revealInFolder') void reveal();
          }}
        >
          <Menu.Item key='revealInFolder'>{t('preview.openLocation')}</Menu.Item>
        </Menu>
      }
    >
      {code}
    </Dropdown>
  );
};

export default InlinePathCode;
