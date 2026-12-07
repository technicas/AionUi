/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from 'crypto';
import * as path from 'path';

/**
 * Single-file watch for preview tabs that are outside any project root.
 *
 * Project files are covered by the backend directory monitor; `local`/`upload`
 * refs can live anywhere on the host, so the main process watches the file the
 * active preview tab shows. fs.watch is given the **parent directory** and the
 * events are filtered by basename: editors that save atomically write a temp
 * file and rename it over the target, which on several platforms ends the watch
 * when the file itself is watched.
 *
 * Injected `watch` keeps the reconciliation/refcount logic unit-testable without
 * touching the real filesystem.
 */

export type FileWatchSource = {
  close: () => void;
};

export type FileWatchFactory = (
  directory: string,
  listener: (eventType: string, filename: string | Buffer | null) => void
) => FileWatchSource;

export type FileWatchService = {
  /** Watch `filePath`; returns the id used to unsubscribe. */
  subscribe: (filePath: string) => string;
  unsubscribe: (watchId: string) => void;
  /** Close every watcher (app shutdown / tests). */
  dispose: () => void;
  /** Active watch ids, exposed for assertions. */
  activeIds: () => string[];
};

type PathEntry = {
  source: FileWatchSource;
  /** watch ids sharing this path — one watcher serves them all. */
  ids: Set<string>;
  debounce: ReturnType<typeof setTimeout> | null;
};

const WATCH_DEBOUNCE_MS = 120;

/** Case-insensitive on Windows/macOS so an editor's case fold does not miss. */
const sameName = (a: string, b: string): boolean =>
  process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;

export function createFileWatchService(options: {
  watch: FileWatchFactory;
  onChange: (watchId: string, filePath: string) => void;
}): FileWatchService {
  const byId = new Map<string, string>();
  const byPath = new Map<string, PathEntry>();

  const closeEntry = (filePath: string, entry: PathEntry): void => {
    if (entry.debounce) clearTimeout(entry.debounce);
    try {
      entry.source.close();
    } catch {
      // A watcher that already died must not break the caller's cleanup path.
    }
    byPath.delete(filePath);
  };

  const subscribe = (filePath: string): string => {
    const absolute = path.resolve(filePath);
    const watchId = randomUUID();
    byId.set(watchId, absolute);

    const existing = byPath.get(absolute);
    if (existing) {
      existing.ids.add(watchId);
      return watchId;
    }

    const directory = path.dirname(absolute);
    const base = path.basename(absolute);
    const entry: PathEntry = {
      source: { close: () => {} },
      ids: new Set([watchId]),
      debounce: null,
    };

    const onEvent = (_eventType: string, filename: string | Buffer | null): void => {
      // `null` means the platform cannot say which entry changed; treating that
      // as "maybe ours" is the only safe reading — a missed refresh shows a stale
      // document, an extra one costs a re-read.
      if (filename !== null && !sameName(String(filename), base)) return;
      if (entry.debounce) clearTimeout(entry.debounce);
      entry.debounce = setTimeout(() => {
        entry.debounce = null;
        for (const id of entry.ids) options.onChange(id, absolute);
      }, WATCH_DEBOUNCE_MS);
    };

    entry.source = options.watch(directory, onEvent);
    byPath.set(absolute, entry);
    return watchId;
  };

  const unsubscribe = (watchId: string): void => {
    const absolute = byId.get(watchId);
    if (!absolute) return;
    byId.delete(watchId);

    const entry = byPath.get(absolute);
    if (!entry) return;
    entry.ids.delete(watchId);
    if (entry.ids.size === 0) closeEntry(absolute, entry);
  };

  const dispose = (): void => {
    for (const [, entry] of byPath) {
      if (entry.debounce) clearTimeout(entry.debounce);
      try {
        entry.source.close();
      } catch {
        // ignore
      }
    }
    byPath.clear();
    byId.clear();
  };

  return { subscribe, unsubscribe, dispose, activeIds: () => [...byId.keys()] };
}
