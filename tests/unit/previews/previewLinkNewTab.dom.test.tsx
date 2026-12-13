/**
 * @license
 * Copyright 2026 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { type ReactNode } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreviewProvider, usePreviewContext } from '@/renderer/pages/conversation/Preview/context/PreviewContext';
import { useProjectFilePreview } from '@/renderer/pages/conversation/Preview/hooks/useProjectFilePreview';
import { useLocalFilePreview } from '@/renderer/pages/conversation/Preview/hooks/useLocalFilePreview';

vi.mock('@/common', () => ({
  ipcBridge: {
    fileStream: {
      contentUpdate: { on: vi.fn(() => vi.fn()) },
    },
    preview: {
      open: { on: vi.fn(() => vi.fn()) },
    },
    fs: {
      writeFile: { invoke: vi.fn() },
      getFileMetadata: { invoke: vi.fn() },
      readFile: { invoke: vi.fn() },
      getImageBase64: { invoke: vi.fn() },
    },
    fileWatch: {
      changed: { on: vi.fn(() => vi.fn()) },
      subscribe: { invoke: vi.fn(async () => ({ watchId: 'watch-1' })) },
      unsubscribe: { invoke: vi.fn(async () => undefined) },
    },
  },
}));

vi.mock('@/renderer/utils/emitter', () => ({
  emitter: {
    on: vi.fn(),
    off: vi.fn(),
  },
}));

vi.mock('@/renderer/utils/file/previewPayload', () => ({
  resolvePreviewPayload: vi.fn(async (fileRef: { relative_path?: string; path?: string }) => ({
    content: `# ${fileRef.relative_path ?? fileRef.path ?? ''}`,
    oversized: false,
  })),
  upgradeFileRef: vi.fn(async (fileRef: unknown) => fileRef),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en' },
  }),
}));

const wrapper = ({ children }: { children: ReactNode }) => <PreviewProvider>{children}</PreviewProvider>;

const useLinkHooks = () => ({
  project: useProjectFilePreview(),
  local: useLocalFilePreview('/workspace'),
  preview: usePreviewContext(),
});

const tabNames = (tabs: ReturnType<typeof usePreviewContext>['tabs']) =>
  tabs.map((tab) => tab.metadata?.file_name ?? tab.title);

describe('preview link entry points open a new tab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('keeps the source tab and activates the newly opened project document', async () => {
    const { result } = renderHook(useLinkHooks, { wrapper });

    await act(async () => {
      await result.current.project('pe-1', 'docs/a.md');
    });
    expect(tabNames(result.current.preview.tabs)).toEqual(['a.md']);

    await act(async () => {
      await result.current.project('pe-1', 'docs/b.md');
    });

    expect(tabNames(result.current.preview.tabs)).toEqual(['a.md', 'b.md']);
    expect(result.current.preview.activeTab?.metadata?.file_name).toBe('b.md');
  });

  it('reuses the already-open tab on a second click instead of adding another', async () => {
    const { result } = renderHook(useLinkHooks, { wrapper });

    await act(async () => {
      await result.current.project('pe-1', 'docs/a.md');
    });
    await act(async () => {
      await result.current.project('pe-1', 'docs/b.md');
    });
    await act(async () => {
      await result.current.project('pe-1', 'docs/b.md');
    });

    expect(tabNames(result.current.preview.tabs)).toEqual(['a.md', 'b.md']);
    expect(result.current.preview.activeTab?.metadata?.file_name).toBe('b.md');
  });

  it('opens a chat file chip in a new tab without replacing the current preview', async () => {
    const { result } = renderHook(useLinkHooks, { wrapper });

    await act(async () => {
      await result.current.project('pe-1', 'docs/a.md');
    });
    await act(async () => {
      await result.current.local('/workspace/c.md');
    });

    expect(tabNames(result.current.preview.tabs)).toEqual(['a.md', 'c.md']);
    expect(result.current.preview.activeTab?.metadata?.file_name).toBe('c.md');
  });
});
