/**
 * @license
 * Copyright 2026 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import MarkdownPreview from '@/renderer/pages/conversation/Preview/components/viewers/MarkdownViewer';

const previewMocks = vi.hoisted(() => ({
  openPreview: vi.fn(),
  warning: vi.fn(),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      getImageBase64: { invoke: vi.fn() },
      fetchRemoteImage: { invoke: vi.fn() },
      readContent: { invoke: vi.fn() },
    },
  },
}));

vi.mock('@/renderer/pages/conversation/Preview/context/PreviewContext', () => ({
  usePreviewContext: () => ({ openPreview: previewMocks.openPreview }),
}));

vi.mock('@/renderer/utils/file/previewPayload', () => ({
  resolvePreviewPayload: vi.fn(async (fileRef: { relative_path?: string }) => ({
    content: `# ${fileRef.relative_path ?? ''}`,
    oversized: false,
  })),
  upgradeFileRef: vi.fn(),
}));

vi.mock('@/renderer/components/Markdown/CodeBlock', () => ({
  __esModule: true,
  default: ({ children }: { children?: React.ReactNode }) => <pre>{children}</pre>,
}));

vi.mock('@/renderer/pages/conversation/Preview/components/editors/MarkdownEditor', () => ({
  __esModule: true,
  default: () => null,
}));

vi.mock('@arco-design/web-react', () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type='button' {...props}>
      {children}
    </button>
  ),
  Dropdown: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Menu: Object.assign(({ children }: { children?: React.ReactNode }) => <div>{children}</div>, {
    Item: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  }),
  Message: { warning: previewMocks.warning, error: vi.fn() },
  Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/renderer/utils/ui/clipboard', () => ({
  copyText: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/renderer/utils/revealInFolder', () => ({
  revealPathInFolder: vi.fn().mockResolvedValue(true),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
}));

const projectRef = { kind: 'project' as const, pe_id: 'pe-1', relative_path: 'docs/fork/BUGFIXES.md' };

describe('MarkdownPreview project-relative links', () => {
  it('opens a sibling document as a project ref', async () => {
    previewMocks.openPreview.mockClear();

    render(<MarkdownPreview content={'[BUG-083](./bugs/BUG-083.md)'} viewMode='preview' fileRef={projectRef} />);

    fireEvent.click(screen.getByRole('button', { name: /BUG-083/ }));

    await waitFor(() => {
      expect(previewMocks.openPreview).toHaveBeenCalledWith(
        '# docs/fork/bugs/BUG-083.md',
        'markdown',
        expect.objectContaining({
          file_name: 'BUG-083.md',
          fileRef: { kind: 'project', pe_id: 'pe-1', relative_path: 'docs/fork/bugs/BUG-083.md' },
        }),
        { replace: false }
      );
    });
  });

  it('refuses a link that escapes the project root', () => {
    previewMocks.openPreview.mockClear();
    previewMocks.warning.mockClear();

    render(<MarkdownPreview content={'[escape](../../../x.md)'} viewMode='preview' fileRef={projectRef} />);

    fireEvent.click(screen.getByRole('link', { name: 'escape' }));

    expect(previewMocks.warning).toHaveBeenCalled();
    expect(previewMocks.openPreview).not.toHaveBeenCalled();
  });
});
