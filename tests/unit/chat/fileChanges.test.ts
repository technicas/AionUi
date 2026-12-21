/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  aggregateFileStats,
  deriveSummaryFromLegacyDiff,
  extractFileChanges,
  formatPathForDisplay,
  normalizeFileChangeSummary,
  splitDisplayPath,
} from '../../../packages/desktop/src/common/chat/fileChanges';

describe('normalizeFileChangeSummary', () => {
  it('parses a structured multi-file summary', () => {
    const summary = normalizeFileChangeSummary({
      result: 'applied',
      files: [
        { path: 'notes/f.txt', op: 'add', status: 'applied', added: 1, diff: '@@ -0,0 +1 @@\n+hello' },
        { path: 'src/app.ts', op: 'update', status: 'applied', added: 38, removed: 7 },
        { path: 'notes/e.txt', old_path: 'notes/d.txt', op: 'move', status: 'applied', binary: true },
      ],
    });
    expect(summary).not.toBeNull();
    expect(summary?.result).toBe('applied');
    expect(summary?.files).toHaveLength(3);
    expect(summary?.files[0].diff).toContain('+hello');
    expect(summary?.files[2]).toMatchObject({ op: 'move', old_path: 'notes/d.txt', binary: true });
  });

  it('returns null when the payload or file list is missing/empty/invalid', () => {
    expect(normalizeFileChangeSummary(null)).toBeNull();
    expect(normalizeFileChangeSummary('text')).toBeNull();
    expect(normalizeFileChangeSummary({})).toBeNull();
    expect(normalizeFileChangeSummary({ files: [] })).toBeNull();
    expect(normalizeFileChangeSummary({ files: [{ op: 'add' }] })).toBeNull();
    expect(normalizeFileChangeSummary({ files: [{ path: '   ' }] })).toBeNull();
    expect(normalizeFileChangeSummary({ files: ['bad'] })).toBeNull();
  });

  it('defaults unknown op to update, unknown status to applied and bad counts to 0', () => {
    const summary = normalizeFileChangeSummary({
      files: [
        { path: 'a.ts', op: 'rename', status: 'weird', added: 'nope', removed: -5 },
        { path: 'b.ts', op: 'delete', status: 'failed', added: 3.9, removed: Number.POSITIVE_INFINITY },
      ],
    });
    expect(summary?.files[0]).toMatchObject({ op: 'update', status: 'applied', added: 0, removed: 0 });
    expect(summary?.files[1]).toMatchObject({ op: 'delete', status: 'failed', added: 3, removed: 0 });
  });

  it('dedupes by path keeping the first entry and merging counts', () => {
    const summary = normalizeFileChangeSummary({
      files: [
        { path: 'a.ts', op: 'update', status: 'applied', added: 2, removed: 1 },
        { path: 'a.ts', op: 'add', status: 'failed', added: 5, removed: 4, error: 'disk busy' },
      ],
    });
    expect(summary?.files).toHaveLength(1);
    expect(summary?.files[0]).toMatchObject({ op: 'update', status: 'applied', added: 7, removed: 5 });
    expect(summary?.files[0].error).toBe('disk busy');
  });

  it('derives the result when the wire result is missing or unknown', () => {
    expect(normalizeFileChangeSummary({ files: [{ path: 'a.ts', status: 'pending' }] })?.result).toBe('pending');
    expect(
      normalizeFileChangeSummary({
        files: [
          { path: 'a.ts', status: 'applied' },
          { path: 'b.ts', status: 'failed' },
        ],
      })?.result
    ).toBe('partial');
    expect(normalizeFileChangeSummary({ files: [{ path: 'a.ts', status: 'failed' }], result: 'bogus' })?.result).toBe(
      'failed'
    );
    expect(normalizeFileChangeSummary({ files: [{ path: 'a.ts', status: 'rolled_back' }] })?.result).toBe(
      'rolled_back'
    );
    expect(normalizeFileChangeSummary({ files: [{ path: 'a.ts', status: 'rollback_failed' }] })?.result).toBe(
      'rollback_failed'
    );
  });

  it('parses rollback counters and drops invalid rollback objects', () => {
    expect(
      normalizeFileChangeSummary({ files: [{ path: 'a.ts' }], rollback: { attempted: 3, restored: 2, failed: 1 } })
        ?.rollback
    ).toEqual({ attempted: 3, restored: 2, failed: 1 });
    expect(normalizeFileChangeSummary({ files: [{ path: 'a.ts' }], rollback: {} })?.rollback).toBeUndefined();
    expect(normalizeFileChangeSummary({ files: [{ path: 'a.ts' }], rollback: 'x' })?.rollback).toBeUndefined();
  });
});

