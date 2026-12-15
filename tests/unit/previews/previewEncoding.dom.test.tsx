/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

// BUG-151: the panel shows a non-UTF-8 encoding badge, and a save refused with
// ENCODING_UNMAPPABLE surfaces the dedicated message while keeping the edit.

import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import enPreview from '@/renderer/services/i18n/locales/en-US/preview.json';

const h = vi.hoisted(() => ({
  writeContent: vi.fn(),
  getContentMetadata: vi.fn(),
}));

const readKey = (messages: Record<string, unknown>, key: string): unknown => {
  let cursor: unknown = messages;
  for (const part of key.split('.')) {
    if (typeof cursor !== 'object' || cursor === null) return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const relative = key.startsWith('preview.') ? key.slice('preview.'.length) : key;
      const template = readKey(enPreview, relative);
      if (typeof template !== 'string') return options?.defaultValue ?? key;
      return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(options?.[name] ?? ''));
    },
    i18n: { language: 'en-US' },
  }),
}));

vi.mock('@/renderer/hooks/context/ThemeContext', () => ({
  useThemeContext: () => ({ theme: 'light' }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    fileStream: { contentUpdate: { on: () => () => {} } },
    preview: { open: { on: () => () => {} } },
    shell: { openFile: { invoke: async () => undefined } },
    fs: {
      writeContent: { invoke: h.writeContent },
      getContentMetadata: { invoke: h.getContentMetadata },
      readContent: { invoke: async () => null },
      readTextContent: { invoke: async () => ({ content: '', encoding: 'utf-8', bom: false }) },
      openSystem: { invoke: async () => undefined },
      writeFile: { invoke: async () => true },
      getFileMetadata: { invoke: async () => null },
      getImageBase64: { invoke: async () => null },
    },
  },
}));

import PreviewPanel from '@/renderer/pages/conversation/Preview/components/PreviewPanel/PreviewPanel';
import {
  PreviewProvider,
  usePreviewContext,
  type PreviewContextValue,
} from '@/renderer/pages/conversation/Preview/context/PreviewContext';

let ctx: PreviewContextValue;
const Probe: React.FC = () => {
  ctx = usePreviewContext();
  return null;
};

const Harness: React.FC<{ showPanel: boolean }> = ({ showPanel }) => (
  <PreviewProvider>
    <Probe />
    {showPanel ? <PreviewPanel /> : null}
  </PreviewProvider>
);

const fileRef = { kind: 'project' as const, pe_id: 'peA', relative_path: '2.php' };

const openTab = (meta: Record<string, unknown> = {}): void => {
  act(() => {
    ctx.openPreview('<?php echo "hi";', 'code', {
      title: '2.php',
      file_name: '2.php',
      fileRef,
      language: 'php',
      lastModified: 1_700_000_000_000,
      ...meta,
    });
  });
};

const unmappableError = (): Error => {
  const err = new Error('Backend PUT failed (422)');
  Object.assign(err, {
    name: 'BackendHttpError',
    status: 422,
    code: 'ENCODING_UNMAPPABLE',
    details: { encoding: 'gbk' },
  });
  return err;
};

beforeEach(() => {
  localStorage.clear();
  h.writeContent.mockReset().mockResolvedValue(true);
  h.getContentMetadata.mockReset().mockResolvedValue({
    name: '2.php',
    path: '/abs/2.php',
    size: 20,
    type: 'file',
    lastModified: 1_700_000_005_000,
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('preview encoding badge and unmappable save (BUG-151)', () => {
  it('shows the GBK badge for a GBK tab', async () => {
    const { rerender } = render(<Harness showPanel={false} />);
    openTab({ encoding: 'gbk', bom: false });
    act(() => rerender(<Harness showPanel />));

    await waitFor(() => expect(screen.getByTestId('preview-encoding-badge').textContent).toBe('GBK'));
  });

  it('hides the badge for a utf-8 tab (no badge node in the toolbar)', async () => {
    const { rerender } = render(<Harness showPanel={false} />);
    openTab({ encoding: 'utf-8', bom: false });
    act(() => rerender(<Harness showPanel />));

    // Wait for the panel toolbar to be present, then assert the badge is absent.
    await screen.findByTestId('preview-save');
    expect(screen.queryByTestId('preview-encoding-badge')).toBeNull();
  });

  it('shows the dedicated unmappable message on save failure and keeps the tab dirty', async () => {
    h.writeContent.mockRejectedValue(unmappableError());
    const { rerender } = render(<Harness showPanel={false} />);
    openTab({ encoding: 'gbk', bom: false });
    act(() => rerender(<Harness showPanel />));

    act(() => ctx.updateContent('<?php echo "😀";'));
    const save = await screen.findByTestId('preview-save');
    fireEvent.click(save);

    await waitFor(() =>
      expect(
        screen.getByText(
          'The content contains characters that cannot be represented in the original file encoding (gbk); nothing was saved. Remove those characters or use an external editor.'
        )
      ).toBeInTheDocument()
    );

    const tab = ctx.tabs.find((t) => t.id === ctx.activeTabId);
    expect(tab?.isDirty).toBe(true);
    expect(tab?.content).toBe('<?php echo "😀";');
    expect(h.writeContent).toHaveBeenCalledWith(expect.objectContaining({ encoding: 'gbk', bom: false }));
  });
});
