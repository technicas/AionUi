/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * #4410：原生 View 菜单的缩放曾经绕过 AionUi 的共享状态与持久化。现在三个菜单项走
 * `setZoomFactorPersisted`：内存值、持久化 `ui.zoomFactor` 一致；Actual Size=1.0，
 * 键盘 Ctrl+0 仍重置到 0.95；菜单项不得带 accelerator（否则与 before-input-event 双触发）。
 *
 * #4410: the native View menu used to bypass the shared zoom state and persistence. The
 * three items now go through `setZoomFactorPersisted`, keeping memory and `ui.zoomFactor`
 * in sync; Actual Size=1.0 while Ctrl+0 still resets to 0.95; no accelerators (double-trigger).
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuItemConstructorOptions } from 'electron';

const mocks = vi.hoisted(() => ({
  template: [] as MenuItemConstructorOptions[],
  persistSet: vi.fn().mockResolvedValue(undefined),
  trackPersistedWrite: vi.fn((promise: Promise<unknown>) => promise),
}));

vi.mock('electron', () => ({
  app: { name: 'AionUi' },
  Menu: {
    buildFromTemplate: (template: MenuItemConstructorOptions[]) => {
      mocks.template = template;
      return {};
    },
    setApplicationMenu: vi.fn(),
  },
  BrowserWindow: { getAllWindows: () => [] },
}));

vi.mock('@/common', () => ({
  ipcBridge: { update: { open: { emit: vi.fn() } } },
}));

vi.mock('@process/utils/initStorage', () => ({
  ProcessConfig: { set: mocks.persistSet },
}));

vi.mock('@process/utils/persistOnQuit', () => ({
  trackPersistedWrite: mocks.trackPersistedWrite,
}));

import { setupApplicationMenu } from '@process/utils/appMenu';
import {
  attachZoomShortcutsToWindow,
  getZoomFactor,
  initializeZoomFactor,
  setZoomFactorPersisted,
  UI_SCALE_STEP,
} from '@process/utils/zoom';

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const viewMenuItems = () => {
  setupApplicationMenu();
  const view = mocks.template.find((item) => item.label === 'View');
  return (view?.submenu ?? []) as MenuItemConstructorOptions[];
};

const clickItem = async (label: string) => {
  const item = viewMenuItems().find((entry) => entry.label === label);
  if (!item?.click) throw new Error(`Missing menu item or click handler: ${label}`);
  await (item.click as () => void | Promise<void>)();
  await flush();
};

describe('View menu zoom (#4410)', () => {
  beforeEach(() => {
    mocks.persistSet.mockClear();
    mocks.trackPersistedWrite.mockClear();
    initializeZoomFactor(undefined);
  });

  it('Actual Size applies 100% and persists it', async () => {
    initializeZoomFactor(1.2);

    await clickItem('Actual Size');

    expect(getZoomFactor()).toBe(1.0);
    expect(mocks.persistSet).toHaveBeenCalledWith('ui.zoomFactor', 1.0);
  });

  it('Zoom In / Zoom Out step through the shared setter and persist each value', async () => {
    initializeZoomFactor(1.0);

    await clickItem('Zoom In');
    expect(getZoomFactor()).toBeCloseTo(1.0 + UI_SCALE_STEP);
    expect(mocks.persistSet).toHaveBeenLastCalledWith('ui.zoomFactor', 1.0 + UI_SCALE_STEP);

    await clickItem('Zoom Out');
    expect(getZoomFactor()).toBeCloseTo(1.0);
    expect(mocks.persistSet).toHaveBeenLastCalledWith('ui.zoomFactor', 1.0);
  });

  it('does not add accelerators, so the keyboard path cannot double-trigger', () => {
    const items = viewMenuItems();
    for (const label of ['Actual Size', 'Zoom In', 'Zoom Out']) {
      const item = items.find((entry) => entry.label === label);
      expect(item).toBeDefined();
      expect(item?.role).toBeUndefined();
      expect(item?.accelerator).toBeUndefined();
    }
  });

  it('keeps Ctrl+0 at the 0.95 default, synced to the same persisted state', async () => {
    initializeZoomFactor(1.2);
    let handler: ((event: { preventDefault: () => void }, input: unknown) => void) | undefined;
    const win = {
      webContents: {
        on: (event: string, callback: typeof handler) => {
          if (event === 'before-input-event') handler = callback;
        },
      },
    };

    attachZoomShortcutsToWindow(win as never, (factor) => setZoomFactorPersisted(factor));
    handler?.(
      { preventDefault: vi.fn() },
      { type: 'keyDown', key: '0', code: 'Digit0', control: true, meta: false, alt: false, isComposing: false }
    );
    await flush();

    expect(getZoomFactor()).toBe(0.95);
    expect(mocks.persistSet).toHaveBeenLastCalledWith('ui.zoomFactor', 0.95);
  });
});
