/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { appHandlers, appQuit } = vi.hoisted(() => ({
  appHandlers: {} as Record<string, Array<(...args: unknown[]) => void>>,
  appQuit: vi.fn(),
}));

const fireAppEvent = (event: string, ...args: unknown[]) => {
  for (const fn of appHandlers[event] ?? []) fn(...args);
};

vi.mock('electron', () => ({
  app: {
    on: (event: string, fn: (...args: unknown[]) => void) => {
      (appHandlers[event] ??= []).push(fn);
    },
    quit: appQuit,
  },
}));

import { trackPersistedWrite, flushPersistedWrites, __resetPersistOnQuitForTests } from '@/process/utils/persistOnQuit';

describe('persistOnQuit', () => {
  beforeEach(() => {
    for (const key of Object.keys(appHandlers)) delete appHandlers[key];
    appQuit.mockReset();
    __resetPersistOnQuitForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('defers app.quit until a pending write resolves', async () => {
    let resolveWrite: (() => void) | undefined;
    trackPersistedWrite(
      new Promise<void>((r) => {
        resolveWrite = r;
      })
    );

    const preventDefault = vi.fn();
    fireAppEvent('before-quit', { preventDefault });
    expect(preventDefault).toHaveBeenCalled();
    expect(appQuit).not.toHaveBeenCalled();

    resolveWrite?.();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(appQuit).toHaveBeenCalled();
  });

  it('does not block quit when no writes are pending', async () => {
    // Track a write and let it settle so the pending set is empty.
    trackPersistedWrite(Promise.resolve());
    await Promise.resolve();
    await Promise.resolve();

    const preventDefault = vi.fn();
    fireAppEvent('before-quit', { preventDefault });
    expect(preventDefault).not.toHaveBeenCalled();
  });

  it('also drains writes added while an earlier write is flushing', async () => {
    let finishFirst: (() => void) | undefined;
    let finishSecond: (() => void) | undefined;
    trackPersistedWrite(
      new Promise<void>((resolve) => {
        finishFirst = resolve;
      })
    );
    fireAppEvent('before-quit', { preventDefault: vi.fn() });
    trackPersistedWrite(
      new Promise<void>((resolve) => {
        finishSecond = resolve;
      })
    );
    finishFirst?.();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(appQuit).not.toHaveBeenCalled();
    finishSecond?.();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(appQuit).toHaveBeenCalledTimes(1);
  });

  it('flushPersistedWrites resolves true once pending writes settle', async () => {
    let finishWrite: (() => void) | undefined;
    trackPersistedWrite(
      new Promise<void>((resolve) => {
        finishWrite = resolve;
      })
    );
    const flush = flushPersistedWrites(1000);
    finishWrite?.();
    await expect(flush).resolves.toBe(true);
  });

  it('bounds flushPersistedWrites and marks the pending flush as abandoned', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    trackPersistedWrite(new Promise<void>(() => {}));
    const flushResult = flushPersistedWrites(1000);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(flushResult).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('abandoning flush'));
    // Once abandoned, before-quit must not block the exit again.
    const prevented = vi.fn();
    fireAppEvent('before-quit', { preventDefault: prevented });
    expect(prevented).not.toHaveBeenCalled();
  });

  it('lets the app quit after its own flush times out', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    trackPersistedWrite(new Promise<void>(() => {}));
    const firstPrevented = vi.fn();
    fireAppEvent('before-quit', { preventDefault: firstPrevented });
    expect(firstPrevented).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('abandoning flush'));
    expect(appQuit).toHaveBeenCalledTimes(1);
    const secondPrevented = vi.fn();
    fireAppEvent('before-quit', { preventDefault: secondPrevented });
    expect(secondPrevented).not.toHaveBeenCalled();
  });

  it('still allows quit when a tracked write rejects', async () => {
    let rejectWrite: ((reason: Error) => void) | undefined;
    trackPersistedWrite(
      new Promise<void>((_resolve, reject) => {
        rejectWrite = reject;
      })
    );

    const preventDefault = vi.fn();
    fireAppEvent('before-quit', { preventDefault });
    expect(preventDefault).toHaveBeenCalled();

    rejectWrite?.(new Error('disk full'));
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(appQuit).toHaveBeenCalled();
  });

  it('keeps blocking repeated before-quit events while writes are still flushing', async () => {
    let resolveWrite: (() => void) | undefined;
    trackPersistedWrite(
      new Promise<void>((resolve) => {
        resolveWrite = resolve;
      })
    );

    const firstPreventDefault = vi.fn();
    fireAppEvent('before-quit', { preventDefault: firstPreventDefault });
    expect(firstPreventDefault).toHaveBeenCalled();

    const secondPreventDefault = vi.fn();
    fireAppEvent('before-quit', { preventDefault: secondPreventDefault });
    expect(secondPreventDefault).toHaveBeenCalled();
    expect(appQuit).not.toHaveBeenCalled();

    resolveWrite?.();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(appQuit).toHaveBeenCalled();
  });
});
