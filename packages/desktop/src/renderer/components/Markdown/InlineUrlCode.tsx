/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { isElectronDesktop } from '@/renderer/utils/platform';
import { Dropdown, Menu } from '@arco-design/web-react';
import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { isHttpUrl, openUrlInSystemBrowser } from './openInSystemBrowser';

type InlineUrlCodeProps = {
  url: string;
  /** Existing left-click behaviour: preview browser tab, else system browser. */
  onOpen?: (url: string) => void;
  className?: string;
  children?: React.ReactNode;
};

/**
 * An inline code span whose content is an http(s) URL.
 *
 * Left click keeps the existing behaviour. The context menu hands the URL to
 * the system default browser through the shell bridge; only http(s) reaches it,
 * and the menu is Electron-only because the WebUI build has no local shell.
 */
const InlineUrlCode: React.FC<InlineUrlCodeProps> = ({ url, onOpen, className, children }) => {
  const { t } = useTranslation();
  const clickable = Boolean(onOpen) && isHttpUrl(url);

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      if (!clickable || !onOpen) return;
      event.preventDefault();
      event.stopPropagation();
      onOpen(url);
    },
    [clickable, onOpen, url]
  );

  const openInBrowser = useCallback(() => {
    void openUrlInSystemBrowser(url).catch(() => {
      console.error('[inline-url] failed to open URL in system browser');
    });
  }, [url]);

  const code = (
    <code
      className={className}
      style={{
        fontWeight: 'bold',
        ...(clickable ? { cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: '2px' } : {}),
      }}
      title={clickable ? url : undefined}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? handleClick : undefined}
    >
      {children}
    </code>
  );

  if (!isElectronDesktop() || !isHttpUrl(url)) return code;

  return (
    <Dropdown
      trigger='contextMenu'
      droplist={
        <Menu
          onClickMenuItem={(key: string) => {
            if (key === 'openInSystemBrowser') openInBrowser();
          }}
        >
          <Menu.Item key='openInSystemBrowser'>{t('common.openInSystemBrowser')}</Menu.Item>
        </Menu>
      }
    >
      {code}
    </Dropdown>
  );
};

export default InlineUrlCode;
