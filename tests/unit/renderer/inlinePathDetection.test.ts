/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  detectInlinePath,
  resolveInlinePath,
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
