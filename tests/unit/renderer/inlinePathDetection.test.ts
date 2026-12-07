/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it, vi } from 'vitest';
import {
  buildInlinePathCandidates,
  detectInlinePath,
  resolveInlinePath,
  resolveInlinePathAsync,
} from '@/renderer/components/Markdown/inlinePathDetection';

describe('detectInlinePath', () => {
  it.each([
    ['D:\\doc-center\\2026-12-07-report.md', 'absolute', false],
    ['C:/AionUi/packages/desktop/src/index.ts', 'absolute', false],
    ['/home/user/report.md', 'absolute', false],
    ['D:\\doc-center\\notes\\', 'absolute', true],
    ['/var/log/aionui/', 'absolute', true],
    ['docs/fork/ISSUES.md', 'relative', false],
    ['packages/desktop/src/index.ts', 'relative', false],
    ['docs/fork/', 'relative', true],
    ['src/components/', 'relative', true],
  ])('accepts %s as a %s path (directory=%s)', (raw, kind, isDirectory) => {
    expect(detectInlinePath(raw)).toEqual({ raw, kind, isDirectory });
  });

  it.each([
    // Bare filename / no separator: appears in normal prose all the time.
    'package.json',
    'index.ts',
    // No extension and no trailing slash.
    'docs/fork',
    'C:\\Users',
    '/usr/bin',
    // Known directory but no separator after it.
    'docs',
    // Unknown relative root.
    'foo/bar.md',
    '.claude/settings.json',
    // URLs and pseudo-URLs.
    'https://example.com/a.md',
    'file:///D:/a.md',
    // Globs / placeholders.
    'src/*.ts',
    'docs/<name>/',
    // Traversal.
    'docs/../secret.md',
    'packages/..\\x.md',
    // Multi-line / control characters.
    'docs/a.md\npackages/b.ts',
    // Whitespace-only.
    '   ',
  ])('rejects %s', (raw) => {
    expect(detectInlinePath(raw)).toBeNull();
  });

  it('trims surrounding whitespace before matching', () => {
    expect(detectInlinePath('  docs/fork/ISSUES.md  ')).toEqual({
      raw: 'docs/fork/ISSUES.md',
      kind: 'relative',
      isDirectory: false,
    });
  });
});

describe('resolveInlinePath', () => {
  it('passes absolute paths through unchanged', () => {
    expect(
      resolveInlinePath({ raw: 'D:\\doc-center\\a.md', kind: 'absolute', isDirectory: false }, '/whatever')
    ).toBe('D:\\doc-center\\a.md');
  });

  it('joins a repository-relative path onto the workspace', () => {
    expect(
      resolveInlinePath({ raw: 'docs/fork/ISSUES.md', kind: 'relative', isDirectory: false }, 'D:\\AionUi\\AionUi')
    ).toBe('D:\\AionUi\\AionUi/docs/fork/ISSUES.md');
    expect(
      resolveInlinePath({ raw: 'docs/fork/', kind: 'relative', isDirectory: true }, '/workspace/project/')
    ).toBe('/workspace/project/docs/fork/');
  });

  it('cannot resolve a relative path without a workspace', () => {
    expect(resolveInlinePath({ raw: 'docs/fork/ISSUES.md', kind: 'relative', isDirectory: false }, undefined)).toBeNull();
    expect(resolveInlinePath({ raw: 'docs/fork/ISSUES.md', kind: 'relative', isDirectory: false }, '')).toBeNull();
  });
});

describe('buildInlinePathCandidates', () => {
  it('tries the workspace first, then the sibling repositories in a fixed order', () => {
    const match = { raw: 'docs/fork/ISSUES.md', kind: 'relative' as const, isDirectory: false };
    expect(buildInlinePathCandidates(match, 'D:\\AionUi\\')).toEqual([
      'D:\\AionUi/docs/fork/ISSUES.md',
      'D:\\AionUi/AionUi/docs/fork/ISSUES.md',
      'D:\\AionUi/AionCore/docs/fork/ISSUES.md',
      'D:\\AionUi/aionrs/docs/fork/ISSUES.md',
    ]);
  });
});

describe('resolveInlinePathAsync', () => {
  const match = { raw: 'docs/fork/ISSUES.md', kind: 'relative' as const, isDirectory: false };

  it('returns an absolute path without probing', async () => {
    const probe = vi.fn(async () => true);
    const absolute = { raw: 'D:\\rec\\a.md', kind: 'absolute' as const, isDirectory: false };

    await expect(resolveInlinePathAsync(absolute, 'D:\\ws', probe)).resolves.toEqual({
      path: 'D:\\rec\\a.md',
      attempted: [],
    });
    expect(probe).not.toHaveBeenCalled();
  });

  it('uses the workspace candidate when it exists', async () => {
    const probe = vi.fn(async () => true);

    await expect(resolveInlinePathAsync(match, 'D:\\AionUi', probe)).resolves.toEqual({
      path: 'D:\\AionUi/docs/fork/ISSUES.md',
      attempted: ['D:\\AionUi/docs/fork/ISSUES.md'],
    });
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it('falls through to the AionUi sub-repository when the workspace candidate is missing', async () => {
    const probe = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    await expect(resolveInlinePathAsync(match, 'D:\\AionUi', probe)).resolves.toEqual({
      path: 'D:\\AionUi/AionUi/docs/fork/ISSUES.md',
      attempted: ['D:\\AionUi/docs/fork/ISSUES.md', 'D:\\AionUi/AionUi/docs/fork/ISSUES.md'],
    });
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it('returns null and every attempted base when nothing exists', async () => {
    const probe = vi.fn(async () => false);

    await expect(resolveInlinePathAsync(match, 'D:\\AionUi', probe)).resolves.toEqual({
      path: null,
      attempted: [
        'D:\\AionUi/docs/fork/ISSUES.md',
        'D:\\AionUi/AionUi/docs/fork/ISSUES.md',
        'D:\\AionUi/AionCore/docs/fork/ISSUES.md',
        'D:\\AionUi/aionrs/docs/fork/ISSUES.md',
      ],
    });
    expect(probe).toHaveBeenCalledTimes(4);
  });

  it('degrades to the workspace candidate when no probe is available (WebUI)', async () => {
    await expect(resolveInlinePathAsync(match, 'D:\\AionUi')).resolves.toEqual({
      path: 'D:\\AionUi/docs/fork/ISSUES.md',
      attempted: ['D:\\AionUi/docs/fork/ISSUES.md'],
    });
  });
});
