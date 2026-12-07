/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { shell } from 'electron';
import fs from 'fs';
import path from 'path';

/**
 * Local shell actions that must run in the foreground Electron process.
 *
 * `shell.reveal-in-folder-local` exists because aioncore is a background
 * process: its SHOpenFolderAndSelectItems call can lose the Windows foreground
 * lock, leaving Explorer behind the app. Revealing from the main process (the
 * window the user just clicked in) avoids that restriction.
 *
 * The path is renderer-supplied, so it is validated here: absolute, existing,
 * returned as a boolean. Nothing is opened, read or executed.
 */
export function initShellBridge(): void {
  ipcBridge.shell.revealInFolderLocal.provider(({ path: target }) => {
    if (typeof target !== 'string' || !path.isAbsolute(target)) return false;
    try {
      if (!fs.existsSync(target)) return false;
    } catch {
      return false;
    }
    shell.showItemInFolder(target);
    return true;
  });
}
