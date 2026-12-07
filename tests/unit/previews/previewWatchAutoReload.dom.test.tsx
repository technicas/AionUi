/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

// REQ-013: a markdown preview that is already open must pick up an agent's
// write without the user pressing refresh. The directory watch is a real fs
// watch, so the panel re-reads clean markdown tabs on a change signal; a dirty
// tab keeps its edits and stays on the manual control.

import React from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { readContentMock } = vi.hoisted(() => ({
  readContentMock: vi.fn(async () => 'fresh content'),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    fileStream: { contentUpdate: { on: () => () => {} } },
    preview: { open: { on: () => () => {} } },
    fileWatch: {
      subscribe: { invoke: async () => null },
      unsubscribe: { invoke: async () => undefined },
      changed: { on: () => () => {} },
    },
    fs: {
      writeContent: { invoke: async () => true },
      getContentMetadata: { invoke: async () => null },
      readContent: { invoke: readContentMock },
      getFileMetadata: { invoke: async () => null },
      getImageBase64: { invoke: async () => null },
    },
  },
}));

import {
  PreviewProvider,
  usePreviewContext,
  type PreviewContextValue,
} from '@/renderer/pages/conversation/Preview/context/PreviewContext';
import { peKey } from '@/renderer/pages/conversation/explorer/explorerModel';
import {
  configurePreviewWatch,
  notifyPreviewWatchChange,
  resetPreviewWatch,
} from '@/renderer/pages/conversation/Preview/context/previewWatchStore';

let ctx: PreviewContextValue;
const Probe: React.FC = () => {
  ctx = usePreviewContext();
  return null;
};

const port = { subscribe: vi.fn(async () => ({ snapshots: [] })), unsubscribe: vi.fn() };

const openMarkdownTab = (): void => {
  act(() => {
    ctx.openPreview('old content', 'markdown', {
      title: 'report.md',
      file_name: 'report.md',
      fileRef: { kind: 'project', pe_id: 'peA', relative_path: 'docs/report.md' },
    });
  });
};

const emitModified = (name: string): void => {
  act(() => {
    notifyPreviewWatchChange(peKey('peA', 'docs'), { kind: 'files', names: [name] });
  });
};

beforeEach(() => {
  readContentMock.mockClear();
  localStorage.clear();
  configurePreviewWatch(port);
  resetPreviewWatch();
  port.subscribe.mockClear();
  port.unsubscribe.mockClear();
});

afterEach(() => {
  cleanup();
  resetPreviewWatch();
  configurePreviewWatch(null);
  localStorage.clear();
});

describe('markdown preview auto-refresh on a filesystem change', () => {
  it('re-reads a clean markdown tab without waiting for the user', async () => {
    render(
      <PreviewProvider>
        <Probe />
      </PreviewProvider>
    );
    openMarkdownTab();
    await waitFor(() => expect(port.subscribe).toHaveBeenCalled());

    emitModified('report.md');

    await waitFor(() => expect(ctx.tabs[0]?.content).toBe('fresh content'), { timeout: 2000 });
    expect(readContentMock).toHaveBeenCalled();
    expect(ctx.tabsWithUpdate.has(ctx.tabs[0].id)).toBe(false);
  });

  it('leaves a dirty tab alone so unsaved edits are never replaced', async () => {
    render(
      <PreviewProvider>
        <Probe />
      </PreviewProvider>
    );
    openMarkdownTab();
    await waitFor(() => expect(port.subscribe).toHaveBeenCalled());

    act(() => {
      ctx.updateContent('my unsaved edit');
    });
    expect(ctx.tabs[0]?.isDirty).toBe(true);

    emitModified('report.md');
    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(ctx.tabs[0]?.content).toBe('my unsaved edit');
    expect(readContentMock).not.toHaveBeenCalled();
    // Dirty tabs keep the amber refresh control.
    expect(ctx.tabsWithUpdate.has(ctx.tabs[0].id)).toBe(true);
  });

  it('does not re-read a tab when another file in the same directory changed', async () => {
    render(
      <PreviewProvider>
        <Probe />
      </PreviewProvider>
    );
    openMarkdownTab();
    await waitFor(() => expect(port.subscribe).toHaveBeenCalled());

    emitModified('other.md');
    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(ctx.tabs[0]?.content).toBe('old content');
    expect(readContentMock).not.toHaveBeenCalled();
  });
});
