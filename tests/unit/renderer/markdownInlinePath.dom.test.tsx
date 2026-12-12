/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MarkdownView from '@/renderer/components/Markdown';

const { pathExistsMock, openExternalMock, openExternalUrlMock } = vi.hoisted(() => ({
  pathExistsMock: vi.fn(async () => true),
  openExternalMock: vi.fn(async () => undefined),
  openExternalUrlMock: vi.fn(async () => undefined),
}));

vi.mock('@/renderer/components/Markdown/ShadowView', () => ({
  __esModule: true,
  default: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/renderer/components/Markdown/CodeBlock', () => ({
  __esModule: true,
  default: ({ children, className }: { children?: React.ReactNode; className?: string }) => (
    <code data-testid='plain-code' data-class={className || ''}>
      {children}
    </code>
  ),
}));

vi.mock('@/renderer/components/media/LocalImageView', () => ({
  __esModule: true,
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

vi.mock('@/renderer/utils/chat/latexDelimiters', () => ({
  convertLatexDelimiters: (text: string) => text,
}));

vi.mock('@/renderer/utils/platform', () => ({
  isElectronDesktop: () => true,
  openExternalUrl: openExternalUrlMock,
}));

vi.mock('@/renderer/utils/ui/clipboard', () => ({
  copyText: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    shell: {
      showItemInFolder: { invoke: vi.fn() },
      openExternal: { invoke: openExternalMock },
    },
    fs: { pathExists: { invoke: pathExistsMock } },
  },
}));

beforeEach(() => {
  pathExistsMock.mockReset();
  pathExistsMock.mockResolvedValue(true);
  openExternalMock.mockClear();
  openExternalUrlMock.mockClear();
});

describe('MarkdownView inline path wiring', () => {
  it('turns a workspace-relative inline path into a preview target', async () => {
    const onOpen = vi.fn();
    render(
      <MarkdownView workspace={'D:\\AionUi'} onLocalFileLink={onOpen}>
        {'Run `docs/fork/ISSUES.md` first'}
      </MarkdownView>
    );

    fireEvent.click(screen.getByTitle('preview.openInPanelTooltip'));

    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('D:\\AionUi/docs/fork/ISSUES.md'));
  });

  it('opens an absolute inline path on click without probing for existence', async () => {
    const onOpen = vi.fn();
    render(<MarkdownView onLocalFileLink={onOpen}>{'see `D:\\doc-center\\report.md`'}</MarkdownView>);

    fireEvent.click(screen.getByTitle('preview.openInPanelTooltip'));

    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('D:\\doc-center\\report.md'));
    expect(pathExistsMock).not.toHaveBeenCalled();
  });

  it('leaves a relative path inert when no workspace is available', () => {
    render(<MarkdownView onLocalFileLink={vi.fn()}>{'see `docs/fork/ISSUES.md`'}</MarkdownView>);

    expect(screen.queryByTitle('preview.openInPanelTooltip')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(pathExistsMock).not.toHaveBeenCalled();
  });

  it('leaves ordinary inline code untouched', () => {
    render(
      <MarkdownView workspace='/ws' onLocalFileLink={vi.fn()}>
        {'run `npm run build` now'}
      </MarkdownView>
    );

    expect(screen.queryByTitle('preview.openInPanelTooltip')).toBeNull();
    expect(screen.getByTestId('plain-code').textContent).toBe('npm run build');
  });

  it('turns a bare file name into a preview target when it can be located', async () => {
    const onOpen = vi.fn();
    render(
      <MarkdownView workspace='/ws' onLocalFileLink={onOpen}>
        {'open `package.json`'}
      </MarkdownView>
    );

    fireEvent.click(screen.getByTitle('preview.openInPanelTooltip'));

    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('/ws/package.json'));
  });

  it('does not turn a fenced code block into a path target', () => {
    render(
      <MarkdownView workspace='/ws' onLocalFileLink={vi.fn()}>
        {'```ts\nconst path = "docs/fork/ISSUES.md";\n```'}
      </MarkdownView>
    );

    expect(screen.queryByTitle('preview.openInPanelTooltip')).toBeNull();
  });

  it('opens an inline-code URL with the existing left-click behaviour', async () => {
    render(<MarkdownView onLocalFileLink={vi.fn()}>{'see `https://example.com/a`'}</MarkdownView>);

    fireEvent.click(screen.getByText('https://example.com/a'));

    await waitFor(() => expect(openExternalUrlMock).toHaveBeenCalledWith('https://example.com/a'));
  });

  it('offers the system browser for an inline-code URL on right click', async () => {
    render(<MarkdownView onLocalFileLink={vi.fn()}>{'see `https://example.com/a`'}</MarkdownView>);

    fireEvent.contextMenu(screen.getByText('https://example.com/a'));
    fireEvent.click(await screen.findByText('common.openInSystemBrowser'));

    await waitFor(() => expect(openExternalMock).toHaveBeenCalledWith('https://example.com/a'));
  });

  it('turns an existing bare doc filename into a clickable local link', async () => {
    const onOpen = vi.fn();
    pathExistsMock.mockImplementation(async ({ path }: { path: string }) => path === '/ws/FEATURES.md');
    render(
      <MarkdownView workspace='/ws' onLocalFileLink={onOpen}>
        {'See FEATURES.md for the list.'}
      </MarkdownView>
    );

    fireEvent.click(await screen.findByRole('button', { name: 'FEATURES.md' }));
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('/ws/FEATURES.md', expect.anything()));
  });

  it('leaves a missing bare filename and non-doc words as plain text', async () => {
    pathExistsMock.mockResolvedValue(false);
    render(
      <MarkdownView workspace='/ws' onLocalFileLink={vi.fn()}>
        {'See NOTES.md and CHANGELOG here.'}
      </MarkdownView>
    );

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('button', { name: 'NOTES.md' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'CHANGELOG' })).not.toBeInTheDocument();
    expect(screen.getByText(/NOTES\.md/)).toBeInTheDocument();
  });

  it('resolves a markdown relative link against the workspace instead of opening a window', async () => {
    const onOpen = vi.fn();
    render(
      <MarkdownView workspace='/ws' onLocalFileLink={onOpen}>
        {'[doc](./features/websearch.md)'}
      </MarkdownView>
    );

    expect(screen.queryByRole('link', { name: 'doc' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'doc' }));
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('/ws/features/websearch.md', expect.anything()));
  });

  it('offers the system browser for a markdown link on right click', async () => {
    render(<MarkdownView onLocalFileLink={vi.fn()}>{'[docs](https://example.com/docs)'}</MarkdownView>);

    fireEvent.contextMenu(screen.getByText('docs'));
    fireEvent.click(await screen.findByText('common.openInSystemBrowser'));

    await waitFor(() => expect(openExternalMock).toHaveBeenCalledWith('https://example.com/docs'));
  });
});
