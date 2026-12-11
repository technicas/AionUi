/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { showItemInFolderMock, pathExistsMock, messageErrorMock, messageSuccessMock, copyTextMock } = vi.hoisted(() => ({
  showItemInFolderMock: vi.fn(async () => undefined),
  pathExistsMock: vi.fn(async () => true),
  messageErrorMock: vi.fn(),
  messageSuccessMock: vi.fn(),
  copyTextMock: vi.fn(async () => undefined),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/renderer/utils/ui/clipboard', () => ({
  copyText: copyTextMock,
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    shell: {
      // Electron path: the component must use the local main-process channel.
      revealInFolderLocal: { invoke: showItemInFolderMock },
      showItemInFolder: { invoke: vi.fn() },
    },
    fs: { pathExists: { invoke: pathExistsMock } },
  },
}));

vi.mock('@/renderer/utils/platform', () => ({
  isElectronDesktop: () => true,
}));

vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return Object.assign({}, actual, {
    Message: Object.assign({}, actual.Message, { error: messageErrorMock, success: messageSuccessMock }),
  });
});

import InlinePathCode from '@/renderer/components/Markdown/InlinePathCode';

const fileMatch = { raw: 'docs/fork/ISSUES.md', kind: 'relative' as const, isDirectory: false };
const dirMatch = { raw: 'docs/fork/', kind: 'relative' as const, isDirectory: true };

beforeEach(() => {
  showItemInFolderMock.mockClear();
  pathExistsMock.mockReset();
  pathExistsMock.mockResolvedValue(true);
  messageErrorMock.mockClear();
  messageSuccessMock.mockClear();
  copyTextMock.mockClear();
});

