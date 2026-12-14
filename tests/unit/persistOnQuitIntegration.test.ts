/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * End-to-end quit flow: real persistOnQuit + real installQuitCleanup, wired
 * through the same fake Electron before-quit chain.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type BeforeQuitHandler = (event: { preventDefault: () => void }) => void;

const { appHandlers, appQuit, quitEvents, displaysState } = vi.hoisted(() => ({
  appHandlers: {} as Record<string, BeforeQuitHandler[]>,
  appQuit: vi.fn(),
  quitEvents: [] as Array<{ prevented: boolean }>,
  displaysState: {
    list: [
      {
        workArea: { x: 0, y: 0, width: 1920, height: 1080 },
        workAreaSize: { width: 1920, height: 1080 },
      },
    ],
  },
}));

const fireBeforeQuit = (): { prevented: boolean } => {
  const record = { prevented: false };
  const event = {
    preventDefault: () => {
      record.prevented = true;
    },
  };
  for (const handler of appHandlers['before-quit'] ?? []) handler(event);
  return record;
};

vi.mock('electron', () => ({
  app: {
    on: (event: string, fn: BeforeQuitHandler) => {
      (appHandlers[event] ??= []).push(fn);
    },
    quit: () => {
      appQuit();
      const record = { prevented: false };
      const event = {
        preventDefault: () => {
          record.prevented = true;
        },
      };
      quitEvents.push(record);
      for (const handler of appHandlers['before-quit'] ?? []) handler(event);
    },
  },
  screen: {
    getPrimaryDisplay: () => displaysState.list[0],
    getAllDisplays: () => displaysState.list,
  },
}));

import { app } from 'electron';
import {
  __resetPersistOnQuitForTests,
  flushPersistedWrites,
  registerBeforeQuitPersistence,
  runBeforeQuitHooks,
  trackPersistedWrite,
} from '@/process/utils/persistOnQuit';
import { installQuitCleanup } from '@/process/startup/quitCleanup';
import { attachWindowBoundsPersistence, loadSavedWindowBounds } from '@/process/utils/windowBounds';

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

function setup(stopBackend: () => Promise<void> = async () => {}) {
  __resetPersistOnQuitForTests();
  for (const key of Object.keys(appHandlers)) delete appHandlers[key];
  appQuit.mockReset();
  quitEvents.length = 0;
  const stopBackendMock = vi.fn(stopBackend);
  installQuitCleanup({
    onBeforeQuit: (handler) => {
      (appHandlers['before-quit'] ??= []).push(handler);
    },
    quitApp: () => (app as unknown as { quit: () => void }).quit(),
    setIsQuitting: vi.fn(),
    markExplicitQuit: vi.fn(),
    destroyTray: vi.fn(),
    disposeCronResumeListener: vi.fn(),
    runBeforeQuitHooks,
    flushPendingWrites: flushPersistedWrites,
    stopBackend: stopBackendMock,
    destroyPetWindow: vi.fn(),
    logInfo: vi.fn(),
    logWarn: vi.fn(),
    logError: vi.fn(),
  });
  return { stopBackend: stopBackendMock };
}

describe('quit persistence integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    __resetPersistOnQuitForTests();
  });

  it('waits for pending writes before stopping the backend and allows the final quit', async () => {
    const { stopBackend } = setup();
    let finishWrite: (() => void) | undefined;
    trackPersistedWrite(
      new Promise<void>((resolve) => {
        finishWrite = resolve;
      })
    );

    fireBeforeQuit();
    await tick();
    expect(stopBackend).not.toHaveBeenCalled();
    expect(appQuit).not.toHaveBeenCalled();

    finishWrite?.();
    await vi.waitFor(() => expect(stopBackend).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(appQuit).toHaveBeenCalled());
    expect(quitEvents.some((event) => !event.prevented)).toBe(true);
  });

  it('drains writes registered while the backend is shutting down', async () => {
    let finishBackend: (() => void) | undefined;
    const { stopBackend } = setup(
      () =>
        new Promise<void>((resolve) => {
          finishBackend = resolve;
        })
    );
    trackPersistedWrite(Promise.resolve());

    fireBeforeQuit();
    await vi.waitFor(() => expect(stopBackend).toHaveBeenCalledTimes(1));

    let finishLateWrite: (() => void) | undefined;
    trackPersistedWrite(
      new Promise<void>((resolve) => {
        finishLateWrite = resolve;
      })
    );
    finishBackend?.();
    await tick();

    // The late write must be drained before the process is allowed to exit.
    const allowedAfterBackend = quitEvents.some((event) => !event.prevented);
    expect(allowedAfterBackend).toBe(false);

    finishLateWrite?.();
    await vi.waitFor(() => expect(quitEvents.some((event) => !event.prevented)).toBe(true));
  });

  it('stays bounded and eventually allows quit when a write hangs across repeated before-quit events', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { stopBackend } = setup();
    trackPersistedWrite(new Promise<void>(() => {}));

    fireBeforeQuit();
    fireBeforeQuit();
    fireBeforeQuit();

    await vi.advanceTimersByTimeAsync(10_000);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('abandoning flush'));
    expect(stopBackend).toHaveBeenCalledTimes(1);
    expect(appQuit).toHaveBeenCalled();
    expect(quitEvents.some((event) => !event.prevented)).toBe(true);
  });

  it('flushes debounced window bounds before the quit drain begins', async () => {
    const { stopBackend } = setup();
    loadSavedWindowBounds(undefined);
    let finishPersist: (() => void) | undefined;
    const persist = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishPersist = resolve;
        })
    );
    const handlers: Record<string, Array<() => void>> = {};
    const win = {
      isDestroyed: () => false,
      isMaximized: () => false,
      isFullScreen: () => false,
      isMinimized: () => false,
      getNormalBounds: () => ({ x: 12, y: 34, width: 1200, height: 800 }),
      on: (event: string, fn: () => void) => {
        (handlers[event] ??= []).push(fn);
      },
    };
    attachWindowBoundsPersistence(win as never, persist);
    for (const fn of handlers.resize ?? []) fn();

    const record = fireBeforeQuit();
    expect(record.prevented).toBe(true);
    expect(persist).toHaveBeenCalledWith({ x: 12, y: 34, width: 1200, height: 800 });
    await tick();
    expect(stopBackend).not.toHaveBeenCalled();
    expect(quitEvents.some((event) => !event.prevented)).toBe(false);

    finishPersist?.();
    await vi.waitFor(() => expect(stopBackend).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(appQuit).toHaveBeenCalled());
    expect(quitEvents.some((event) => !event.prevented)).toBe(true);
  });

  it('drains hook-registered writes before stopping the backend', async () => {
    const { stopBackend } = setup();
    let finishHookWrite: (() => void) | undefined;
    let hookWrites = 0;
    registerBeforeQuitPersistence(() => {
      hookWrites += 1;
      if (hookWrites > 1) return;
      trackPersistedWrite(
        new Promise<void>((resolve) => {
          finishHookWrite = resolve;
        })
      );
    });

    fireBeforeQuit();
    await tick();
    expect(stopBackend).not.toHaveBeenCalled();
    expect(quitEvents.some((event) => !event.prevented)).toBe(false);

    finishHookWrite?.();
    await vi.waitFor(() => expect(stopBackend).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(quitEvents.some((event) => !event.prevented)).toBe(true));
  });
});
