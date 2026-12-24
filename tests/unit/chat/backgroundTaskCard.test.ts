/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * REQ-044 aionrs background tasks: AionCore's `stream_relay::forward_workflow_progress`
 * projects the `BackgroundTaskBridge` frames onto the existing wire as
 * `type: "tool_call"` (no new renderer). These tests replay the exact frame shapes
 * (snake_case, `progress.kind = "background_task"`) through the frontend's
 * normalizers so a drift in either side fails here.
 */

import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import type { IResponseMessage } from '@/common/adapter/ipcBridge';
import { composeMessage, transformMessage, type IMessageToolCall, type TMessage } from '@/common/chat/chatLib';
import { normalizeToolMessages } from '@/common/chat/normalizeToolCall';
import { formatToolProgress } from '@/common/chat/toolStepText';
import { coveredLegacyMessageIds, normalizeTurnActivity } from '@/common/chat/turnActivity';

const CONVERSATION_ID = 'conv-req044';
const CALL_ID = 'aionrs-tu-1';
const TASK_ID = 'bg7k2m';
const ASSISTANT_MSG_ID = 'turn-msg-1';

const t = ((_key: string, options?: { defaultValue?: string }) =>
  options?.defaultValue ?? _key) as unknown as TFunction;

const argObject = { cmd: 'npm run dev', run_in_background: true };

/** Envelope shape emitted by `forward_workflow_progress` (hidden: false, type tool_call). */
const streamFrame = (msgId: string, data: Record<string, unknown>): IResponseMessage =>
  ({
    conversation_id: CONVERSATION_ID,
    msg_id: msgId,
    turn_id: 'turn-1',
    type: 'tool_call',
    data,
    hidden: false,
  }) as IResponseMessage;

const feed = (frame: IResponseMessage, list: TMessage[]): TMessage[] => composeMessage(transformMessage(frame), list);

const launchCards = (status: string, elapsedMs: number, msgId = ASSISTANT_MSG_ID): IResponseMessage[] => [
  // aionrs ExecCommand start (label/description/progress absent)
  streamFrame(msgId, {
    call_id: CALL_ID,
    name: 'ExecCommand',
    args: argObject,
    status: 'running',
    input: argObject,
  }),
  // launching tool_result: status stays "running", output carries the task id
  streamFrame(msgId, {
    call_id: CALL_ID,
    name: 'ExecCommand',
    status: 'running',
    output: `Command running in background with ID: ${TASK_ID}\nStatus: running`,
  }),
  // BackgroundTaskBridge card frame (progress BackgroundTask, args re-sent, output omitted)
  streamFrame(msgId, {
    call_id: CALL_ID,
    name: 'ExecCommand',
    args: argObject,
    status,
    description: `npm run dev · bg task ${TASK_ID} · 00:0${Math.floor(elapsedMs / 1000)}`,
    progress: {
      kind: 'background_task',
      task_kind: 'bg_task',
      task_id: TASK_ID,
      description: 'npm run dev',
      elapsed_ms: elapsedMs,
    },
  }),
];

