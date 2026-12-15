/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-150: incremental catch-up merge must not drop/reorder loaded history.
 *
 * @vitest-environment jsdom
 */

import { describe, expect, it } from 'vitest';
import type { IMessageText, TMessage } from '@/common/chat/chatLib';
import { mergeIncrementalMessages } from '@/renderer/pages/conversation/Messages/hooks';

const text = (id: string, content: string, created_at = 1, conversation_id = 'conv-1'): TMessage =>
  ({
    id,
    msg_id: id,
    conversation_id,
    type: 'text',
    position: 'left',
    created_at,
    content: { content },
  }) as IMessageText as TMessage;

describe('mergeIncrementalMessages', () => {
  it('appends unseen messages without dropping or reordering existing history', () => {
    const current = [text('m1', 'one', 1), text('m2', 'two', 2)];
    const incoming = [text('m3', 'three', 3)];

    const merged = mergeIncrementalMessages('conv-1', incoming, current);

    expect(merged.map((m) => m.id)).toEqual(['m1', 'm2', 'm3']);
  });

  it('deduplicates by id and keeps the richer persisted/live text version', () => {
    const current = [text('m1', 'hello')];
    const incoming = [text('m1', 'hello world'), text('m2', 'second', 2)];

    const merged = mergeIncrementalMessages('conv-1', incoming, current);

    expect(merged.map((m) => m.id)).toEqual(['m1', 'm2']);
    expect((merged[0] as IMessageText).content.content).toBe('hello world');
  });

  it('returns current history intact when incoming is empty', () => {
    const current = [text('m1', 'one')];

    expect(mergeIncrementalMessages('conv-1', [], current)).toBe(current);
  });

  it('keeps messages from other conversations while appending the target conversation', () => {
    const current = [text('other-1', 'other', 1, 'conv-2')];
    const incoming = [text('m1', 'one', 2, 'conv-1')];

    const merged = mergeIncrementalMessages('conv-1', incoming, current);

    expect(merged.map((m) => m.id)).toEqual(['other-1', 'm1']);
  });
});
