/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { hasChannelSend, stripChannelSend } from '@/renderer/utils/chat/channelSendParser';

const block = (name: string) =>
  `[AIONUI_CHANNEL_SEND]{"type":"file","path":"${name}","fileName":"${name}"}[/AIONUI_CHANNEL_SEND]`;

describe('stripChannelSend (BUG-152)', () => {
  it('returns text without markers untouched', () => {
    expect(stripChannelSend('ordinary text\nwith [brackets]')).toBe('ordinary text\nwith [brackets]');
    expect(stripChannelSend('')).toBe('');
  });

  it('strips a complete block and keeps surrounding text', () => {
    const text = `前文\n${block('a.docx')}\n后文`;
    expect(stripChannelSend(text)).toBe('前文\n\n后文');
    expect(hasChannelSend(text)).toBe(true);
  });

  it('strips an unclosed block through end of text', () => {
    expect(stripChannelSend(`answer\n[AIONUI_CHANNEL_SEND]{"type":"file","path":"a.docx"}`)).toBe('answer\n');
    expect(hasChannelSend('tail [AIONUI_CHANNEL_SEND]{"unterminated":true')).toBe(true);
  });

  it('strips multiple blocks in order', () => {
    const text = `a${block('one.pdf')}b${block('two.png')}c`;
    expect(stripChannelSend(text)).toBe('abc');
  });

  it('collapses a nested/malformed second opening marker with the first block', () => {
    const text = 'a[AIONUI_CHANNEL_SEND]bad[AIONUI_CHANNEL_SEND]{"type":"file"}[/AIONUI_CHANNEL_SEND]z';
    expect(stripChannelSend(text)).toBe('az');
  });

  it('removes a stray closing marker', () => {
    expect(stripChannelSend('a[/AIONUI_CHANNEL_SEND]b')).toBe('ab');
    expect(hasChannelSend('a[/AIONUI_CHANNEL_SEND]b')).toBe(true);
  });

  it('is case-sensitive like the backend protocol', () => {
    expect(stripChannelSend('a[aionui_channel_send]b[/aionui_channel_send]c')).toBe(
      'a[aionui_channel_send]b[/aionui_channel_send]c'
    );
  });
});
