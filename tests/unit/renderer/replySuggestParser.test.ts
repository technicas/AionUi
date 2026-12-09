/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  getLatestEventReplySuggest,
  getLatestReplySuggest,
  hasReplySuggest,
  parseReplySuggest,
  parseReplySuggests,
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
    expect(parseReplySuggest('[REPLY_SUGGEST]:command[/REPLY_SUGGEST]')).toBeNull();
    expect(parseReplySuggest('[REPLY_SUGGEST]ask @someone[/REPLY_SUGGEST]')).toBeNull();
    expect(parseReplySuggest('[REPLY_SUGGEST]open[/REPLY_SUGGEST')).toBeNull();
  });

  it('enforces the 40-character limit on characters, not UTF-16 units', () => {
    expect(parseReplySuggest(`[REPLY_SUGGEST]${'x'.repeat(40)}[/REPLY_SUGGEST]`)).toBe('x'.repeat(40));
    expect(parseReplySuggest(`[REPLY_SUGGEST]${'x'.repeat(41)}[/REPLY_SUGGEST]`)).toBeNull();
    // 40 CJK characters are 40 characters even though they are 2 UTF-16 units each.
    expect(parseReplySuggest(`[REPLY_SUGGEST]${'是'.repeat(40)}[/REPLY_SUGGEST]`)).toBe('是'.repeat(40));
    expect(parseReplySuggest(`[REPLY_SUGGEST]${'是'.repeat(41)}[/REPLY_SUGGEST]`)).toBeNull();
  });

  it('normalizes NFC, dedupes and keeps at most five entries', () => {
    const nfc = 'caf' + String.fromCharCode(0xe9);
    const nfd = 'cafe' + String.fromCharCode(0x301);
    const text = [
      `[REPLY_SUGGEST]${nfd}[/REPLY_SUGGEST]`,
      `[REPLY_SUGGEST]${nfc}[/REPLY_SUGGEST]`,
      '[REPLY_SUGGEST]:skip[/REPLY_SUGGEST]',
      '[REPLY_SUGGEST]一[/REPLY_SUGGEST]',
      '[REPLY_SUGGEST]二[/REPLY_SUGGEST]',
      '[REPLY_SUGGEST]三[/REPLY_SUGGEST]',
      '[REPLY_SUGGEST]四[/REPLY_SUGGEST]',
      '[REPLY_SUGGEST]五[/REPLY_SUGGEST]',
      '[REPLY_SUGGEST]六[/REPLY_SUGGEST]',
    ].join('\n');

    const suggestions = parseReplySuggests(text);
    expect(suggestions).toHaveLength(5);
    expect(suggestions[0]).toBe(nfc);
    expect(suggestions.slice(1)).toEqual(['一', '二', '三', '四']);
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
    expect(getLatestReplySuggest([latest, assistantText('思考\n[REPLY_SUGGEST]新的建议[/REPLY_SUGGEST]')], false)).toBe(
      '新的建议'
    );
  });

  it('ignores user messages, hidden messages and streaming turns', () => {
    const marker = '[REPLY_SUGGEST]是的[/REPLY_SUGGEST]';
    expect(getLatestReplySuggest([assistantText(marker, { position: 'right' })], false)).toBeNull();
    expect(getLatestReplySuggest([assistantText(marker, { hidden: true })], false)).toBeNull();
    expect(getLatestReplySuggest([assistantText(marker)], true)).toBeNull();
  });
});

const replySuggestionEvent = (suggestion: string, overrides: Record<string, unknown> = {}) =>
  ({
    id: `event-${suggestion.length}-${Object.keys(overrides).length}`,
    msg_id: '',
    type: 'reply_suggestion',
    position: 'left',
    conversation_id: 'conversation',
    created_at: 1,
    content: { suggestion },
    ...overrides,
  }) as never;

describe('getLatestEventReplySuggest', () => {
  it('returns the latest event suggestion', () => {
    const list = [assistantText('回答一'), replySuggestionEvent('是的'), replySuggestionEvent('继续')];
    expect(getLatestEventReplySuggest(list, false, 'conversation')).toBe('继续');
  });

  it('is silent when no suggestion arrived or the turn is streaming', () => {
    expect(getLatestEventReplySuggest([assistantText('回答')], false, 'conversation')).toBeNull();
    expect(getLatestEventReplySuggest([replySuggestionEvent('是的')], true, 'conversation')).toBeNull();
  });

  it('drops frames from another conversation', () => {
    const list = [replySuggestionEvent('别的会话的建议', { conversation_id: 'other' })];
    expect(getLatestEventReplySuggest(list, false, 'conversation')).toBeNull();
    // Without an expected id the envelope filtering is skipped (defensive only).
    expect(getLatestEventReplySuggest(list, false)).toBe('别的会话的建议');
  });

  it('hides a suggestion that predates a newer user message', () => {
    const list = [replySuggestionEvent('是的'), assistantText('已发送', { position: 'right' })];
    expect(getLatestEventReplySuggest(list, false, 'conversation')).toBeNull();
  });

  it('rejects empty, oversized, control-character and command-like suggestions', () => {
    expect(getLatestEventReplySuggest([replySuggestionEvent('   ')], false, 'conversation')).toBeNull();
    expect(getLatestEventReplySuggest([replySuggestionEvent('x'.repeat(101))], false, 'conversation')).toBeNull();
    expect(
      getLatestEventReplySuggest([replySuggestionEvent(['line1', 'line2'].join('\n'))], false, 'conversation')
    ).toBeNull();
    expect(getLatestEventReplySuggest([replySuggestionEvent('/clear')], false, 'conversation')).toBeNull();
    expect(getLatestEventReplySuggest([replySuggestionEvent(':command')], false, 'conversation')).toBeNull();
    // The CLI's own 100-char cap is the event limit (not the marker's 40).
    expect(getLatestEventReplySuggest([replySuggestionEvent('x'.repeat(100))], false, 'conversation')).toBe(
      'x'.repeat(100)
    );
  });
});
