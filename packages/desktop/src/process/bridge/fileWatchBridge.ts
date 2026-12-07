/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import * as fs from 'fs';
import * as path from 'path';
import { createFileWatchService, type FileWatchService } from '../services/fileWatchService';

/**
 * Main-process side of the preview's single-file watch.
 *
 * The renderer subscribes for the one `local`/`upload` markdown tab it is
 * showing; project files already ride the backend directory monitor. Paths are
 * resolved by the backend for project refs, but `local`/`upload` refs carry an
 * absolute host path directly, which is what this bridges to `fs.watch`.
 *
 * The service refcounts by path and the renderer unsubscribes on tab switch or
 * close, so no watcher outlives its tab.
 */
let service: FileWatchService | null = null;

export function initFileWatchBridge(): void {
  if (service) return;

  service = createFileWatchService({
    watch: (directory, listener) => fs.watch(directory, listener),
    onChange: (watchId, filePath) => {
      ipcBridge.fileWatch.changed.emit({ watchId, path: filePath });
    },
  });
  const active = service;

  ipcBridge.fileWatch.subscribe.provider(async ({ path: filePath }) => {
    // Only absolute paths are meaningful here — a relative path would make the
    // main process resolve against its own CWD, not the renderer's file.
    if (typeof filePath !== 'string' || !path.isAbsolute(filePath)) return null;
    try {
      return { watchId: active.subscribe(filePath) };
    } catch {
      // A path that disappeared between open and subscribe just keeps the tab on
      // the manual refresh control; there is nothing to tell the user.
      return null;
    }
  });

  ipcBridge.fileWatch.unsubscribe.provider(async ({ watchId }) => {
    if (typeof watchId === 'string') active.unsubscribe(watchId);
  });
}

export function disposeFileWatchBridge(): void {
  service?.dispose();
  service = null;
}