describe('REQ-044 aionrs background card wire frames (classic mode)', () => {
  it('merges the launch, result and card frames into one tool_call row preserving output', () => {
    let list: TMessage[] = [];
    for (const frame of launchCards('running', 0)) list = feed(frame, list);

    expect(list).toHaveLength(1);
    const card = list[0] as IMessageToolCall;
    expect(card.type).toBe('tool_call');
    expect(card.content.call_id).toBe(CALL_ID);
    expect(card.content.status).toBe('running');
    expect(card.content.output).toContain('Command running in background with ID: bg7k2m');
    expect(card.content.progress).toEqual({
      kind: 'background_task',
      task_kind: 'bg_task',
      task_id: TASK_ID,
      description: 'npm run dev',
      elapsed_ms: 0,
    });

    const [normalized] = normalizeToolMessages([card]);
    expect(normalized?.status).toBe('running');
    expect(formatToolProgress(normalized?.progress, t)?.description).toBe('npm run dev · bg task bg7k2m · 00:00');
  });

  it.each([
    ['completed', 'completed', '00:05', 5000],
    ['error', 'error', '00:07', 7000],
    ['canceled', 'canceled', '00:09', 9000],
  ] as const)(
    'settles the same row for %s (status %s) with localized headline and clock',
    (wireStatus, normalizedStatus, clock, elapsedMs) => {
      let list: TMessage[] = [];
      for (const frame of launchCards('running', 0)) list = feed(frame, list);
      list = feed(launchCards(wireStatus, elapsedMs)[2], list);

      expect(list).toHaveLength(1);
      const card = list[0] as IMessageToolCall;
      expect(card.content.status).toBe(wireStatus);
      const [normalized] = normalizeToolMessages([card]);
      expect(normalized?.status).toBe(normalizedStatus);
      expect(formatToolProgress(normalized?.progress, t)?.description).toBe(`npm run dev · bg task bg7k2m · ${clock}`);
    }
  );

  it('appends the terminal note carried by progress.note on a settle frame (BUG-210)', () => {
    let list: TMessage[] = [];
    for (const frame of launchCards('running', 0)) list = feed(frame, list);
    list = feed(
      streamFrame(ASSISTANT_MSG_ID, {
        call_id: CALL_ID,
        name: 'ExecCommand',
        args: argObject,
        status: 'completed',
        description: `npm run dev · bg task ${TASK_ID} · 00:05 · exit 0`,
        progress: {
          kind: 'background_task',
          task_kind: 'bg_task',
          task_id: TASK_ID,
          description: 'npm run dev',
          elapsed_ms: 5000,
          note: 'exit 0',
        },
      }),
      list
    );

    expect(list).toHaveLength(1);
    const card = list[0] as IMessageToolCall;
    expect(card.content.progress).toEqual({
      kind: 'background_task',
      task_kind: 'bg_task',
      task_id: TASK_ID,
      description: 'npm run dev',
      elapsed_ms: 5000,
      note: 'exit 0',
    });
    const [normalized] = normalizeToolMessages([card]);
    expect(formatToolProgress(normalized?.progress, t)?.description).toBe(
      'npm run dev · bg task bg7k2m · 00:05 · exit 0'
    );
  });

  it('replays a persisted tool_call row carrying a terminal progress note (BUG-210)', () => {
    const persisted = {
      id: CALL_ID,
      msg_id: CALL_ID,
      conversation_id: CONVERSATION_ID,
      type: 'tool_call',
      position: 'left',
      status: 'finish',
      created_at: 1,
      content: {
        call_id: CALL_ID,
        name: 'ExecCommand',
        args: argObject,
        status: 'error',
        output: `Command running in background with ID: ${TASK_ID}\nStatus: running`,
        description: `npm run dev · bg task ${TASK_ID} · 00:07 · exit code 2`,
        progress: {
          kind: 'background_task',
          task_kind: 'bg_task',
          task_id: TASK_ID,
          description: 'npm run dev',
          elapsed_ms: 7000,
          note: 'exit code 2',
        },
      },
    } as unknown as IMessageToolCall;

    const [normalized] = normalizeToolMessages([persisted]);
    expect(normalized?.progress?.note).toBe('exit code 2');
    expect(formatToolProgress(normalized?.progress, t)?.description).toBe(
      'npm run dev · bg task bg7k2m · 00:07 · exit code 2'
    );
  });

  it('settles a card opened in an earlier turn in place (different msg_id, same call_id)', () => {
    let list: TMessage[] = [];
    for (const frame of launchCards('running', 0, 'turn-msg-1')) list = feed(frame, list);
    // Turn 2: BashOutput's settle frame carries turn 2's assistant msg_id.
    list = feed(launchCards('completed', 5000, 'turn-msg-2')[2], list);

    const cards = list.filter((message) => message.type === 'tool_call');
    expect(cards).toHaveLength(1);
    expect((cards[0] as IMessageToolCall).content.status).toBe('completed');
    expect((cards[0] as IMessageToolCall).content.name).toBe('ExecCommand');
  });

  it('replays a persisted tool_call row with the same progress/description fields', () => {
    const persisted = {
      id: CALL_ID,
      msg_id: CALL_ID,
      conversation_id: CONVERSATION_ID,
      type: 'tool_call',
      position: 'left',
      status: 'finish',
      created_at: 1,
      content: {
        call_id: CALL_ID,
        name: 'ExecCommand',
        args: argObject,
        status: 'completed',
        output: `Command running in background with ID: ${TASK_ID}\nStatus: running`,
        description: `npm run dev · bg task ${TASK_ID} · 00:05`,
        progress: {
          kind: 'background_task',
          task_kind: 'bg_task',
          task_id: TASK_ID,
          description: 'npm run dev',
          elapsed_ms: 5000,
        },
      },
    } as unknown as IMessageToolCall;

    const [normalized] = normalizeToolMessages([persisted]);
    expect(normalized?.status).toBe('completed');
    expect(formatToolProgress(normalized?.progress, t)?.description).toBe('npm run dev · bg task bg7k2m · 00:05');
  });
});

