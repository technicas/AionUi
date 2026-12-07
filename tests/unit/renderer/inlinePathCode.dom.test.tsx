/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { showItemInFolderMock } = vi.hoisted(() => ({
  showItemInFolderMock: vi.fn(async () => undefined),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    shell: { showItemInFolder: { invoke: showItemInFolderMock } },
  },
}));

vi.mock('@/renderer/utils/platform', () => ({
  isElectronDesktop: () => true,
}));

import InlinePathCode from '@/renderer/components/Markdown/InlinePathCode';

const fileMatch = { raw: 'docs/fork/ISSUES.md', kind: 'relative' as const, isDirectory: false };
const dirMatch = { raw: 'docs/fork/', kind: 'relative' as const, isDirectory: true };

beforeEach(() => {
  showItemInFolderMock.mockClear();
});

describe('InlinePathCode', () => {
  it('opens a file in the preview panel on left click', () => {
    const onOpen = vi.fn();
    render(
      <InlinePathCode match={fileMatch} resolvedPath='/ws/docs/fork/ISSUES.md' onOpen={onOpen}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    fireEvent.click(screen.getByText('docs/fork/ISSUES.md'));

    expect(onOpen).toHaveBeenCalledWith('/ws/docs/fork/ISSUES.md');
  });

  it('does not try to preview a directory on left click', () => {
    const onOpen = vi.fn();
    render(
      <InlinePathCode match={dirMatch} resolvedPath='/ws/docs/fork/' onOpen={onOpen}>
        docs/fork/
      </InlinePathCode>
    );

    fireEvent.click(screen.getByText('docs/fork/'));

    expect(onOpen).not.toHaveBeenCalled();
  });

  it('reveals the file through the backend shell on right click', async () => {
    render(
      <InlinePathCode match={fileMatch} resolvedPath='/ws/docs/fork/ISSUES.md' onOpen={vi.fn()}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    fireEvent.contextMenu(screen.getByText('docs/fork/ISSUES.md'));
    fireEvent.click(await screen.findByText('preview.openLocation'));

    expect(showItemInFolderMock).toHaveBeenCalledWith('/ws/docs/fork/ISSUES.md');
  });

  it('reveals a directory path too', async () => {
    render(
      <InlinePathCode match={dirMatch} resolvedPath='/ws/docs/fork/'>
        docs/fork/
      </InlinePathCode>
    );

    fireEvent.contextMenu(screen.getByText('docs/fork/'));
    fireEvent.click(await screen.findByText('preview.openLocation'));

    expect(showItemInFolderMock).toHaveBeenCalledWith('/ws/docs/fork/');
  });

  it('renders plain code when the path could not be resolved', () => {
    render(<InlinePathCode match={fileMatch} resolvedPath={null} onOpen={vi.fn()} />);

    expect(showItemInFolderMock).not.toHaveBeenCalled();
  });
});
