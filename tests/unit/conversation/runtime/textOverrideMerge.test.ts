/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-069 frontend (H4): the relay sends a `content` replace override after the
 * turn's terminal frame, keyed by the text segment's msg_id. A multi-segment
 * reply must be rewritten at the bubble's original position instead of
 * appending a duplicate at the tail (and hiding superseded segments in place).
 */

import { describe, expect, it } from 'vitest';
import type { IResponseMessage } from '@/common/adapter/ipcBridge';
import { transformMessage, type IMessageText, type TMessage } from '@/common/chat/chatLib';
import { buildMessageIndex, composeMessageWithIndex } from '@/renderer/pages/conversation/Messages/hooks';

const contentFrame = (msgId: string, body: string, extra?: Partial<IResponseMessage>): IResponseMessage =>
  ({
    type: 'content',
    msg_id: msgId,
    conversation_id: 'conv-1',
    data: { content: body },
    ...extra,
  }) as unknown as IResponseMessage;

const overrideFrame = (msgId: string, body: string, hidden = false): IResponseMessage =>
  contentFrame(msgId, body, { replace: true, ...(hidden ? { hidden: true } : {}) });

const replay = (frames: IResponseMessage[]): TMessage[] => {
  let list: TMessage[] = [];
  for (const frame of frames) {
    const message = transformMessage(frame);
    if (!message) continue;
    list = composeMessageWithIndex(message, list, buildMessageIndex(list));
  }
  return list;
};

const textContent = (message: TMessage | undefined) => (message as IMessageText | undefined)?.content;

describe('text override live merge (BUG-069 / H4)', () => {
  it('rewrites the primary segment in place and hides superseded segments in place', () => {
    const list = replay([
      contentFrame('turn-1', 'first part'),
      contentFrame('turn-2', 'second part'),
      overrideFrame('turn-1', 'first part second part (rewritten)'),
      overrideFrame('turn-2', '', true),
    ]);

    expect(list).toHaveLength(2);
    expect(list.every((message) => message.type === 'text')).toBe(true);
    expect(textContent(list[0])).toEqual({ content: 'first part second part (rewritten)', replace: true });
    expect(list[1].hidden).toBe(true);
    expect(textContent(list[1])).toEqual({ content: '', replace: true });
  });

  it('replaces a segment that is not the last message without moving it', () => {
    const list = replay([
      contentFrame('seg-a', 'alpha'),
      contentFrame('seg-b', 'beta'),
      contentFrame('seg-c', 'gamma'),
      overrideFrame('seg-b', 'BETA rewritten'),
    ]);

    expect(list).toHaveLength(3);
    expect(textContent(list[0])?.content).toBe('alpha');
    expect(textContent(list[1])?.content).toBe('BETA rewritten');
    expect(textContent(list[2])?.content).toBe('gamma');
  });

  it('keeps replacing the last contiguous segment as before', () => {
    const list = replay([contentFrame('seg-a', 'partial'), overrideFrame('seg-a', 'final')]);

    expect(list).toHaveLength(1);
    expect(textContent(list[0])).toEqual({ content: 'final', replace: true });
  });

  it('appends when no existing text shares the override msg_id', () => {
    const list = replay([contentFrame('seg-a', 'alpha'), overrideFrame('seg-missing', 'late answer')]);

    expect(list).toHaveLength(2);
    expect(textContent(list[1])?.content).toBe('late answer');
  });
});
