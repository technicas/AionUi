/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { type PropsWithChildren } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IFileChangeEntry, IFileChangeSummary } from '@/common/chat/chatLib';

const preview = vi.hoisted(() => ({ openFile: vi.fn(), openDiff: vi.fn() }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
}));

vi.mock('@arco-design/web-react', () => ({
  Card: ({
    children,
    bordered: _bordered,
    ...rest
  }: PropsWithChildren<{ bordered?: boolean; className?: string; 'data-testid'?: string }>) => (
    <div {...rest}>{children}</div>
  ),
  Spin: () => <span data-testid='file-change-card-spin' />,
}));

vi.mock('@icon-park/react', () => {
  const Icon =
    (name: string) =>
    (props: { 'data-testid'?: string }): JSX.Element => (
      <span data-icon={name} aria-hidden='true' data-testid={props['data-testid']} />
    );
  return {
    Caution: Icon('caution'),
    CheckOne: Icon('check'),
    Close: Icon('close'),
    Down: Icon('down'),
    PreviewOpen: Icon('preview'),
  };
});

vi.mock('@/renderer/pages/conversation/Messages/useFileChangePreview', () => ({
  useFileChangePreview: () => ({ openFile: preview.openFile, openDiff: preview.openDiff }),
}));

import FileChangeCard from '@/renderer/pages/conversation/Messages/FileChangeCard';

const entry = (overrides: Partial<IFileChangeEntry> = {}): IFileChangeEntry => ({
  path: '/ws/src/app.ts',
  op: 'update',
  status: 'applied',
  added: 38,
  removed: 7,
  diff: '@@ -1 +1 @@\n-old\n+new',
  ...overrides,
});

const summary = (overrides: Partial<IFileChangeSummary>): IFileChangeSummary => ({
  result: 'applied',
  files: [entry()],
  ...overrides,
});

afterEach(() => {
  cleanup();
  preview.openFile.mockReset();
  preview.openDiff.mockReset();
});

