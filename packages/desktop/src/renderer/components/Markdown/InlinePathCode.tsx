/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { isElectronDesktop } from '@/renderer/utils/platform';
import { Dropdown, Menu, Message } from '@arco-design/web-react';
import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { InlinePathMatch } from './inlinePathDetection';

type InlinePathCodeProps = {
  match: InlinePathMatch;
  /** Absolute path, or null when a relative path had no workspace to resolve against. */
  resolvedPath: string | null;
  /** Opens a file in the preview panel. Absent on surfaces without a preview. */
  onOpen?: (path: string) => void;
  className?: string;
  children?: React.ReactNode;
};

/**
 * An inline code span that turned out to be a file path.
 *
 * Left click opens the file in the existing preview panel (files only — a
 * directory has nothing to preview, so it keeps the right-click action). The
 * context menu's "Show in folder" goes through the backend shell endpoint,
 * which canonicalises the path and rejects missing entries; only an absolute
 * path is ever sent, and nothing is opened or executed here.
 */
const InlinePathCode: React.FC<InlinePathCodeProps> = ({ match, resolvedPath, onOpen, className, children }) => {
  const { t } = useTranslation();
  const canOpen = Boolean(onOpen && resolvedPath && !match.isDirectory);
  const canReveal = Boolean(resolvedPath) && isElectronDesktop();

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      if (!canOpen || !resolvedPath || !onOpen) return;
      event.preventDefault();
      event.stopPropagation();
      onOpen(resolvedPath);
    },
    [canOpen, onOpen, resolvedPath]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (!canOpen || !resolvedPath || !onOpen) return;
      event.preventDefault();
      onOpen(resolvedPath);
    },
    [canOpen, onOpen, resolvedPath]
  );

  const reveal = useCallback(() => {
    if (!resolvedPath) return;
    void ipcBridge.shell.showItemInFolder.invoke(resolvedPath).catch(() => {
      try {
        Message.error(t('preview.openLocationFailed'));
      } catch {
        // Arco portals can miss the Shadow DOM; the failure is non-critical.
        console.error('[inline-path] failed to reveal path');
      }
    });
  }, [resolvedPath, t]);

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
            if (key === 'revealInFolder') reveal();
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
