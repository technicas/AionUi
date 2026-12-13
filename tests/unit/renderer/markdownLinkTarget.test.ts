import { describe, expect, it } from 'vitest';
import { classifyMarkdownLink } from '../../../packages/desktop/src/renderer/components/Markdown/markdownUtils';

describe('classifyMarkdownLink', () => {
  it('keeps http, https and mailto links external', () => {
    expect(classifyMarkdownLink('https://aionui.com/docs', '/repo/docs')).toMatchObject({ kind: 'external' });
    expect(classifyMarkdownLink('http://example.com', '/repo/docs')).toMatchObject({ kind: 'external' });
    expect(classifyMarkdownLink('mailto:a@b.com', '/repo/docs')).toMatchObject({ kind: 'external' });
    expect(classifyMarkdownLink('//cdn.example.com/x', '/repo/docs')).toMatchObject({ kind: 'external' });
  });

  it('treats fragment-only links as in-document anchors', () => {
    expect(classifyMarkdownLink('#bug-022', '/repo/docs')).toMatchObject({ kind: 'anchor' });
  });

  it('resolves relative links against the document directory', () => {
    expect(classifyMarkdownLink('./features/websearch.md', '/repo/docs/fork')).toMatchObject({
      kind: 'local',
      reference: { filePath: '/repo/docs/fork/features/websearch.md' },
    });
    expect(classifyMarkdownLink('AGENTS.md', '/repo/docs/fork')).toMatchObject({
      kind: 'local',
      reference: { filePath: '/repo/docs/fork/AGENTS.md' },
    });
    expect(classifyMarkdownLink('../up.md', '/repo/docs/fork')).toMatchObject({
      kind: 'local',
      reference: { filePath: '/repo/docs/up.md' },
    });
  });

  it('resolves document-relative links that carry a plain anchor', () => {
    expect(classifyMarkdownLink('./ISSUES.md#bug-001', '/repo/docs/fork')).toMatchObject({
      kind: 'local',
      reference: { filePath: '/repo/docs/fork/ISSUES.md', anchor: 'bug-001' },
    });
    expect(classifyMarkdownLink('AGENTS.md#section', '/repo/docs/fork')).toMatchObject({
      kind: 'local',
      reference: { filePath: '/repo/docs/fork/AGENTS.md', anchor: 'section' },
    });
    expect(classifyMarkdownLink('../up.md#x', '/repo/docs/fork')).toMatchObject({
      kind: 'local',
      reference: { filePath: '/repo/docs/up.md', anchor: 'x' },
    });
  });

  it('keeps line anchors on document-relative links as line references', () => {
    expect(classifyMarkdownLink('./file.ts#L10', '/repo/docs/fork')).toMatchObject({
      kind: 'local',
      reference: { filePath: '/repo/docs/fork/file.ts', line: 10 },
    });
  });

  it('keeps absolute local paths working unchanged', () => {
    expect(classifyMarkdownLink('D:/repo/docs/a.md', '/repo/docs/fork')).toMatchObject({
      kind: 'local',
      reference: { filePath: 'D:/repo/docs/a.md' },
    });
    expect(classifyMarkdownLink('/Users/demo/a.md', '/repo/docs/fork')).toMatchObject({
      kind: 'local',
      reference: { filePath: '/Users/demo/a.md' },
    });
  });

  it('marks relative links unresolved when there is no document directory', () => {
    expect(classifyMarkdownLink('./features/websearch.md')).toMatchObject({ kind: 'unresolved-relative' });
    expect(classifyMarkdownLink('AGENTS.md', undefined)).toMatchObject({ kind: 'unresolved-relative' });
  });
});
