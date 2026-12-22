/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import * as path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type PathExistsHandler = (input: { path: string }) => boolean;

const { pathExistsHandlerRef } = vi.hoisted(() => ({
  pathExistsHandlerRef: { current: null as PathExistsHandler | null },
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      listSkillFiles: { provider: vi.fn() },
      readSkillFile: { provider: vi.fn() },
      pathExists: {
        provider: (handler: PathExistsHandler) => {
          pathExistsHandlerRef.current = handler;
        },
      },
    },
    application: {
      updateSystemInfo: { provider: vi.fn() },
      getPath: { provider: vi.fn() },
    },
    cuaService: {
      detect: { provider: vi.fn() },
    },
  },
}));

vi.mock('@process/services/skills', () => ({
  createSkillFileService: () => ({ list: vi.fn(), read: vi.fn() }),
}));

vi.mock('@process/utils/initStorage', () => ({
  getSystemDir: vi.fn(),
  ProcessEnv: { set: vi.fn() },
}));

vi.mock('@process/utils', () => ({
  copyDirectoryRecursively: vi.fn(),
  getConfigPath: vi.fn(),
  getDataPath: vi.fn(),
  resolveCliSafePath: vi.fn(),
}));

import { initApplicationBridgeCore } from '@/process/bridge/applicationBridgeCore';

describe('fs.pathExists IPC', () => {
  beforeEach(() => {
    pathExistsHandlerRef.current = null;
    initApplicationBridgeCore();
  });

  it('registers a handler', () => {
    expect(pathExistsHandlerRef.current).toBeTypeOf('function');
  });

  it('accepts an existing absolute path', () => {
    const existing = path.resolve(process.cwd(), 'package.json');
    expect(pathExistsHandlerRef.current?.({ path: existing })).toBe(true);
  });

  it('rejects a missing absolute path', () => {
    expect(pathExistsHandlerRef.current?.({ path: path.resolve(process.cwd(), 'definitely-missing-file.xyz') })).toBe(
      false
    );
  });

  it('rejects relative input instead of resolving it against the main process CWD', () => {
    expect(pathExistsHandlerRef.current?.({ path: 'package.json' })).toBe(false);
  });

  it('rejects malformed input', () => {
    expect(pathExistsHandlerRef.current?.({ path: '' })).toBe(false);
    expect(pathExistsHandlerRef.current?.({ path: 42 as unknown as string })).toBe(false);
  });
});
