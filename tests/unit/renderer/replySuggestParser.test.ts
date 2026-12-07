/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  getLatestReplySuggest,
  hasReplySuggest,
  parseReplySuggest,
  stripReplySuggest,
} from '@/renderer/utils/chat/replySuggestParser';
import { getLastAssistantText } from '@/renderer/utils/chat/getLastAssistantText';
import { buildTurnClipboardText } from '@/renderer/utils/chat/turnCopy';

const assistantText = (content: string, overrides: Record<string, unknown> = {}) =>
  ({
    id: `m-${content.length}-${Object.keys(overrides).length}`,
    msg_id: 'm',
    type: 'text',
    position: 'left',
    conversation_id: 'conversation',
    created_at: 1,
    content: { content },
    ...overrides,
  }) as never;

describe('parseReplySuggest', () => {
  it('extracts the first plain-text suggestion', () => {
    expect(parseReplySuggest('是否确认？\n\n[REPLY_SUGGEST]是的[/REPLY_SUGGEST]')).toBe('是的');
    expect(parseReplySuggest('[reply_suggest] 同意，继续 [/reply_suggest]')).toBe('同意，继续');
    expect(parseReplySuggest('[REPLY_SUGGEST]a[/REPLY_SUGGEST] [REPLY_SUGGEST]b[/REPLY_SUGGEST]')).toBe('a');
  });

  it('rejects malformed or risky suggestions', () => {
    expect(parseReplySuggest('no marker')).toBeNull();
    expect(parseReplySuggest('[REPLY_SUGGEST][/REPLY_SUGGEST]')).toBeNull();
    expect(parseReplySuggest('[REPLY_SUGGEST]line1\nline2[/REPLY_SUGGEST]')).toBeNull();
    expect(parseReplySuggest('[REPLY_SUGGEST]/clear[/REPLY_SUGGEST]')).toBeNull();
    expect(parseReplySuggest('[REPLY_SUGGEST]ask @someone[/REPLY_SUGGEST]')).toBeNull();
    expect(parseReplySuggest(`[REPLY_SUGGEST]${'x'.repeat(201)}[/REPLY_SUGGEST]`)).toBeNull();
    expect(parseReplySuggest('[REPLY_SUGGEST]open[/REPLY_SUGGEST')).toBeNull();
  });
});

describe('stripReplySuggest', () => {
  it('removes the marker from display and copy helpers', () => {
    const content = '是否确认？\n\n[REPLY_SUGGEST]是的[/REPLY_SUGGEST]';
    expect(stripReplySuggest(content)).toBe('是否确认？');
    expect(getLastAssistantText([assistantText(content)], false)).toBe('是否确认？');
    expect(buildTurnClipboardText([content])).toBe('是否确认？');
    expect(hasReplySuggest(content)).toBe(true);
  });

  it('returns text without a marker byte-for-byte unchanged', () => {
    const content = '  plain reply\n\n';
    expect(stripReplySuggest(content)).toBe(content);
    expect(getLastAssistantText([assistantText(content)], false)).toBe(content);
  });
});

describe('getLatestReplySuggest', () => {
  it('reads only the latest non-empty assistant text', () => {
    const older = assistantText('[REPLY_SUGGEST]旧的建议[/REPLY_SUGGEST]');
    const latest = assistantText('这是新的回答，没有建议');

    expect(getLatestReplySuggest([older, latest], false)).toBeNull();
    expect(
      getLatestReplySuggest([latest, assistantText('思考\n[REPLY_SUGGEST]新的建议[/REPLY_SUGGEST]')], false)
    ).toBe('新的建议');
  });

  it('ignores user messages, hidden messages and streaming turns', () => {
    const marker = '[REPLY_SUGGEST]是的[/REPLY_SUGGEST]';
    expect(getLatestReplySuggest([assistantText(marker, { position: 'right' })], false)).toBeNull();
    expect(getLatestReplySuggest([assistantText(marker, { hidden: true })], false)).toBeNull();
    expect(getLatestReplySuggest([assistantText(marker)], true)).toBeNull();
  });
});
