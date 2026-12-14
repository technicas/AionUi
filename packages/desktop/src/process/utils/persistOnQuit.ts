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
const beforeQuitHooks = new Set<() => void>();
let installed = false;
let flushing = false;
let abandoned = false;

/**
 * Register a callback that runs synchronously at the start of before-quit,
 * before pending writes are inspected. Used by modules whose writes can be
 * scheduled at quit time (e.g. debounced window bounds) so they join the
 * drain window instead of racing it.
 */
export const registerBeforeQuitPersistence = (hook: () => void): (() => void) => {
  ensureHandlerInstalled();
  beforeQuitHooks.add(hook);
  return () => {
    beforeQuitHooks.delete(hook);
  };
};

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

const runAllBeforeQuitHooks = (): void => {
  for (const hook of beforeQuitHooks) {
    try {
      hook();
    } catch (error) {
      console.error('[AionUi] before-quit persistence hook failed:', error);
    }
  }
};

let hooksRanInCurrentEvent = false;
let hookEventEpoch = 0;

/**
 * Run registered before-quit hooks at most once per before-quit event.
 * Shared by quitCleanup (before its flush) and this module's own listener so
 * the ordering of the two listeners does not matter; the dedupe flag resets in
 * a microtask, allowing a later before-quit event to run the hooks again.
 */
export const runBeforeQuitHooks = (): void => {
  if (hooksRanInCurrentEvent) return;
  hooksRanInCurrentEvent = true;
  const epoch = ++hookEventEpoch;
  queueMicrotask(() => {
    if (hookEventEpoch === epoch) hooksRanInCurrentEvent = false;
  });
  runAllBeforeQuitHooks();
};

// Drive a quit-time drain loop. Whenever writes are still pending — including
// writes registered after an earlier batch settled (e.g. during backend
// shutdown) — it re-drains and only then calls app.quit(). That final quit
// re-enters before-quit, so any write registered in the tiny gap is handled by
// another round. Timeouts mark the flush abandoned so the next quit passes.
const requestQuitFlush = (): void => {
  if (flushing) return;
  flushing = true;
  void (async () => {
    try {
      while (!abandoned && pending.size > 0) {
        const settled = await flushPersistedWrites();
        if (!settled) break;
      }
    } finally {
      flushing = false;
      app.quit();
    }
  })();
};

const ensureHandlerInstalled = (): void => {
  if (installed) return;
  installed = true;
  app.on('before-quit', (event) => {
    runBeforeQuitHooks();
    if (abandoned || pending.size === 0) return;
    event.preventDefault();
    requestQuitFlush();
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
  beforeQuitHooks.clear();
  installed = false;
  flushing = false;
  abandoned = false;
  hooksRanInCurrentEvent = false;
  hookEventEpoch++;
};
