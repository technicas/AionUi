import { describe, expect, it } from 'vitest';
import {
  BARE_DOC_LINK_TITLE,
  transformBareDocFilenames,
} from '../../../packages/desktop/src/renderer/components/Markdown/bareDocFileRemark';

const paragraph = (value: string) => ({ type: 'paragraph', children: [{ type: 'text', value }] });
const texts = (tree: { children?: Array<{ type: string; value?: string }> }) =>
  (tree.children ?? []).map((node) => (node.type === 'text' ? node.value : `<${node.type}>`));

describe('bare document filename remark transform', () => {
  it('wraps doc filenames in prose as marked relative links', () => {
    const tree = paragraph('See FEATURES.md and BUGFIXES.md for details.');
    expect(transformBareDocFilenames(tree)).toBe(true);
    const nodes = tree.children;
    expect(nodes[0]).toMatchObject({ type: 'text', value: 'See ' });
    expect(nodes[1]).toMatchObject({ type: 'link', url: './FEATURES.md', title: BARE_DOC_LINK_TITLE });
    expect(nodes[3]).toMatchObject({ type: 'link', url: './BUGFIXES.md', title: BARE_DOC_LINK_TITLE });
  });

  it('ignores words without a document extension', () => {
    const tree = paragraph('The CHANGELOG and version 2.2.2 stay plain.');
    expect(transformBareDocFilenames(tree)).toBe(false);
    expect(texts(tree)).toEqual(['The CHANGELOG and version 2.2.2 stay plain.']);
  });

  it('ignores filenames inside URLs, emails and existing links', () => {
    const tree = paragraph('https://example.com/a.md and a@b.md');
    transformBareDocFilenames(tree);
    expect(texts(tree)).toEqual(['https://example.com/a.md and a@b.md']);

    const linked = {
      type: 'paragraph',
      children: [{ type: 'link', url: 'https://x', children: [{ type: 'text', value: 'FEATURES.md' }] }],
    };
    transformBareDocFilenames(linked);
    expect(linked.children[0].children[0].value).toBe('FEATURES.md');
    expect(linked.children[0].children[0].type).toBe('text');
  });

  it('ignores inline code', () => {
    const tree = {
      type: 'paragraph',
      children: [{ type: 'inlineCode', value: 'FEATURES.md' }],
    };
    expect(transformBareDocFilenames(tree)).toBe(false);
  });
});
