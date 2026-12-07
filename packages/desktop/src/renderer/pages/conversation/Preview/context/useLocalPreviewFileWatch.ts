/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { ChatFileRef } from '@/common/types/chatFile';
import { isElectronDesktop } from '@/renderer/utils/platform';
import { useEffect, useRef } from 'react';

/** Debounce: a save emits several fs events; one re-read per save is enough. */
const RELOAD_DEBOUNCE_MS = 350;

type WatchableTab = {
  content_type: string;
  metadata?: { fileRef?: ChatFileRef };
};

/**
 * Path the main-process watcher should follow for this tab, or `null`.
 *
 * Only markdown tabs whose ref carries an absolute host path qualify. Project
 * refs have no absolute path in the renderer (the backend resolves them) and
 * are already covered by the directory monitor; pdf/office render from their
 * own sources and have dedicated reload paths.
 */
export const resolveWatchablePreviewPath = (tab: WatchableTab | undefined): string | null => {
  if (!tab || tab.content_type !== 'markdown') return null;
  const ref = tab.metadata?.fileRef;
  if (!ref || (ref.kind !== 'local' && ref.kind !== 'upload')) return null;
  return /^(?:[A-Za-z]:[\\/]|\/)/.test(ref.path) ? ref.path : null;
};

type UseLocalPreviewFileWatchOptions = {
  tabId?: string;
  path: string | null;
  enabled?: boolean;
  /** Re-checked at event time: never clobber an editor with unsaved changes. */
  shouldReload: () => boolean;
  onChanged: () => void | Promise<void>;
};

/**
 * Watch the one `local`/`upload` markdown file the active preview tab shows.
 *
 * The watcher follows the tab: switching tabs or closing the panel unsubscribes
 * the previous path (and the main service closes the fs watcher), so nothing
 * keeps running for a document the user is no longer looking at. Non-Electron
 * builds (WebUI) have no main process and simply keep the manual refresh.
 */
export const useLocalPreviewFileWatch = ({
  tabId,
  path,
  enabled = true,
  shouldReload,
  onChanged,
}: UseLocalPreviewFileWatchOptions): void => {
  const shouldReloadRef = useRef(shouldReload);
  const onChangedRef = useRef(onChanged);
  shouldReloadRef.current = shouldReload;
  onChangedRef.current = onChanged;

  useEffect(() => {
    if (!enabled || !tabId || !path || !isElectronDesktop()) return;

    let cancelled = false;
    let watchId: string | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const clearTimer = (): void => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const off = ipcBridge.fileWatch.changed.on((event) => {
      if (!watchId || event.watchId !== watchId) return;
      if (!shouldReloadRef.current()) return;
      clearTimer();
      timer = setTimeout(() => {
        timer = null;
        void onChangedRef.current();
      }, RELOAD_DEBOUNCE_MS);
    });

    void ipcBridge.fileWatch.subscribe
      .invoke({ path })
      .then((result) => {
        if (!result?.watchId) return;
        // The tab switched while the subscribe was in flight — release it
        // immediately instead of leaking a watcher no effect will clean up.
        if (cancelled) {
          void ipcBridge.fileWatch.unsubscribe.invoke({ watchId: result.watchId }).catch(() => {});
          return;
        }
        watchId = result.watchId;
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      off();
      clearTimer();
      if (watchId) {
        void ipcBridge.fileWatch.unsubscribe.invoke({ watchId }).catch(() => {});
      }
    };
  }, [enabled, path, tabId]);
};
