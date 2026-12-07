/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { openExternalMock } = vi.hoisted(() => ({
  openExternalMock: vi.fn(async () => undefined),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    shell: { openExternal: { invoke: openExternalMock } },
  },
}));

import { isHttpUrl, openUrlInSystemBrowser } from '@/renderer/components/Markdown/openInSystemBrowser';

beforeEach(() => {
  openExternalMock.mockClear();
});

describe('isHttpUrl', () => {
  it.each(['https://example.com', 'http://127.0.0.1:3000/a?b=1'])('accepts %s', (url) => {
    expect(isHttpUrl(url)).toBe(true);
  });

  it.each(['mailto:a@b.com', 'file:///D:/a.md', 'javascript:alert(1)', 'vscode://settings', 'not a url'])(
    'rejects %s',
    (url) => {
      expect(isHttpUrl(url)).toBe(false);
    }
  );
});

describe('openUrlInSystemBrowser', () => {
  it('invokes the shell bridge for http(s) only', async () => {
    await expect(openUrlInSystemBrowser('https://example.com/x')).resolves.toBe(true);
    expect(openExternalMock).toHaveBeenCalledWith('https://example.com/x');

    openExternalMock.mockClear();
    await expect(openUrlInSystemBrowser('mailto:a@b.com')).resolves.toBe(false);
    await expect(openUrlInSystemBrowser('javascript:alert(1)')).resolves.toBe(false);
    await expect(openUrlInSystemBrowser('ftp://example.com')).resolves.toBe(false);
    expect(openExternalMock).not.toHaveBeenCalled();
  });
});
