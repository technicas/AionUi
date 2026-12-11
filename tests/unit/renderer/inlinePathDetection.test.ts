/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it, vi } from 'vitest';
import {
  buildBareFilenameCandidates,
  buildInlinePathCandidates,
  detectBareFilename,
  detectInlinePath,
  detectInlineUrl,
  resolveBareFilenameAsync,
  resolveInlinePath,
  resolveInlinePathAsync,
  toProjectRelative,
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
    expect(resolveInlinePath({ raw: 'D:\\doc-center\\a.md', kind: 'absolute', isDirectory: false }, '/whatever')).toBe(
      'D:\\doc-center\\a.md'
    );
  });

  it('joins a repository-relative path onto the workspace', () => {
    expect(
      resolveInlinePath({ raw: 'docs/fork/ISSUES.md', kind: 'relative', isDirectory: false }, 'D:\\AionUi\\AionUi')
    ).toBe('D:\\AionUi\\AionUi/docs/fork/ISSUES.md');
    expect(resolveInlinePath({ raw: 'docs/fork/', kind: 'relative', isDirectory: true }, '/workspace/project/')).toBe(
      '/workspace/project/docs/fork/'
    );
  });

  it('cannot resolve a relative path without a workspace', () => {
    expect(
      resolveInlinePath({ raw: 'docs/fork/ISSUES.md', kind: 'relative', isDirectory: false }, undefined)
    ).toBeNull();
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
    const probe = vi.fn<() => Promise<boolean>>().mockResolvedValueOnce(false).mockResolvedValueOnce(true);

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

describe('detectInlineUrl', () => {
  it.each(['https://example.com/docs', 'http://127.0.0.1:3000/x?y=1#z', '  https://a.com/b  '])('accepts %s', (raw) => {
    expect(detectInlineUrl(raw)).toBe(raw.trim());
  });

  it.each([
    'ftp://example.com/a',
    'file:///D:/a.md',
    'javascript:alert(1)',
    'vscode://settings',
    'https://example.com/a b',
    'example.com/a',
    'docs/fork/ISSUES.md',
    'https://',
  ])('rejects %s', (raw) => {
    expect(detectInlineUrl(raw)).toBeNull();
  });
});

describe('detectBareFilename', () => {
  it.each(['package.json', 'index.php', 'report.md', 'config.yaml', 'component.tsx', 'styles.css'])(
    'accepts %s',
    (raw) => {
      expect(detectBareFilename(raw)).toEqual({ raw });
    }
  );

  it.each([
    // Versions / decimals.
    'v2.2.2',
    '2.2.2',
    '1.5',
    // Not a bare name.
    'docs/fork/ISSUES.md',
    'D:\\repo\\a.md',
    '/etc/hosts',
    '.env',
    // No letter-led extension or no extension.
    'README',
    'file.123',
    // Whitespace / glob / URL / traversal shapes.
    'my file.md',
    'index.*.php',
    'https://example.com/a.md',
    '..',
    // Code-like tokens that are not files (the allowlist keeps these inert).
    'console.log',
    'Array.prototype',
    'data.length',
    'event.target',
    'archive.tar.gz',
  ])('rejects %s', (raw) => {
    expect(detectBareFilename(raw)).toBeNull();
  });
});

describe('bare filename resolution', () => {
  it('tries the workspace, then each sibling repository', () => {
    expect(buildBareFilenameCandidates('package.json', 'D:\\AionUi\\')).toEqual([
      'D:\\AionUi/package.json',
      'D:\\AionUi/AionUi/package.json',
      'D:\\AionUi/AionCore/package.json',
      'D:\\AionUi/aionrs/package.json',
    ]);
  });

  it('returns the first existing candidate', async () => {
    const probe = vi.fn(async (candidate: string) => candidate.endsWith('/AionUi/package.json'));

    await expect(resolveBareFilenameAsync('package.json', 'D:\\AionUi', probe)).resolves.toEqual({
      path: 'D:\\AionUi/AionUi/package.json',
      attempted: ['D:\\AionUi/package.json', 'D:\\AionUi/AionUi/package.json'],
    });
  });

  it('returns null when no root contains the name', async () => {
    const probe = vi.fn(async () => false);

    await expect(resolveBareFilenameAsync('package.json', 'D:\\AionUi', probe)).resolves.toEqual({
      path: null,
      attempted: [
        'D:\\AionUi/package.json',
        'D:\\AionUi/AionUi/package.json',
        'D:\\AionUi/AionCore/package.json',
        'D:\\AionUi/aionrs/package.json',
      ],
    });
  });

  it('stays unresolvable without a workspace or without a probe (WebUI)', async () => {
    await expect(
      resolveBareFilenameAsync(
        'package.json',
        undefined,
        vi.fn(async () => true)
      )
    ).resolves.toEqual({
      path: null,
      attempted: [],
    });
    await expect(resolveBareFilenameAsync('package.json', 'D:\\AionUi')).resolves.toEqual({
      path: null,
      attempted: [
        'D:\\AionUi/package.json',
        'D:\\AionUi/AionUi/package.json',
        'D:\\AionUi/AionCore/package.json',
        'D:\\AionUi/aionrs/package.json',
      ],
    });
  });
});

describe('toProjectRelative (REQ-031 copy relative path)', () => {
  it.each([
    // Windows: one root ends in a separator, the drive letter case disagrees.
    ['D:\\AionUi\\AionUi\\docs\\fork\\ISSUES.md', 'D:\\AionUi\\', 'AionUi/docs/fork/ISSUES.md'],
    ['d:\\aionui\\packages\\desktop\\src\\index.ts', 'D:\\AionUi', 'packages/desktop/src/index.ts'],
    // Mixed separators from a workspace probe.
    ['D:\\AionUi/pkg/a.ts', 'D:\\AionUi', 'pkg/a.ts'],
    // POSIX is case-sensitive.
    ['/repo/src/a.ts', '/repo/', 'src/a.ts'],
    // A directory keeps no trailing separator.
    ['/ws/docs/fork/', '/ws', 'docs/fork'],
    // The root itself is its own relative path.
    ['D:\\AionUi', 'D:\\AionUi\\', '.'],
  ])('maps %s under %s to %s', (absolute, root, expected) => {
    expect(toProjectRelative(absolute, root)).toBe(expected);
  });

  it.each([[undefined], [''], ['   ']])('returns undefined without a project root (%s)', (root) => {
    expect(toProjectRelative('D:\\AionUi\\a.ts', root)).toBeUndefined();
  });

  it('rejects paths outside the root or sharing only a name prefix', () => {
    // Shared prefix that does not land on a separator is not containment.
    expect(toProjectRelative('D:\\AionUiExtra\\a.ts', 'D:\\AionUi')).toBeUndefined();
    // POSIX case is meaningful, so /Repo is a different directory from /repo.
    expect(toProjectRelative('/Repo/a.ts', '/repo')).toBeUndefined();
  });
});