describe('deriveSummaryFromLegacyDiff', () => {
  const updateDiff = [
    'diff --git a/src/app.ts b/src/app.ts',
    '--- a/src/app.ts',
    '+++ b/src/app.ts',
    '@@ -1,2 +1,2 @@',
    '-old line',
    '+new line',
    '+another line',
  ].join('\n');

  it('derives an update summary with line counts', () => {
    const summary = deriveSummaryFromLegacyDiff(updateDiff, 'src/app.ts');
    expect(summary.result).toBe('applied');
    expect(summary.files[0]).toMatchObject({
      path: 'src/app.ts',
      op: 'update',
      status: 'applied',
      added: 2,
      removed: 1,
      diff: updateDiff,
    });
  });

  it('detects add from /dev/null or new file mode', () => {
    const diff = ['--- /dev/null', '+++ b/notes/new.txt', '@@ -0,0 +1 @@', '+hello'].join('\n');
    expect(deriveSummaryFromLegacyDiff(diff, 'notes/new.txt').files[0]).toMatchObject({
      path: 'notes/new.txt',
      op: 'add',
      added: 1,
      removed: 0,
    });
  });

  it('detects delete from /dev/null or deleted file mode', () => {
    const diff = ['--- a/old.txt', '+++ /dev/null', '@@ -1 +0,0 @@', '-bye'].join('\n');
    expect(deriveSummaryFromLegacyDiff(diff, 'old.txt').files[0]).toMatchObject({
      path: 'old.txt',
      op: 'delete',
      added: 0,
      removed: 1,
    });
  });

  it('falls back to the file name hint when the diff has no usable path', () => {
    const summary = deriveSummaryFromLegacyDiff('@@ -1 +1 @@\n-a\n+b', 'fallback.ts');
    expect(summary.files[0]).toMatchObject({ path: 'fallback.ts', op: 'update', added: 1, removed: 1 });
  });
});

describe('aggregateFileStats', () => {
  it('sums defined counts and ignores unknown ones', () => {
    expect(aggregateFileStats([{ added: 2, removed: 1 }, { added: 3 }, { removed: 4 }, {}])).toEqual({
      added: 5,
      removed: 5,
    });
  });
});

describe('formatPathForDisplay / splitDisplayPath', () => {
  it('strips the workspace prefix and normalizes separators', () => {
    expect(formatPathForDisplay('C:\\ws\\src\\app.ts', 'C:/ws')).toBe('src/app.ts');
    expect(formatPathForDisplay('/home/u/ws/notes/f.txt', '/home/u/ws/')).toBe('notes/f.txt');
  });

  it('keeps paths outside the workspace unchanged', () => {
    expect(formatPathForDisplay('/etc/hosts', '/home/u/ws')).toBe('/etc/hosts');
    expect(formatPathForDisplay('/home/u/ws2/a.ts', '/home/u/ws')).toBe('/home/u/ws2/a.ts');
    expect(formatPathForDisplay('src/app.ts', undefined)).toBe('src/app.ts');
    expect(formatPathForDisplay('C:\\other\\a.ts', '')).toBe('C:/other/a.ts');
  });

  it('splits a display path into file name and parent directory', () => {
    expect(splitDisplayPath('src/app.ts')).toEqual({ fileName: 'app.ts', dir: 'src' });
    expect(splitDisplayPath('README.md')).toEqual({ fileName: 'README.md', dir: '' });
  });
});

describe('extractFileChanges', () => {
  const summary = {
    result: 'applied',
    files: [{ path: 'a.ts', op: 'update', status: 'applied', added: 1, removed: 1 }],
  };

  it('extracts from tool_call content.file_changes and keeps the tool name', () => {
    const extracted = extractFileChanges({
      type: 'tool_call',
      content: { name: 'ApplyPatch', file_changes: summary },
    });
    expect(extracted.cards).toHaveLength(1);
    expect(extracted.cards[0]).toMatchObject({ tool: 'ApplyPatch', summary: { result: 'applied' } });
  });

  it('returns no card when the structured field is missing or invalid (no text guessing)', () => {
    expect(
      extractFileChanges({
        type: 'tool_call',
        content: { name: 'ApplyPatch', output: 'ApplyPatch failed (no files were changed)' },
      }).cards
    ).toEqual([]);
    expect(
      extractFileChanges({ type: 'tool_call', content: { name: 'ApplyPatch', file_changes: { files: [] } } }).cards
    ).toEqual([]);
    expect(extractFileChanges({ type: 'text', content: { content: 'hello' } }).cards).toEqual([]);
  });

  it('extracts from tool_group items and keeps items without file_changes as remaining', () => {
    const extracted = extractFileChanges({
      type: 'tool_group',
      content: [
        { call_id: 'c1', name: 'Read', status: 'Success' },
        { call_id: 'c2', name: 'ApplyPatch', status: 'Success', file_changes: summary },
      ],
    });
    expect(extracted.cards).toHaveLength(1);
    expect(extracted.cards[0]).toMatchObject({ tool: 'ApplyPatch', itemId: 'c2' });
    expect(extracted.remainingToolGroupContent).toEqual([{ call_id: 'c1', name: 'Read', status: 'Success' }]);
  });

  it('leaves a tool_group without structured items untouched', () => {
    const extracted = extractFileChanges({
      type: 'tool_group',
      content: [{ call_id: 'c1', name: 'Read', status: 'Success' }],
    });
    expect(extracted.cards).toEqual([]);
    expect(extracted.remainingToolGroupContent).toBeUndefined();
  });
});
