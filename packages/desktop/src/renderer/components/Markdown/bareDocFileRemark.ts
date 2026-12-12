/**
 * Remark plugin: turn bare document filenames in prose into relative links.
 *
 * BUG-084 follow-up: prose such as "see FEATURES.md" should be clickable, but a
 * bare filename has no directory of its own. The plugin rewrites the text node
 * to `./FEATURES.md` and marks it with a title so the renderers can resolve it
 * against the containing document and only show it as a link when the file
 * actually exists (BareDocFileLink).
 *
 * Deliberately conservative: only known document extensions, whole-word
 * boundaries, and only text nodes — never inside code, existing links, URLs or
 * email addresses.
 */

export const BARE_DOC_LINK_TITLE = 'aionui-bare-file';

const DOC_EXTENSIONS = 'md|markdown|mdx|txt|rst|adoc|pdf|doc|docx|odt|rtf';
const BARE_DOC_RE = new RegExp(`(?<![\\w./\\\\@-])([A-Za-z0-9][A-Za-z0-9_.-]*\\.(?:${DOC_EXTENSIONS}))(?![\\w])`, 'gi');

type MdNode = {
  type: string;
  value?: string;
  url?: string;
  title?: string;
  children?: MdNode[];
};

const SKIP_TYPES = new Set([
  'code',
  'inlineCode',
  'link',
  'linkReference',
  'image',
  'imageReference',
  'definition',
  'html',
]);

/** Exposed for unit tests; mutates the tree in place. */
export function transformBareDocFilenames(tree: MdNode): boolean {
  let changed = false;

  const visit = (node: MdNode): void => {
    if (!node.children || SKIP_TYPES.has(node.type)) return;
    const next: MdNode[] = [];
    for (const child of node.children) {
      if (child.type === 'text' && typeof child.value === 'string') {
        const parts: MdNode[] = [];
        let lastIndex = 0;
        BARE_DOC_RE.lastIndex = 0;
        let match = BARE_DOC_RE.exec(child.value);
        while (match) {
          const name = match[1];
          if (match.index > lastIndex) {
            parts.push({ type: 'text', value: child.value.slice(lastIndex, match.index) });
          }
          parts.push({
            type: 'link',
            url: `./${name}`,
            title: BARE_DOC_LINK_TITLE,
            children: [{ type: 'text', value: name }],
          });
          lastIndex = match.index + match[0].length;
          changed = true;
          match = BARE_DOC_RE.exec(child.value);
        }
        if (parts.length > 0) {
          if (lastIndex < child.value.length) parts.push({ type: 'text', value: child.value.slice(lastIndex) });
          next.push(...parts);
        } else {
          next.push(child);
        }
        continue;
      }
      visit(child);
      next.push(child);
    }
    node.children = next;
  };

  visit(tree);
  return changed;
}

/** Remark plugin entry point (remark 15 / react-markdown 9 transformer shape). */
export function remarkBareDocFileLinks() {
  return (tree: MdNode): void => {
    transformBareDocFilenames(tree);
  };
}
