/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MarkdownView from '@/renderer/components/Markdown';

const { pathExistsMock } = vi.hoisted(() => ({
  pathExistsMock: vi.fn(async () => true),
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
  openExternalUrl: vi.fn(),
}));

vi.mock('@/renderer/utils/ui/clipboard', () => ({
  copyText: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    shell: { showItemInFolder: { invoke: vi.fn() } },
    fs: { pathExists: { invoke: pathExistsMock } },
  },
}));

beforeEach(() => {
  pathExistsMock.mockReset();
  pathExistsMock.mockResolvedValue(true);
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
    render(<MarkdownView workspace='/ws' onLocalFileLink={vi.fn()}>{'run `package.json` now'}</MarkdownView>);

    expect(screen.queryByTitle('preview.openInPanelTooltip')).toBeNull();
    expect(screen.getByTestId('plain-code').textContent).toBe('package.json');
  });

  it('does not turn a fenced code block into a path target', () => {
    render(
      <MarkdownView workspace='/ws' onLocalFileLink={vi.fn()}>
        {'```ts\nconst path = "docs/fork/ISSUES.md";\n```'}
      </MarkdownView>
    );

    expect(screen.queryByTitle('preview.openInPanelTooltip')).toBeNull();
  });
});
