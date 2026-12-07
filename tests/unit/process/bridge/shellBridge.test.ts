/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import * as path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type RevealHandler = (input: { path: string }) => boolean;

const { handlerRef, showItemInFolderMock } = vi.hoisted(() => ({
  handlerRef: { current: null as RevealHandler | null },
  showItemInFolderMock: vi.fn(),
}));

vi.mock('electron', () => ({
  shell: { showItemInFolder: showItemInFolderMock },
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    shell: {
      revealInFolderLocal: {
        provider: (handler: RevealHandler) => {
          handlerRef.current = handler;
        },
      },
    },
  },
}));

import { initShellBridge } from '@/process/bridge/shellBridge';

const existing = path.resolve(process.cwd(), 'package.json');

describe('shell.revealInFolderLocal IPC', () => {
  beforeEach(() => {
    handlerRef.current = null;
    showItemInFolderMock.mockClear();
    initShellBridge();
  });

  it('reveals an existing absolute path and reports success', () => {
    expect(handlerRef.current?.({ path: existing })).toBe(true);
    expect(showItemInFolderMock).toHaveBeenCalledWith(existing);
  });

  it('rejects a relative path without touching the shell', () => {
    expect(handlerRef.current?.({ path: 'package.json' })).toBe(false);
    expect(showItemInFolderMock).not.toHaveBeenCalled();
  });

  it('rejects a missing absolute path without touching the shell', () => {
    expect(handlerRef.current?.({ path: path.resolve(process.cwd(), 'missing-file.xyz') })).toBe(false);
    expect(showItemInFolderMock).not.toHaveBeenCalled();
  });

  it('rejects malformed input without touching the shell', () => {
    expect(handlerRef.current?.({ path: '' })).toBe(false);
    expect(handlerRef.current?.({ path: 42 as unknown as string })).toBe(false);
    expect(showItemInFolderMock).not.toHaveBeenCalled();
  });
});