describe('REQ-044 aionrs background card activity snapshot', () => {
  const runningBlock = {
    id: CALL_ID,
    seq: 1,
    kind: 'tool_call',
    status: 'running',
    raw_name: 'ExecCommand',
    description: 'npm run dev · bg task bg7k2m · 00:05',
    detail_ref: { call_id: CALL_ID, source: 'tool_call' },
    progress: {
      kind: 'background_task',
      task_kind: 'bg_task',
      task_id: TASK_ID,
      description: 'npm run dev',
      elapsed_ms: 5000,
    },
  };

  it('normalizes the background_task progress the tracker puts on the launching block', () => {
    const activity = normalizeTurnActivity({
      conversation_id: CONVERSATION_ID,
      turn_id: 'turn-1',
      started_at_ms: 1000,
      status: 'running',
      revision: 3,
      header: { title_kind: 'ToolStep', step_count: 1 },
      blocks: [runningBlock],
    });

    expect(activity?.blocks).toHaveLength(1);
    const block = activity?.blocks[0];
    expect(block?.kind).toBe('tool_call');
    expect(block?.progress?.kind).toBe('background_task');
    expect(block?.progress?.task_kind).toBe('bg_task');
    expect(block?.progress?.task_id).toBe(TASK_ID);
    expect(block?.progress?.description).toBe('npm run dev');
    expect(block?.progress?.elapsed_ms).toBe(5000);
  });

  it('covers both live and persisted legacy tool_call rows of the background card', () => {
    const activity = normalizeTurnActivity({
      conversation_id: CONVERSATION_ID,
      turn_id: 'turn-1',
      started_at_ms: 1000,
      status: 'running',
      revision: 3,
      header: { title_kind: 'ToolStep', step_count: 1 },
      blocks: [runningBlock],
    });
    if (!activity) throw new Error('activity did not normalize');

    const liveRow = transformMessage(
      streamFrame(ASSISTANT_MSG_ID, {
        call_id: CALL_ID,
        name: 'ExecCommand',
        status: 'running',
        progress: runningBlock.progress,
      })
    );
    const persistedRow = {
      id: CALL_ID,
      msg_id: CALL_ID,
      type: 'tool_call',
      content: { call_id: CALL_ID, name: 'ExecCommand', status: 'completed', progress: runningBlock.progress },
    };
    const covered = coveredLegacyMessageIds(activity, [liveRow, persistedRow]);
    expect(covered.has((liveRow as TMessage).id)).toBe(true);
    expect(covered.has(CALL_ID)).toBe(true);
  });

  it('keeps a cross-turn settlement block (tool_group workflow carrying background_task progress)', () => {
    // A card opened in an earlier turn settles in this turn: the tracker has no
    // launch block yet, so upsert_workflow_group emits a rosterless workflow group.
    const activity = normalizeTurnActivity({
      conversation_id: CONVERSATION_ID,
      turn_id: 'turn-2',
      started_at_ms: 2000,
      status: 'done',
      revision: 4,
      header: { title_kind: 'CompletedSteps', step_count: 1 },
      blocks: [
        {
          id: CALL_ID,
          seq: 1,
          kind: 'tool_group',
          status: 'done',
          raw_name: 'ExecCommand',
          description: 'npm run dev · bg task bg7k2m · 00:05',
          detail_ref: { call_id: CALL_ID, source: 'workflow' },
          group_kind: 'workflow',
          progress: {
            kind: 'background_task',
            task_kind: 'bg_task',
            task_id: TASK_ID,
            description: 'npm run dev',
            elapsed_ms: 5000,
          },
        },
      ],
    });

    const block = activity?.blocks[0];
    expect(block?.kind).toBe('tool_group');
    expect(block?.group_kind).toBe('workflow');
    expect(block?.status).toBe('done');
    expect(block?.progress?.kind).toBe('background_task');
    expect(block?.progress?.task_id).toBe(TASK_ID);
  });
});