describe('FileChangeCard single file', () => {
  it('renders a compact row without a toggle and opens file/diff preview', () => {
    render(<FileChangeCard summary={summary({})} workspace='/ws' />);

    expect(screen.getByTestId('file-change-card')).toBeInTheDocument();
    expect(screen.queryByTestId('file-change-card-toggle')).not.toBeInTheDocument();
    expect(screen.getByText('messages.fileChangeCard.ops.update')).toBeInTheDocument();
    expect(screen.getByTestId('file-change-card-icon-applied')).toBeInTheDocument();
    expect(screen.getByText('app.ts')).toBeInTheDocument();
    expect(screen.getByText('src')).toBeInTheDocument();
    expect(screen.getByText('+38')).toBeInTheDocument();
    expect(screen.getByText('−7')).toBeInTheDocument();
    expect(screen.getByTestId('file-change-card-region')).toHaveAttribute(
      'aria-labelledby',
      expect.stringContaining('-title')
    );

    fireEvent.click(screen.getByTestId('file-change-card-path-0'));
    expect(preview.openFile).toHaveBeenCalledWith({
      relativePath: 'src/app.ts',
      originalPath: '/ws/src/app.ts',
      file_name: 'app.ts',
      diff: '@@ -1 +1 @@\n-old\n+new',
    });

    fireEvent.click(screen.getByTestId('file-change-card-diff-0'));
    expect(preview.openDiff).toHaveBeenCalledWith({
      file_name: 'app.ts',
      diff: '@@ -1 +1 @@\n-old\n+new',
    });

    fireEvent.click(screen.getByTestId('file-change-card-preview-0'));
    expect(preview.openFile).toHaveBeenCalledTimes(2);
  });

  it('returns null for an empty summary', () => {
    const { container } = render(<FileChangeCard summary={summary({ files: [] })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows binary label instead of counts', () => {
    render(
      <FileChangeCard
        summary={summary({ files: [entry({ path: '/ws/a.bin', added: undefined, removed: undefined, binary: true })] })}
      />
    );
    expect(screen.getByText('messages.fileChangeCard.binary')).toBeInTheDocument();
  });
});

describe('FileChangeCard multi-file default expansion', () => {
  const fileOf = (i: number): IFileChangeEntry =>
    entry({ path: `/ws/f${i}.ts`, op: i === 0 ? 'add' : i === 1 ? 'update' : i === 2 ? 'delete' : 'move' });

  it('expands 3 applied files by default and toggles via the header button', () => {
    render(<FileChangeCard summary={summary({ files: [fileOf(0), fileOf(1), fileOf(2)] })} workspace='/ws' />);

    const toggle = screen.getByTestId('file-change-card-toggle');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAttribute('aria-controls', expect.stringContaining('-list'));
    expect(screen.getByTestId('file-change-card-list')).toBeInTheDocument();
    expect(screen.getByTestId('file-change-card-row-0')).toHaveAttribute('data-op', 'add');
    expect(screen.getByTestId('file-change-card-row-1')).toHaveAttribute('data-op', 'update');
    expect(screen.getByTestId('file-change-card-row-2')).toHaveAttribute('data-op', 'delete');
    expect(screen.getByText('messages.fileChangeCard.ops.add')).toBeInTheDocument();
    expect(screen.getByText('messages.fileChangeCard.ops.delete')).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.getByTestId('file-change-card-toggle')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('file-change-card-list')).not.toBeInTheDocument();
    expect(toggle).toHaveTextContent('messages.fileChangesCount');
    // Collapsed header keeps the totals readable.
    expect(screen.getByText('+114')).toBeInTheDocument();
    expect(screen.getByText('−21')).toBeInTheDocument();
  });

  it('starts collapsed when more than 4 files applied', () => {
    render(
      <FileChangeCard
        summary={summary({ files: [fileOf(0), fileOf(1), fileOf(2), fileOf(3), fileOf(4)] })}
        workspace='/ws'
      />
    );
    expect(screen.getByTestId('file-change-card-toggle')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('file-change-card-list')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('file-change-card-toggle'));
    expect(screen.getByTestId('file-change-card-list')).toBeInTheDocument();
    expect(screen.getByTestId('file-change-card-row-4')).toBeInTheDocument();
  });

  it('forces expansion for any non-applied result', () => {
    render(
      <FileChangeCard
        summary={summary({
          result: 'partial',
          files: [
            fileOf(0),
            fileOf(1),
            fileOf(2),
            fileOf(3),
            fileOf(4),
            entry({ path: '/ws/locked.ts', status: 'failed', error: 'EACCES: permission denied', diff: undefined }),
          ],
        })}
        workspace='/ws'
      />
    );
    expect(screen.getByTestId('file-change-card-toggle')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('messages.fileChangeCard.partial');
    expect(screen.getByTestId('file-change-card-partial-banner')).toBeInTheDocument();
    expect(screen.getByText('EACCES: permission denied')).toBeInTheDocument();
    expect(screen.getByTestId('file-change-card-error-5')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('file-change-card-row-5')).getByTestId('file-change-row-status')
    ).toHaveTextContent('messages.fileChangeCard.status.failed');
    expect(screen.getByTestId('file-change-card-icon-partial')).toBeInTheDocument();
  });
});

describe('FileChangeCard failure and rollback states', () => {
  it('shows muted attempted totals and rolled-back status without green +N', () => {
    render(
      <FileChangeCard
        summary={summary({
          result: 'rolled_back',
          rollback: { attempted: 3, restored: 2, failed: 0 },
          files: [
            entry({ path: '/ws/a.ts', status: 'rolled_back', added: 2, removed: 1 }),
            entry({ path: '/ws/b.ts', status: 'rolled_back', added: 4, removed: 2 }),
          ],
        })}
        workspace='/ws'
      />
    );
    const card = screen.getByTestId('file-change-card');
    expect(card.querySelector('[data-result="rolled_back"]')).not.toBeNull();
    expect(card).toHaveTextContent('messages.fileChangeCard.titleUnapplied');
    expect(card).toHaveTextContent('messages.fileChangeCard.attempted');
    expect(screen.getByTestId('file-change-card-failed-rolled-back-banner')).toHaveRole('alert');
    expect(screen.getByTestId('file-change-card-icon-failed')).toBeInTheDocument();
    expect(screen.getAllByText('messages.fileChangeCard.status.rolledBack').length).toBeGreaterThan(0);
  });

  it('prefers rollback_failed when any file failed to roll back', () => {
    render(
      <FileChangeCard
        summary={summary({
          result: 'failed',
          rollback: { attempted: 2, restored: 1, failed: 1 },
          files: [
            entry({ path: '/ws/a.ts', status: 'rolled_back' }),
            entry({
              path: '/ws/locked.ts',
              status: 'rollback_failed',
              error: 'file is locked',
              diff: undefined,
            }),
          ],
        })}
        workspace='/ws'
      />
    );
    expect(screen.getByTestId('file-change-card')).toBeInTheDocument();
    const banner = screen.getByTestId('file-change-card-rollback-failed-banner');
    expect(banner).toHaveAttribute('role', 'alert');
    expect(banner).toHaveTextContent('messages.fileChangeCard.rollbackFailed');
    expect(screen.getByTestId('file-change-card').textContent).toContain('file is locked');
    expect(screen.getByTestId('file-change-card')).toHaveTextContent('messages.fileChangeCard.attempted');
    expect(screen.getByTestId('file-change-card-icon-failed')).toBeInTheDocument();
  });

  it('shows the plain failed banner when nothing rolled back', () => {
    render(
      <FileChangeCard
        summary={summary({
          result: 'failed',
          files: [entry({ path: '/ws/a.ts', status: 'failed', error: 'nope', diff: undefined })],
        })}
        workspace='/ws'
      />
    );
    const banner = screen.getByTestId('file-change-card-failed-banner');
    expect(banner).toHaveTextContent('messages.fileChangeCard.failed');
    expect(banner).toHaveAttribute('role', 'alert');
  });

  it('focuses the alert banner when a failure appears on a live update', async () => {
    const applied = summary({ files: [entry()] });
    const failed = summary({ result: 'failed', files: [entry({ status: 'failed', error: 'nope' })] });
    const { rerender } = render(<FileChangeCard summary={applied} />);
    rerender(<FileChangeCard summary={failed} />);
    await waitFor(() => expect(screen.getByTestId('file-change-card-failed-banner')).toHaveFocus());
  });
});

describe('FileChangeCard pending and preview availability', () => {
  it('renders pending state with busy flag and disabled actions', () => {
    render(
      <FileChangeCard
        summary={summary({
          result: 'pending',
          files: [entry({ status: 'pending' }), entry({ path: '/ws/b.ts', status: 'pending' })],
        })}
        workspace='/ws'
      />
    );
    expect(screen.getByTestId('file-change-card-spin')).toBeInTheDocument();
    expect(screen.getByTestId('file-change-card').querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.getByTestId('file-change-card')).toHaveTextContent('messages.fileChangeCard.applying');
    expect(screen.getByTestId('file-change-card-path-0')).toBeDisabled();
    expect(screen.getByTestId('file-change-card-diff-0')).toBeDisabled();
    expect(screen.getByTestId('file-change-card-preview-0')).toBeDisabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('disables file preview for move without diff and shows old → new', () => {
    render(
      <FileChangeCard
        summary={summary({
          files: [
            entry({
              path: '/ws/notes/e.txt',
              old_path: '/ws/notes/d.txt',
              op: 'move',
              added: undefined,
              removed: undefined,
              diff: undefined,
            }),
          ],
        })}
        workspace='/ws'
      />
    );
    expect(screen.getByText('/ws/notes/d.txt → notes/e.txt')).toBeInTheDocument();
    expect(screen.getByTestId('file-change-card-path-0')).toBeDisabled();
    expect(screen.getByTestId('file-change-card-diff-0')).toBeDisabled();
    expect(screen.getByTestId('file-change-card-preview-0')).toBeDisabled();
    expect(screen.getByText('messages.fileChangeCard.previewUnavailable')).toBeInTheDocument();
    expect(screen.getByTestId('file-change-card-path-0')).toHaveAttribute(
      'aria-label',
      'messages.fileChangeCard.openFile'
    );
  });

  it('disables diff but keeps file preview for an applied edit without diff', () => {
    render(
      <FileChangeCard
        summary={summary({ files: [entry({ diff: undefined, added: 1, removed: 0 })] })}
        workspace='/ws'
      />
    );
    expect(screen.getByTestId('file-change-card-path-0')).not.toBeDisabled();
    expect(screen.getByTestId('file-change-card-preview-0')).not.toBeDisabled();
    expect(screen.getByTestId('file-change-card-diff-0')).toBeDisabled();
  });
});

describe('FileChangeCard progressive rendering', () => {
  it('renders the first 20 rows and focuses the first revealed row after show-more', async () => {
    const files = Array.from({ length: 22 }, (_, i) => entry({ path: `/ws/file-${i}.ts`, added: 1, removed: 0 }));
    render(<FileChangeCard summary={summary({ files })} workspace='/ws' />);

    // More than 4 applied files start collapsed; expand first.
    fireEvent.click(screen.getByTestId('file-change-card-toggle'));
    const list = screen.getByTestId('file-change-card-list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(20);
    const showMore = screen.getByTestId('file-change-card-show-more');
    expect(showMore).toHaveTextContent('messages.fileChangeCard.showMore');
    expect(screen.queryByTestId('file-change-card-row-20')).not.toBeInTheDocument();

    fireEvent.click(showMore);
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(22));
    expect(screen.queryByTestId('file-change-card-show-more')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('file-change-card-path-20')).toHaveFocus());
    expect(document.activeElement).toBe(screen.getByTestId('file-change-card-path-20'));
  });
});
