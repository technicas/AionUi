/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { localMock, httpMock, desktopRef } = vi.hoisted(() => ({
  localMock: vi.fn(async (_input: { path: string }) => true),
  httpMock: vi.fn(async (_path: string) => undefined),
  desktopRef: { current: true },
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    shell: {
      revealInFolderLocal: { invoke: localMock },
      showItemInFolder: { invoke: httpMock },
    },
  },
}));

vi.mock('@/renderer/utils/platform', () => ({
  isElectronDesktop: () => desktopRef.current,
}));

import { revealPathInFolder } from '@/renderer/utils/revealInFolder';

beforeEach(() => {
  localMock.mockClear();
  httpMock.mockClear();
  localMock.mockResolvedValue(true);
  desktopRef.current = true;
});

describe('revealPathInFolder', () => {
  it('uses the local main-process channel on Electron and never the HTTP backend', async () => {
    await expect(revealPathInFolder('/tmp/report.md')).resolves.toBe(true);

    expect(localMock).toHaveBeenCalledWith({ path: '/tmp/report.md' });
    expect(httpMock).not.toHaveBeenCalled();
  });

  it('propagates a rejection from the main process (relative or missing path)', async () => {
    localMock.mockResolvedValue(false);

    await expect(revealPathInFolder('relative/path.md')).resolves.toBe(false);
    expect(httpMock).not.toHaveBeenCalled();
  });

  it('falls back to the HTTP channel when the local channel is unavailable', async () => {
    localMock.mockRejectedValueOnce(new Error('no local handler'));

    await expect(revealPathInFolder('/tmp/report.md')).resolves.toBe(true);

    expect(httpMock).toHaveBeenCalledWith('/tmp/report.md');
  });

  it('falls back to the existing HTTP channel on WebUI', async () => {
    desktopRef.current = false;

    await expect(revealPathInFolder('/srv/report.md')).resolves.toBe(true);

    expect(httpMock).toHaveBeenCalledWith('/srv/report.md');
    expect(localMock).not.toHaveBeenCalled();
  });

  it('returns false for an empty path without any IPC', async () => {
    await expect(revealPathInFolder('')).resolves.toBe(false);
    expect(localMock).not.toHaveBeenCalled();
    expect(httpMock).not.toHaveBeenCalled();
  });
});
