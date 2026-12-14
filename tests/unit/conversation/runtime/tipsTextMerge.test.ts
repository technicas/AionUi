/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-123: AionCore's relay forwards a turn's first text segment and its
 * non-superseding tips (e.g. aionrs `Cache full miss`, live error) under the
 * same turn msg_id. Live merging must keep both messages instead of letting
 * the generic msg_id branch replace the text bubble with the tip.
 */

import { describe, expect, it } from 'vitest';
import type { IResponseMessage } from '@/common/adapter/ipcBridge';
import { transformMessage, type IMessageText, type IMessageTips, type TMessage } from '@/common/chat/chatLib';
import { buildMessageIndex, composeMessageWithIndex } from '@/renderer/pages/conversation/Messages/hooks';

const TURN_MSG_ID = 'turn-1';

const contentFrame = (msgId: string, body: string, extra?: Partial<IResponseMessage>): IResponseMessage =>
  ({
    type: 'content',
    msg_id: msgId,
    conversation_id: 'conv-1',
    data: { content: body },
    ...extra,
  }) as unknown as IResponseMessage;

const tipFrame = (msgId: string, body: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') =>
  ({
    type: 'tips',
    msg_id: msgId,
    conversation_id: 'conv-1',
    data: { content: body, type },
  }) as unknown as IResponseMessage;

const errorFrame = (msgId: string, message: string): IResponseMessage =>
  ({
    type: 'error',
    msg_id: msgId,
    conversation_id: 'conv-1',
    data: { message },
  }) as unknown as IResponseMessage;

const replay = (frames: IResponseMessage[]): TMessage[] => {
  let list: TMessage[] = [];
  for (const frame of frames) {
    const message = transformMessage(frame);
    if (!message) continue;
    list = composeMessageWithIndex(message, list, buildMessageIndex(list));
  }
  return list;
};

const texts = (list: TMessage[]) =>
  list.filter((message): message is IMessageText => message.type === 'text').map((message) => message.content.content);
const tips = (list: TMessage[]) =>
  list.filter((message): message is IMessageTips => message.type === 'tips').map((message) => message.content);

describe('tips/text shared msg_id live merge (BUG-123)', () => {
  it('keeps the streamed text bubble when a non-superseding Cache tip arrives', () => {
    const list = replay([contentFrame(TURN_MSG_ID, 'hello '), tipFrame(TURN_MSG_ID, 'Cache full miss: TtlExpiry')]);

    expect(list).toHaveLength(2);
    expect(list[0].type).toBe('text');
    expect(texts(list)).toEqual(['hello ']);
    expect(tips(list)).toHaveLength(1);
    expect(tips(list)[0].content).toBe('Cache full miss: TtlExpiry');
  });

  it('keeps earlier and later text when a tip lands between streaming deltas', () => {
    const list = replay([
      contentFrame(TURN_MSG_ID, 'hello '),
      tipFrame(TURN_MSG_ID, 'Cache full miss: TtlExpiry'),
      contentFrame(TURN_MSG_ID, 'world'),
    ]);

    expect(texts(list).join('')).toBe('hello world');
    expect(tips(list).map((tip) => tip.content)).toEqual(['Cache full miss: TtlExpiry']);
  });

  it('does not let a later error tip overwrite the text bubble', () => {
    const list = replay([
      tipFrame(TURN_MSG_ID, 'Cache full miss: TtlExpiry'),
      contentFrame(TURN_MSG_ID, 'answer'),
      errorFrame(TURN_MSG_ID, 'Provider failed'),
    ]);

    expect(texts(list)).toEqual(['answer']);
    expect(tips(list).some((tip) => tip.type === 'error' && tip.content === 'Provider failed')).toBe(true);
  });

  it('keeps text and a live error frame coexisting as an error tip', () => {
    const list = replay([contentFrame(TURN_MSG_ID, 'partial'), errorFrame(TURN_MSG_ID, 'Provider failed')]);

    expect(list).toHaveLength(2);
    expect(texts(list)).toEqual(['partial']);
    expect(tips(list)[0].type).toBe('error');
    expect(tips(list)[0].content).toBe('Provider failed');
  });

  it('still dedupes two non-superseding tips with the same msg_id, keeping the latest', () => {
    const list = replay([tipFrame(TURN_MSG_ID, 'first tip'), tipFrame(TURN_MSG_ID, 'second tip')]);

    expect(list).toHaveLength(1);
    expect(tips(list)).toHaveLength(1);
    expect(tips(list)[0].content).toBe('second tip');
  });
});
