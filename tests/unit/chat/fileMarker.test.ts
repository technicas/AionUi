/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';

import {
  parseAssistantImageMarker,
  parseFileMarker,
  isPathInsideWorkspace,
  resolveMessageFilePath,
} from '@/renderer/pages/conversation/Messages/components/fileMarker';

const FILES = '[[AION_FILES]]';

describe('parseFileMarker', () => {
  it('is a no-op when the message cannot carry attachments', () => {
    const content = `hi\n\n${FILES}\n/abs/a.rs`;
    expect(parseFileMarker(content, false)).toEqual({ text: content, files: [] });
  });

  it('splits the text from the attachment paths', () => {
    const { text, files } = parseFileMarker(`看下这个\n\n${FILES}\n/abs/a.rs\n/abs/b.rs`, true);
    expect(text).toBe('看下这个');
    expect(files).toEqual(['/abs/a.rs', '/abs/b.rs']);
  });

  it('renders verbatim when a non-path line follows the marker', () => {
    // All-or-nothing on purpose: a message that merely mentions the marker must
    // not have its tail eaten.
    const content = `hi\n\n${FILES}\nnot a path`;
    expect(parseFileMarker(content, true)).toEqual({ text: content, files: [] });
  });

  it('renders verbatim when the marker has nothing after it', () => {
    const content = `hi\n\n${FILES}`;
    expect(parseFileMarker(content, true)).toEqual({ text: content, files: [] });
  });

  // The regression this file exists for. The backend now keeps [[AION_FILES]]
  // last, but relying on that alone meant any future trailing block silently
  // killed the file chips and dumped the raw marker into the bubble.
  it('still parses paths when another marker block follows the files block', () => {
    const content = [
      '看下 src/auth.rs，然后问下他',
      '',
      FILES,
      '/Users/you/proj/src/auth.rs',
      '',
      '[[AION_SESSIONS]]',
      '重构-鉴权模块\tconv_019f\tworkspace: same',
      '[[/AION_SESSIONS]]',
    ].join('\n');

    const { text, files } = parseFileMarker(content, true);

    expect(files).toEqual(['/Users/you/proj/src/auth.rs']);
    expect(text).not.toContain(FILES);
    expect(text).not.toContain('/Users/you/proj/src/auth.rs');
    // The trailing block is left in place for the session parser to consume —
    // dropping it here would swallow the `@@` chips instead.
    expect(text).toContain('[[AION_SESSIONS]]');
  });

  it('stops at the next marker even when that block contains slashes', () => {
    // A cross-workspace session line carries an absolute path, so it would pass
    // the path test and be misreported as an attachment.
    const content = [
      'hi',
      '',
      FILES,
      '/abs/a.rs',
      '[[AION_SESSIONS]]',
      '文档站改版\tconv_01a0\tworkspace: /Users/x/docs（与你不同）',
      '[[/AION_SESSIONS]]',
    ].join('\n');

    expect(parseFileMarker(content, true).files).toEqual(['/abs/a.rs']);
  });

  it('reads the last files marker when the text quotes an earlier one', () => {
    const content = `talking about ${FILES}\n\n${FILES}\n/abs/a.rs`;
    const { files } = parseFileMarker(content, true);
    expect(files).toEqual(['/abs/a.rs']);
  });
});

describe('resolveMessageFilePath', () => {
  it('leaves absolute paths alone', () => {
    expect(resolveMessageFilePath('/abs/a.rs', '/ws')).toBe('/abs/a.rs');
  });

  it('joins a relative path onto the workspace', () => {
    expect(resolveMessageFilePath('src/a.rs', '/ws/')).toBe('/ws/src/a.rs');
  });

  it('returns the path unchanged without a workspace', () => {
    expect(resolveMessageFilePath('src/a.rs')).toBe('src/a.rs');
  });

  it('keeps backend managed absolute paths verbatim, never joining them onto the workspace (BUG-218)', () => {
    const workspace = 'C:\\Program Files (x86)\\Roland\\V-DrumsTutorDT1';
    const managed = 'C:\\Users\\pyzn\\AppData\\Roaming\\AionUi\\aionui\\tool-images\\conv-1\\tool-1.png';
    expect(resolveMessageFilePath(managed, workspace)).toBe(managed);
    expect(resolveMessageFilePath('D:/AionUi/tool-images/conv-2/tool-2.png', workspace)).toBe(
      'D:/AionUi/tool-images/conv-2/tool-2.png'
    );
    expect(resolveMessageFilePath('E:\\managed\\tool-images\\conv-3\\tool-3.jpg', '/workspace/demo')).toBe(
      'E:\\managed\\tool-images\\conv-3\\tool-3.jpg'
    );
    expect(resolveMessageFilePath('\\\\server\\share\\tool-images\\tool-4.png', '/workspace/demo')).toBe(
      '\\\\server\\share\\tool-images\\tool-4.png'
    );
    expect(resolveMessageFilePath('/managed/tool-images/tool-5.png', workspace)).toBe(
      '/managed/tool-images/tool-5.png'
    );
    expect(isPathInsideWorkspace(managed, workspace)).toBe(false);
  });
});

describe('parseAssistantImageMarker (#4268)', () => {
  it('splits generated image paths out of an assistant reply', () => {
    const { text, files } = parseAssistantImageMarker(`Here you go.\n\n${FILES}\n/workspace/demo/cat.png`);
    expect(text).toBe('Here you go.');
    expect(files).toEqual(['/workspace/demo/cat.png']);
  });

  it('keeps non-image marker blocks verbatim', () => {
    const content = `notes\n\n${FILES}\n/workspace/demo/report.pdf`;
    expect(parseAssistantImageMarker(content)).toEqual({ text: content, files: [] });
  });

  it('keeps non-image paths from a mixed block visible as text', () => {
    const { text, files } = parseAssistantImageMarker(
      `done\n\n${FILES}\n/workspace/demo/cat.webp\n/workspace/demo/report.pdf`
    );
    expect(files).toEqual(['/workspace/demo/cat.webp']);
    expect(text).toContain('/workspace/demo/report.pdf');
    expect(text).not.toContain(FILES);
  });

  it('treats absence of the marker as unchanged content', () => {
    expect(parseAssistantImageMarker('plain text')).toEqual({ text: 'plain text', files: [] });
  });
});

describe('isPathInsideWorkspace (#4268)', () => {
  it('accepts the workspace root and children, rejects siblings and outside paths', () => {
    expect(isPathInsideWorkspace('/workspace/demo', '/workspace/demo')).toBe(true);
    expect(isPathInsideWorkspace('/workspace/demo/a/cat.png', '/workspace/demo')).toBe(true);
    expect(isPathInsideWorkspace('/workspace/demo-evil/cat.png', '/workspace/demo')).toBe(false);
    expect(isPathInsideWorkspace('/tmp/cat.png', '/workspace/demo')).toBe(false);
  });

  it('normalises separators and rejects a missing workspace', () => {
    expect(isPathInsideWorkspace('C:\\work\\demo\\a.png', 'C:\\work\\demo')).toBe(true);
    expect(isPathInsideWorkspace('/workspace/demo/a.png', undefined)).toBe(false);
  });
});
