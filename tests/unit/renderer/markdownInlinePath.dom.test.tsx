/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import MarkdownView from '@/renderer/components/Markdown';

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
  },
}));

describe('MarkdownView inline path wiring', () => {
  it('turns a workspace-relative inline path into a preview target', () => {
    const onOpen = vi.fn();
    render(
      <MarkdownView workspace={'D:\\AionUi\\AionUi'} onLocalFileLink={onOpen}>
        {'Run `docs/fork/ISSUES.md` first'}
      </MarkdownView>
    );

    const code = screen.getByTitle('preview.openInPanelTooltip');
    fireEvent.click(code);
    expect(onOpen).toHaveBeenCalledWith('D:\\AionUi\\AionUi/docs/fork/ISSUES.md');
  });

  it('opens an absolute inline path without a workspace', () => {
    const onOpen = vi.fn();
    render(
      <MarkdownView onLocalFileLink={onOpen}>{'see `D:\\doc-center\\report.md`'}</MarkdownView>
    );

    fireEvent.click(screen.getByTitle('preview.openInPanelTooltip'));
    expect(onOpen).toHaveBeenCalledWith('D:\\doc-center\\report.md');
  });

  it('leaves a relative path inert when no workspace is available', () => {
    render(<MarkdownView onLocalFileLink={vi.fn()}>{'see `docs/fork/ISSUES.md`'}</MarkdownView>);

    expect(screen.queryByTitle('preview.openInPanelTooltip')).toBeNull();
    expect(screen.getByTestId('plain-code')).toBeInTheDocument();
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