describe('InlinePathCode', () => {
  it('resolves a file against the workspace and opens it on left click', async () => {
    const onOpen = vi.fn();
    render(
      <InlinePathCode match={fileMatch} workspace={'D:\\AionUi'} onOpen={onOpen}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    fireEvent.click(screen.getByText('docs/fork/ISSUES.md'));

    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('D:\\AionUi/docs/fork/ISSUES.md'));
    expect(pathExistsMock).toHaveBeenCalledWith({ path: 'D:\\AionUi/docs/fork/ISSUES.md' });
  });

  it('falls through to the AionUi sub-repository when the workspace candidate is absent', async () => {
    pathExistsMock.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const onOpen = vi.fn();
    render(
      <InlinePathCode match={fileMatch} workspace={'D:\\AionUi'} onOpen={onOpen}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    fireEvent.click(screen.getByText('docs/fork/ISSUES.md'));

    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('D:\\AionUi/AionUi/docs/fork/ISSUES.md'));
  });

  it('does not try to preview a directory on left click', () => {
    const onOpen = vi.fn();
    render(
      <InlinePathCode match={dirMatch} workspace='/ws' onOpen={onOpen}>
        docs/fork/
      </InlinePathCode>
    );

    fireEvent.click(screen.getByText('docs/fork/'));

    expect(onOpen).not.toHaveBeenCalled();
    expect(pathExistsMock).not.toHaveBeenCalled();
  });

  it('reveals the resolved file through the backend shell on right click', async () => {
    render(
      <InlinePathCode match={fileMatch} workspace='/ws' onOpen={vi.fn()}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    fireEvent.contextMenu(screen.getByText('docs/fork/ISSUES.md'));
    fireEvent.click(await screen.findByText('preview.openLocation'));

    await waitFor(() => expect(showItemInFolderMock).toHaveBeenCalledWith({ path: '/ws/docs/fork/ISSUES.md' }));
  });

  it('reveals a directory path too', async () => {
    render(
      <InlinePathCode match={dirMatch} workspace='/ws'>
        docs/fork/
      </InlinePathCode>
    );

    fireEvent.contextMenu(screen.getByText('docs/fork/'));
    fireEvent.click(await screen.findByText('preview.openLocation'));

    await waitFor(() => expect(showItemInFolderMock).toHaveBeenCalledWith({ path: '/ws/docs/fork/' }));
  });

  it('reports the attempted bases and does nothing when no candidate exists', async () => {
    pathExistsMock.mockResolvedValue(false);
    const onOpen = vi.fn();
    render(
      <InlinePathCode match={fileMatch} workspace='/ws' onOpen={onOpen}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    fireEvent.click(screen.getByText('docs/fork/ISSUES.md'));

    await waitFor(() => expect(messageErrorMock).toHaveBeenCalled());
    expect(onOpen).not.toHaveBeenCalled();
    expect(messageErrorMock.mock.calls[0][0]).toContain('tried:');
    expect(messageErrorMock.mock.calls[0][0]).toContain('/ws/docs/fork/ISSUES.md');
    expect(pathExistsMock).toHaveBeenCalledTimes(4);
  });

  it('stays inert without a workspace and without an absolute path', () => {
    render(
      <InlinePathCode match={fileMatch} onOpen={vi.fn()}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    expect(screen.queryByTitle('preview.openInPanelTooltip')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('locates a bare file name under the workspace and previews it', async () => {
    const onOpen = vi.fn();
    render(
      <InlinePathCode bareFilename='package.json' workspace='/ws' onOpen={onOpen}>
        package.json
      </InlinePathCode>
    );

    fireEvent.click(screen.getByText('package.json'));

    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('/ws/package.json'));
  });

  it('stays silently inert when a bare name is not found anywhere', async () => {
    pathExistsMock.mockResolvedValue(false);
    const onOpen = vi.fn();
    render(
      <InlinePathCode bareFilename='notfound.json' workspace='/ws' onOpen={onOpen}>
        notfound.json
      </InlinePathCode>
    );

    fireEvent.click(screen.getByText('notfound.json'));

    await waitFor(() => expect(pathExistsMock).toHaveBeenCalledTimes(4));
    expect(onOpen).not.toHaveBeenCalled();
    expect(messageErrorMock).not.toHaveBeenCalled();
  });

  it('gives an unsupported format the interactive affordance but no left-click action', async () => {
    const onOpen = vi.fn();
    render(
      <InlinePathCode
        match={{ raw: 'docs/report.doc', kind: 'relative', isDirectory: false }}
        workspace='/ws'
        onOpen={onOpen}
      >
        docs/report.doc
      </InlinePathCode>
    );

    // REQ-017: right-click is available, so the span must look interactive even
    // though left-click does nothing.
    const code = screen.getByText('docs/report.doc');
    expect(code.style.cursor).toBe('pointer');
    expect(code.style.textDecoration).toBe('underline');
    expect(screen.queryByRole('button')).toBeNull();

    fireEvent.click(code);
    expect(onOpen).not.toHaveBeenCalled();

    fireEvent.contextMenu(code);
    fireEvent.click(await screen.findByText('preview.openLocation'));

    await waitFor(() => expect(showItemInFolderMock).toHaveBeenCalledWith({ path: '/ws/docs/report.doc' }));
  });

  it('offers copy path, copy relative path and show-in-folder in the context menu', async () => {
    render(
      <InlinePathCode match={fileMatch} workspace='/ws' onOpen={vi.fn()}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    fireEvent.contextMenu(screen.getByText('docs/fork/ISSUES.md'));

    expect(await screen.findByText('preview.copyPath')).toBeTruthy();
    expect(screen.getByText('preview.copyRelativePath')).toBeTruthy();
    expect(screen.getByText('preview.openLocation')).toBeTruthy();
  });

  it('copies the resolved absolute path with a success toast', async () => {
    render(
      <InlinePathCode match={fileMatch} workspace='/ws' onOpen={vi.fn()}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    fireEvent.contextMenu(screen.getByText('docs/fork/ISSUES.md'));
    fireEvent.click(await screen.findByText('preview.copyPath'));

    await waitFor(() => expect(copyTextMock).toHaveBeenCalledWith('/ws/docs/fork/ISSUES.md'));
    await waitFor(() => expect(messageSuccessMock).toHaveBeenCalledWith('conversation.explorer.pathCopied'));
  });

  it('copies a path relative to the project root with / separators', async () => {
    render(
      <InlinePathCode match={fileMatch} workspace={'D:\\AionUi'} onOpen={vi.fn()}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    fireEvent.contextMenu(screen.getByText('docs/fork/ISSUES.md'));
    fireEvent.click(await screen.findByText('preview.copyRelativePath'));

    await waitFor(() => expect(copyTextMock).toHaveBeenCalledWith('docs/fork/ISSUES.md'));
  });

  it('keeps the sub-repository segment when the path resolves under AionUi/', async () => {
    pathExistsMock.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(
      <InlinePathCode match={fileMatch} workspace={'D:\\AionUi'} onOpen={vi.fn()}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    fireEvent.contextMenu(screen.getByText('docs/fork/ISSUES.md'));
    fireEvent.click(await screen.findByText('preview.copyRelativePath'));

    await waitFor(() => expect(copyTextMock).toHaveBeenCalledWith('AionUi/docs/fork/ISSUES.md'));
  });

  it('greys out copy-relative-path without a project root and explains why', async () => {
    const absoluteMatch = { raw: '/var/log/aionui.log', kind: 'absolute' as const, isDirectory: false };
    render(<InlinePathCode match={absoluteMatch}>{'/var/log/aionui.log'}</InlinePathCode>);

    fireEvent.contextMenu(screen.getByText('/var/log/aionui.log'));

    const relativeItem = await screen.findByText('preview.copyRelativePath');
    // Arco marks a disabled item with a class and tabIndex=-1 (no aria-disabled).
    const menuItem = relativeItem.closest('[role="menuitem"]');
    expect(menuItem?.className).toContain('disabled');

    fireEvent.click(await screen.findByText('preview.copyPath'));
    await waitFor(() => expect(copyTextMock).toHaveBeenCalledWith('/var/log/aionui.log'));

    // The disabled item must not copy anything.
    fireEvent.click(relativeItem);
    expect(copyTextMock).toHaveBeenCalledTimes(1);
  });

  it('reports a copy failure instead of a success toast', async () => {
    copyTextMock.mockRejectedValueOnce(new Error('denied'));
    render(
      <InlinePathCode match={fileMatch} workspace='/ws' onOpen={vi.fn()}>
        docs/fork/ISSUES.md
      </InlinePathCode>
    );

    fireEvent.contextMenu(screen.getByText('docs/fork/ISSUES.md'));
    fireEvent.click(await screen.findByText('preview.copyPath'));

    await waitFor(() => expect(messageErrorMock).toHaveBeenCalledWith('conversation.explorer.copyFailed'));
    expect(messageSuccessMock).not.toHaveBeenCalled();
  });
});
