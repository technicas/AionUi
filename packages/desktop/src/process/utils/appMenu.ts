/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { MenuItemConstructorOptions } from 'electron';
import { Menu, app } from 'electron';
import { getZoomFactor, setZoomFactorPersisted, UI_SCALE_STEP } from './zoom';

export function setupApplicationMenu(): void {
  const isMac = process.platform === 'darwin';

  const template: MenuItemConstructorOptions[] = [];

  if (isMac) {
    template.push({
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    });
  }

  template.push({
    label: 'Edit',
    submenu: [
      { role: 'undo' },
      { role: 'redo' },
      { type: 'separator' },
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
      ...(isMac
        ? ([{ role: 'pasteAndMatchStyle' }, { role: 'delete' }, { role: 'selectAll' }] as MenuItemConstructorOptions[])
        : ([{ role: 'delete' }, { type: 'separator' }, { role: 'selectAll' }] as MenuItemConstructorOptions[])),
    ],
  });

  template.push({
    label: 'View',
    submenu: [
      { role: 'reload' },
      { role: 'forceReload' },
      { role: 'toggleDevTools' },
      { type: 'separator' },
      /**
       * 原生 role（resetZoom/zoomIn/zoomOut）由 Chromium 直接改 WebContents 倍率，绕过
       * AionUI 的共享缩放状态与 `ui.zoomFactor` 持久化（#4410）。改为 click 后统一走
       * `setZoomFactorPersisted`。
       *
       * 刻意不加 accelerator：Ctrl/Cmd +/-/0 仍由 `attachZoomShortcutsToWindow` 的
       * before-input-event 处理；两者都挂会让一次按键触发两档。
       *
       * The native roles bypassed AionUI's shared zoom state/persistence (#4410), so these
       * are explicit clicks now. No accelerators on purpose: the keyboard path stays in
       * `attachZoomShortcutsToWindow`; having both would double-step each keypress.
       */
      { label: 'Actual Size', click: () => void setZoomFactorPersisted(1.0) },
      { label: 'Zoom In', click: () => void setZoomFactorPersisted(getZoomFactor() + UI_SCALE_STEP) },
      { label: 'Zoom Out', click: () => void setZoomFactorPersisted(getZoomFactor() - UI_SCALE_STEP) },
      { type: 'separator' },
      { role: 'togglefullscreen' },
    ],
  });

  template.push({
    label: 'Help',
    submenu: [
      {
        label: 'Check for Updates...',
        click: () => {
          ipcBridge.update.open.emit({ source: 'menu' });
        },
      },
    ],
  });

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}
