/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { isElectronDesktop } from '@/renderer/utils/platform';
import { Dropdown, Menu, Message } from '@arco-design/web-react';
import React, { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  resolveInlinePathAsync,
  type InlinePathMatch,
  type PathExistsProbe,
} from './inlinePathDetection';

type InlinePathCodeProps = {
  match: InlinePathMatch;
  /** Base directory for repository-relative paths. Absolute paths ignore it. */
  workspace?: string;
  /** Opens a file in the preview panel. Absent on surfaces without a preview. */
  onOpen?: (path: string) => void;
  className?: string;
  children?: React.ReactNode;
};

/**
 * An inline code span that turned out to be a file path.
 *
 * Resolution runs at click time, not at render time: the conversation workspace
 * may be the parent of several repositories, so the path is only turned into an
 * absolute one after probing the real candidates. Left click opens a file in the
 * existing preview panel; the context menu's "Show in folder" goes through the
 * backend shell endpoint, which canonicalises the path and rejects missing
 * entries. Nothing is opened or executed here.
 */
const InlinePathCode: React.FC<InlinePathCodeProps> = ({ match, workspace, onOpen, className, children }) => {
  const { t } = useTranslation();
  const desktop = isElectronDesktop();
  const hasBase = match.kind === 'absolute' || Boolean(workspace);
  const canOpen = Boolean(onOpen && !match.isDirectory && hasBase);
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

  const resolve = useCallback(() => resolveInlinePathAsync(match, workspace, probe), [match, workspace, probe]);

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
        reportFailure('preview.missingFile.title', attempted);
        return;
      }
      onOpen(resolved);
    },
    [canOpen, onOpen, resolve, reportFailure]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (!canOpen || !onOpen) return;
      event.preventDefault();
      void (async () => {
        const { path: resolved, attempted } = await resolve();
        if (!resolved) {
          reportFailure('preview.missingFile.title', attempted);
          return;
        }
        onOpen(resolved);
      })();
    },
    [canOpen, onOpen, resolve, reportFailure]
  );

  const reveal = useCallback(async () => {
    const { path: resolved, attempted } = await resolve();
    if (!resolved) {
      reportFailure('preview.openLocationFailed', attempted);
      return;
    }
    try {
      await ipcBridge.shell.showItemInFolder.invoke(resolved);
    } catch {
      reportFailure('preview.openLocationFailed', attempted);
    }
  }, [resolve, reportFailure]);

  const title = canOpen ? t('preview.openInPanelTooltip') : canReveal ? t('preview.openLocation') : undefined;

  const code = (
    <code
      className={className}
      style={{
        fontWeight: 'bold',
        ...(canOpen ? { cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: '2px' } : {}),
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
