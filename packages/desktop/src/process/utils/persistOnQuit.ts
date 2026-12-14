/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tracks fire-and-forget persistence writes so they can finish flushing to
 * disk before the app exits. Without this, the last write triggered by an
 * action right before quit (e.g. ⌘Q immediately after a window resize or
 * a ⌘+ zoom shortcut) routinely loses the race against process teardown,
 * which manifests to the user as the setting "not being remembered".
 */

import { app } from 'electron';

const DEFAULT_FLUSH_TIMEOUT_MS = 5000;

const pending = new Set<Promise<unknown>>();
let installed = false;
let flushing = false;
let abandoned = false;

/**
 * Drain writes, including any registered while an earlier batch is settling.
 * Bounded by `timeoutMs`: a write that never settles must not prevent the app
 * from exiting (quitCleanup forces quit after its own timeout, and a second
 * before-quit must be allowed through once the flush is abandoned).
 * Returns true when every pending write settled, false on timeout.
 */
export const flushPersistedWrites = async (timeoutMs: number = DEFAULT_FLUSH_TIMEOUT_MS): Promise<boolean> => {
  if (pending.size === 0) return true;
  let timedOut = false;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timeoutId = setTimeout(() => {
      timedOut = true;
      abandoned = true;
      console.warn(`[AionUi] Pending persistence writes did not finish within ${timeoutMs}ms; abandoning flush`);
      resolve();
    }, timeoutMs);
  });
  try {
    while (pending.size > 0) {
      await Promise.race([Promise.allSettled(pending), timeout]);
      if (timedOut) return false;
    }
    return true;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
};

const ensureHandlerInstalled = (): void => {
  if (installed) return;
  installed = true;
  app.on('before-quit', (event) => {
    if (flushing) {
      if (pending.size > 0 && !abandoned) {
        event.preventDefault();
      }
      return;
    }
    if (pending.size === 0 || abandoned) return;
    flushing = true;
    event.preventDefault();
    void flushPersistedWrites().finally(() => {
      app.quit();
    });
  });
};

/**
 * Register a write so the app waits for it on quit. Errors are swallowed —
 * persistence callers are expected to log their own failures; the only role
 * here is to keep the process alive long enough for the write to land.
 */
export const trackPersistedWrite = (promise: Promise<unknown>): Promise<unknown> => {
  ensureHandlerInstalled();
  const tracked = promise.catch(() => {});
  pending.add(tracked);
  tracked.finally(() => pending.delete(tracked));
  return promise;
};

/** Test-only helper to reset module state between cases. */
export const __resetPersistOnQuitForTests = (): void => {
  pending.clear();
  installed = false;
  flushing = false;
  abandoned = false;
};
