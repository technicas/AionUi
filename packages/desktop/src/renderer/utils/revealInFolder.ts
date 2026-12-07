/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { isElectronDesktop } from './platform';

/**
 * Reveal an existing file in the OS file manager.
 *
 * Electron: the main process performs the reveal locally, because aioncore runs
 * as a background process and can lose the Windows foreground lock. WebUI has
 * no main process, so it keeps the backend HTTP channel. Returns false when the
 * renderer path was empty or the main process rejected it (relative / missing).
 */
export const revealPathInFolder = async (filePath: string): Promise<boolean> => {
  if (!filePath) return false;
  if (isElectronDesktop()) {
    const local = ipcBridge.shell.revealInFolderLocal;
    if (local) {
      try {
        // `false` is an authoritative answer from the main process (relative or
        // missing path); a thrown error means the channel is unavailable, in
        // which case the backend route is still worth trying.
        return await local.invoke({ path: filePath });
      } catch {
        // fall through to the HTTP channel
      }
    }
  }
  await ipcBridge.shell.showItemInFolder.invoke(filePath);
  return true;
};
