import { describe, expect, it } from 'vitest';
import { resolveMarkdownDocumentBase, resolveProjectRelativeHref } from '@/renderer/components/Markdown/markdownUtils';

describe('resolveProjectRelativeHref', () => {
  const doc = 'docs/fork/BUGFIXES.md';

  it('resolves a sibling document into a project relative path', () => {
    expect(resolveProjectRelativeHref('./bugs/BUG-083.md', doc)).toMatchObject({
      relativePath: 'docs/fork/bugs/BUG-083.md',
      rawReference: 'docs/fork/bugs/BUG-083.md',
    });
  });

  it('walks up with .. inside the project root', () => {
    expect(resolveProjectRelativeHref('../up.md', doc)).toMatchObject({
      relativePath: 'docs/up.md',
    });
  });

  it('rejects traversal that escapes the project root', () => {
    expect(resolveProjectRelativeHref('../../../x.md', doc)).toBeNull();
    expect(resolveProjectRelativeHref('../../..', doc)).toBeNull();
  });

  it('keeps anchors and line suffixes on the resolved path', () => {
    expect(resolveProjectRelativeHref('./x.md#bug-001', doc)).toMatchObject({
      relativePath: 'docs/fork/x.md',
      anchor: 'bug-001',
    });
    expect(resolveProjectRelativeHref('./x.md:12', doc)).toMatchObject({
      relativePath: 'docs/fork/x.md',
      line: 12,
    });
  });

  it('refuses in-document, absolute and scheme hrefs', () => {
    expect(resolveProjectRelativeHref('#bug-001', doc)).toBeNull();
    expect(resolveProjectRelativeHref('/abs/x.md', doc)).toBeNull();
    expect(resolveProjectRelativeHref('file:///D:/x.md', doc)).toBeNull();
    expect(resolveProjectRelativeHref('https://example.com/x.md', doc)).toBeNull();
    expect(resolveProjectRelativeHref('C:/x.md', doc)).toBeNull();
  });
});

describe('resolveMarkdownDocumentBase', () => {
  it('keeps an absolute file_path base', () => {
    expect(resolveMarkdownDocumentBase('D:/repo/docs/fork/BUGFIXES.md')).toBe('D:/repo/docs/fork/');
    expect(resolveMarkdownDocumentBase('/repo/docs/fork/BUGFIXES.md')).toBe('/repo/docs/fork/');
  });

  it('normalizes a file:/// file_path before taking the base', () => {
    expect(resolveMarkdownDocumentBase('file:///D:/repo/docs/fork/BUGFIXES.md')).toBe('D:/repo/docs/fork/');
  });

  it('joins a relative file_path against the workspace', () => {
    expect(resolveMarkdownDocumentBase('docs/fork/BUGFIXES.md', 'D:/AionUi/AionUi')).toBe('D:/AionUi/AionUi/docs/fork');
  });

  it('stays unresolved when a relative file_path has no workspace', () => {
    expect(resolveMarkdownDocumentBase('docs/fork/BUGFIXES.md')).toBeUndefined();
    expect(resolveMarkdownDocumentBase(undefined, 'D:/AionUi/AionUi')).toBeUndefined();
  });
});
