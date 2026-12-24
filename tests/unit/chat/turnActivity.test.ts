/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import {
  collectTruncatedActivityTails,
  countRenderableBlocks,
  coveredLegacyMessageIds,
  elapsedMs,
  formatCountsSuffix,
  formatElapsedDuration,
  headerView,
  isNewerRevision,
  isPlanCoveredByActivity,
  isRenderableTurnActivityBlock,
  isTerminalStatus,
  normalizeTurnActivity,
  upsertTurnActivity,
  type TurnActivity,
} from '@/common/chat/turnActivity';

const t = ((key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key) as TFunction;

const makeActivity = (overrides: Partial<TurnActivity> = {}): TurnActivity => ({
  conversation_id: 'conv-1',
  turn_id: 'turn-1',
  started_at_ms: 1000,
  status: 'running',
  revision: 1,
  header: { title_kind: 'Working', title_source: 'Fallback', step_count: 0 },
  blocks: [],
  ...overrides,
});

describe('normalizeTurnActivity', () => {
  it('accepts unknown block kinds and fields without throwing', () => {
    const activity = normalizeTurnActivity({
      conversation_id: 'conv-1',
      turn_id: 'turn-1',
      started_at_ms: 100,
      status: 'weird-status',
      revision: 3,
      header: { title_kind: 'FutureKind', title_text: '模型标题', future_field: true },
      blocks: [
        { id: 'b1', seq: 1, kind: 'future_block', status: 'new', future_payload: { a: 1 } },
        { id: 'b2', seq: 2, kind: 'tool_call', label: { kind: 'run', detail: 'ls' } },
        'garbage',
      ],
    });
    expect(activity).not.toBeNull();
    expect(activity?.status).toBe('running');
    expect(activity?.blocks).toHaveLength(2);
    expect(activity?.blocks[0].kind).toBe('future_block');
    expect(activity?.blocks[1].label?.detail).toBe('ls');
    expect(activity?.header.title_kind).toBe('FutureKind');
  });

  it('keeps subagent_count on normalized tool labels', () => {
    const activity = normalizeTurnActivity({
      conversation_id: 'conv-1',
      turn_id: 'turn-1',
      started_at_ms: 100,
      status: 'running',
      revision: 1,
      header: { title_kind: 'ToolStep', title_label: { kind: 'subagent', subagent_count: 4, detail: 'Batch' } },
      blocks: [
        { id: 'b1', seq: 1, kind: 'tool_call', label: { kind: 'subagent', detail: 'File Counter' } },
        { id: 'b2', seq: 2, kind: 'tool_call', label: { kind: 'subagent', subagent_count: 2 } },
      ],
    });
    expect(activity?.header.title_label?.subagent_count).toBe(4);
    expect(activity?.header.title_label?.detail).toBe('Batch');
    expect(activity?.blocks[0].label?.subagent_count).toBeUndefined();
    expect(activity?.blocks[0].label?.detail).toBe('File Counter');
    expect(activity?.blocks[1].label?.subagent_count).toBe(2);
  });

  it('returns null when required identity fields are missing', () => {
    expect(normalizeTurnActivity({ turn_id: 'turn-1' })).toBeNull();
    expect(normalizeTurnActivity('nope')).toBeNull();
  });
});

describe('revision merge', () => {
  it('accepts only strictly newer revisions', () => {
    const local = makeActivity({ revision: 5 });
    expect(isNewerRevision(undefined, local)).toBe(true);
    expect(isNewerRevision(local, makeActivity({ revision: 6 }))).toBe(true);
    expect(isNewerRevision(local, makeActivity({ revision: 5 }))).toBe(false);
    expect(isNewerRevision(local, makeActivity({ revision: 4 }))).toBe(false);
  });

  it('upsert drops stale frames and keeps state identity stable', () => {
    const first = makeActivity({ revision: 2 });
    const state = upsertTurnActivity({}, first);
    expect(state['turn-1']).toBe(first);

    const unchanged = upsertTurnActivity(state, makeActivity({ revision: 2 }));
    expect(unchanged).toBe(state);

    const older = upsertTurnActivity(state, makeActivity({ revision: 1 }));
    expect(older).toBe(state);

    const newer = upsertTurnActivity(state, makeActivity({ revision: 3 }));
    expect(newer).not.toBe(state);
    expect(newer['turn-1'].revision).toBe(3);
  });
});

describe('collectTruncatedActivityTails', () => {
  it('returns uncovered same-turn legacy rows for a truncated activity', () => {
    const activity = makeActivity({
      turn_id: 'turn-trunc',
      truncated: true,
      blocks: [
        { id: 'think:1', seq: 1, kind: 'thinking', detail_ref: { message_id: 'msg-think' } },
        { id: 'call-1', seq: 2, kind: 'tool_call', detail_ref: { call_id: 'call-1' } },
      ],
    });
    const messages = [
      { id: 'msg-think', type: 'thinking', msg_id: 'turn-trunc', content: {} },
      { id: 'msg-tool', type: 'tool_call', msg_id: 'turn-trunc', content: { call_id: 'call-1' } },
      { id: 'msg-tail-think', type: 'thinking', msg_id: 'turn-trunc', content: {} },
      { id: 'msg-tail-tool', type: 'tool_call', backend_turn_id: 'turn-trunc', content: { call_id: 'call-tail' } },
      { id: 'msg-answer', type: 'text', msg_id: 'turn-trunc', content: { content: 'final' } },
      { id: 'msg-other', type: 'thinking', msg_id: 'turn-other', content: {} },
    ];
    const tails = collectTruncatedActivityTails([activity], messages);
    expect(tails).toHaveLength(1);
    expect(tails[0].activity.turn_id).toBe('turn-trunc');
    expect([...tails[0].messageIds]).toEqual(['msg-tail-think', 'msg-tail-tool']);
  });

  it('returns no tails for non-truncated activities and excludes rows covered by any activity', () => {
    const complete = makeActivity({ turn_id: 'turn-1', truncated: false, blocks: [] });
    const messages = [{ id: 'msg-tail', type: 'thinking', msg_id: 'turn-1', content: {} }];
    expect(collectTruncatedActivityTails([complete], messages)).toEqual([]);

    const truncated = makeActivity({ turn_id: 'turn-1', truncated: true, blocks: [] });
    const other = makeActivity({
      turn_id: 'turn-2',
      blocks: [{ id: 'think:x', seq: 1, kind: 'thinking', detail_ref: { message_id: 'msg-covered' } }],
    });
    const overlap = [{ id: 'msg-covered', type: 'thinking', msg_id: 'turn-1', content: {} }];
    expect(collectTruncatedActivityTails([truncated, other], overlap)).toEqual([]);
  });
});

describe('coveredLegacyMessageIds', () => {
  it('maps detail refs and call ids onto legacy rows only', () => {
    const activity = makeActivity({
      blocks: [
        { id: 'think:s1', seq: 1, kind: 'thinking', detail_ref: { message_id: 'msg-think' } },
        { id: 'call-1', seq: 2, kind: 'tool_call', detail_ref: { call_id: 'call-1' } },
        { id: 'plan:msg-plan', seq: 3, kind: 'task_plan', detail_ref: { message_id: 'plan:msg-plan' } },
        { id: 'call-group', seq: 4, kind: 'tool_group' },
        {
          id: 'perm:1',
          seq: 5,
          kind: 'permission',
          detail_ref: { message_id: 'msg-perm' },
        },
      ],
    });
    const messages = [
      { id: 'msg-think', type: 'thinking', content: { content: 'x' } },
      { id: 'msg-tool', type: 'tool_call', content: { call_id: 'call-1', name: 'Bash' } },
      { id: 'msg-acp', type: 'acp_tool_call', content: { update: { tool_call_id: 'call-group' } } },
      { id: 'plan:msg-plan', type: 'plan', content: { entries: [] } },
      { id: 'msg-perm', type: 'permission', content: { call_id: 'perm' } },
      { id: 'msg-answer', type: 'text', content: { content: 'final answer' } },
    ];
    const covered = coveredLegacyMessageIds(activity, messages);
    expect(covered.has('msg-think')).toBe(true);
    expect(covered.has('msg-tool')).toBe(true);
    expect(covered.has('msg-acp')).toBe(true);
    expect(covered.has('plan:msg-plan')).toBe(true);
    // Permission cards and final text are never covered.
    expect(covered.has('msg-perm')).toBe(false);
    expect(covered.has('msg-answer')).toBe(false);
  });

  it('covers tool_group messages via child call ids', () => {
    const activity = makeActivity({
      blocks: [{ id: 'parallel:1', seq: 1, kind: 'tool_group', detail_ref: { call_id: 'call-a' } }],
    });
    const messages = [{ id: 'group-1', type: 'tool_group', content: [{ call_id: 'call-a' }, { call_id: 'call-b' }] }];
    expect(coveredLegacyMessageIds(activity, messages).has('group-1')).toBe(true);
  });
});

describe('headerView', () => {
  it('keeps model title_text verbatim (never translated)', () => {
    const view = headerView(
      { title_kind: 'ThinkingText', title_text: '分析登录流程', title_source: 'ThinkingFirstLine', step_count: 0 },
      t
    );
    expect(view.text).toBe('分析登录流程');
    expect(view.verbatim).toBe(true);
    expect(view.titleKind).toBe('ThinkingText');
  });

  it('formats structured tool labels through formatToolLabel', () => {
    const view = headerView(
      {
        title_kind: 'ToolStep',
        title_label: { kind: 'run', detail: 'bun test' },
        title_source: 'ToolLabel',
        step_count: 1,
      },
      t
    );
    expect(view.text).toBe('Run bun test');
    expect(view.verbatim).toBe(false);
  });

  it('falls back to raw tool name without translating it', () => {
    const view = headerView(
      { title_kind: 'ToolStep', raw_tool_name: 'mcp__custom__tool', title_source: 'ToolName', step_count: 1 },
      t
    );
    expect(view.text).toBe('mcp__custom__tool');
    expect(view.verbatim).toBe(true);
  });

  it('uses locale fixed words for running, waiting approval, and terminal kinds', () => {
    expect(headerView({ title_kind: 'Working', step_count: 0 }, t).text).toBe('Working');
    const waiting = headerView({ title_kind: 'WaitingApproval', step_count: 1 }, t);
    expect(waiting.text).toBe('Waiting for approval');
    expect(waiting.waitingApproval).toBe(true);
    const failed = headerView({ title_kind: 'Failed', title_text: 'ignored', step_count: 2 }, t);
    expect(failed.text).toBe('Failed');
    expect(failed.verbatim).toBe(false);
    expect(headerView({ title_kind: 'CompletedSteps', step_count: 3 }, t).text).toBe('3 steps');
  });
});

describe('elapsedMs / formatElapsedDuration', () => {
  it('uses absolute start while running and ended_at_ms when terminal', () => {
    const running = makeActivity({ started_at_ms: 1000, status: 'running' });
    expect(elapsedMs(running, 4500)).toBe(3500);
    expect(elapsedMs(makeActivity({ started_at_ms: 5000, status: 'running' }), 1000)).toBe(0);

    const done = makeActivity({ started_at_ms: 1000, ended_at_ms: 9000, status: 'done', revision: 2 });
    expect(elapsedMs(done, 999999)).toBe(8000);

    const failed = makeActivity({
      started_at_ms: 1000,
      status: 'failed',
      header: { title_kind: 'Failed', step_count: 0, elapsed_ms: 2500 },
    });
    expect(elapsedMs(failed, 999999)).toBe(2500);
  });

  it('formats seconds and minutes with locale unit keys', () => {
    expect(formatElapsedDuration(4200, t)).toBe('4s');
    expect(formatElapsedDuration(65000, t)).toBe('1m 5s');
    expect(formatElapsedDuration(-5, t)).toBe('0s');
  });
});

describe('B1 covered legacy rows: live thinking and workflow tool_group', () => {
  it('covers a live thinking row by msg_id when its id is a random uuid', () => {
    const activity = makeActivity({
      blocks: [
        {
          id: 'think:segment-1',
          seq: 1,
          kind: 'thinking',
          detail_ref: { message_id: 'segment-1' },
        },
      ],
    });
    const messages = [
      // Live transformMessageInner shape: random id, msg_id = segment id.
      { id: 'uuid-live-7f3a', msg_id: 'segment-1', type: 'thinking', content: { content: '思考' } },
      // Persisted replay shape: id = segment id.
      { id: 'segment-1', msg_id: 'segment-1', type: 'thinking', content: { content: '思考' } },
      { id: 'uuid-other', msg_id: 'segment-2', type: 'thinking', content: { content: '别的' } },
      { id: 'msg-answer', msg_id: 'segment-2', type: 'text', content: { content: '最终回答' } },
    ];
    const covered = coveredLegacyMessageIds(activity, messages);
    expect(covered.has('uuid-live-7f3a')).toBe(true);
    expect(covered.has('segment-1')).toBe(true);
    expect(covered.has('uuid-other')).toBe(false);
    expect(covered.has('msg-answer')).toBe(false);
  });

  it('covers workflow tool_group rows whose ids/call_ids use {container}:{ref}', () => {
    const activity = makeActivity({
      blocks: [
        {
          id: 'toolu_wf',
          seq: 1,
          kind: 'tool_group',
          group_kind: 'workflow',
          status: 'running',
          detail_ref: { call_id: 'toolu_wf', source: 'workflow' },
          children: [
            {
              id: 'subagent:toolu_wf:0',
              seq: 2,
              kind: 'subagent',
              parent_id: 'toolu_wf',
              status: 'running',
              detail_ref: { call_id: 'toolu_wf', source: 'workflow' },
            },
          ],
        },
      ],
    });
    const messages = [
      { id: 'toolu_wf', msg_id: 'turn-1', type: 'tool_call', content: { call_id: 'toolu_wf', name: 'Workflow' } },
      {
        id: 'toolu_wf:agent-a',
        msg_id: 'toolu_wf:agent-a',
        type: 'tool_group',
        content: [
          { call_id: 'toolu_wf:agent-a', name: 'agent-a' },
          { call_id: 'toolu_wf:agent-b', name: 'agent-b' },
        ],
      },
      // Live workflow tool_group shape: uuid id, msg_id = {container}:{ref}.
      {
        id: 'uuid-wf-live',
        msg_id: 'toolu_wf:agent-c',
        type: 'tool_group',
        content: [{ call_id: 'toolu_wf:agent-c', name: 'agent-c' }],
      },
      // Unrelated group whose call id merely shares a non-delimited prefix.
      { id: 'toolu_wf2:agent-a', type: 'tool_group', content: [{ call_id: 'toolu_wf2:agent-a' }] },
      { id: 'msg-perm', type: 'permission', content: { call_id: 'perm-1' } },
      { id: 'msg-answer', type: 'text', content: { content: '最终回答' } },
    ];
    const covered = coveredLegacyMessageIds(activity, messages);
    expect(covered.has('toolu_wf')).toBe(true);
    expect(covered.has('toolu_wf:agent-a')).toBe(true);
    expect(covered.has('uuid-wf-live')).toBe(true);
    expect(covered.has('toolu_wf2:agent-a')).toBe(false);
    expect(covered.has('msg-perm')).toBe(false);
    expect(covered.has('msg-answer')).toBe(false);
  });

  it('derives the workflow prefix root from subagent parent ids alone', () => {
    const activity = makeActivity({
      blocks: [
        {
          id: 'subagent:toolu_only:0',
          seq: 1,
          kind: 'subagent',
          parent_id: 'toolu_only',
          detail_ref: { call_id: 'toolu_only' },
        },
      ],
    });
    const messages = [{ id: 'toolu_only:ref', type: 'tool_group', content: [{ call_id: 'toolu_only:ref' }] }];
    expect(coveredLegacyMessageIds(activity, messages).has('toolu_only:ref')).toBe(true);
  });
});

describe('M4 completed header counts and WorkedFor duration', () => {
  it('appends non-zero failure counts to CompletedSteps and skips zero counts', () => {
    const view = headerView(
      {
        title_kind: 'CompletedSteps',
        title_source: 'Completed',
        step_count: 3,
        counts: { failed: 1, denied: 2, blocked: 0, stopped: 0, done: 4 },
      },
      t
    );
    expect(view.text).toBe('3 steps · 1 failed · 2 denied');
    expect(formatCountsSuffix({ failed: 0, denied: 0, blocked: 0, stopped: 0 }, t)).toBe('');
    expect(formatCountsSuffix({ blocked: 1, stopped: 2 }, t)).toBe('1 blocked · 2 stopped');
  });

  it('interpolates the stopped duration into WorkedFor (including sub-5s completions)', () => {
    const fromOptions = headerView({ title_kind: 'WorkedFor', step_count: 0 }, t, { elapsedMs: 2500 });
    expect(fromOptions.text).toBe('Worked for 2s');
    expect(fromOptions.verbatim).toBe(false);

    const fromHeader = headerView(
      { title_kind: 'WorkedFor', title_source: 'Completed', step_count: 0, elapsed_ms: 65000 },
      t
    );
    expect(fromHeader.text).toBe('Worked for 1m 5s');

    expect(headerView({ title_kind: 'WorkedFor', step_count: 0 }, t).text).toBe('Worked for');
  });
});

describe('M7 structured progress preservation', () => {
  it('preserves REQ-035 workflow progress fields through normalization', () => {
    const activity = normalizeTurnActivity({
      conversation_id: 'conv-1',
      turn_id: 'turn-1',
      blocks: [
        {
          id: 'toolu_wf',
          seq: 1,
          kind: 'tool_group',
          progress: {
            kind: 'workflow',
            phase: { index: 1, title: 'Phase A', done: 1, known: 2 },
            agent_label: 'Agent Alpha',
            agents_count: 2,
            tokens: 1234,
            elapsed_ms: 5600,
            description: 'workflow desc',
            phases: [{ index: 1, title: 'Phase A', done: 1, known: 2 }],
            agents: [
              {
                label: 'agent-a',
                model: 'model-x',
                done: true,
                tokens: 500,
                tool_calls: 3,
                duration_ms: 1200,
                phase_index: 1,
                phase_title: 'Phase A',
                last_tool: { name: 'Bash', summary: 'ls' },
              },
            ],
          },
        },
        {
          id: 'bg:1',
          seq: 2,
          kind: 'background_task',
          progress: {
            kind: 'background_task',
            task_kind: 'bash',
            task_id: 't1',
            description: 'sleep',
            elapsed_ms: 900,
          },
        },
      ],
    });
    const progress = activity?.blocks[0].progress;
    expect(progress?.kind).toBe('workflow');
    expect(progress?.phase).toEqual({ index: 1, title: 'Phase A', done: 1, known: 2 });
    expect(progress?.agent_label).toBe('Agent Alpha');
    expect(progress?.agents_count).toBe(2);
    expect(progress?.tokens).toBe(1234);
    expect(progress?.elapsed_ms).toBe(5600);
    expect(progress?.description).toBe('workflow desc');
    expect(progress?.phases).toEqual([{ index: 1, title: 'Phase A', done: 1, known: 2 }]);
    expect(progress?.agents?.[0]).toMatchObject({
      label: 'agent-a',
      model: 'model-x',
      done: true,
      tokens: 500,
      tool_calls: 3,
      duration_ms: 1200,
      phase_index: 1,
      phase_title: 'Phase A',
      last_tool: { name: 'Bash', summary: 'ls' },
    });
    const bg = activity?.blocks[1].progress;
    expect(bg?.task_kind).toBe('bash');
    expect(bg?.task_id).toBe('t1');
    expect(bg?.description).toBe('sleep');
    expect(bg?.elapsed_ms).toBe(900);
  });
});

describe('M5 plan coverage by activity', () => {
  const planActivity = makeActivity({
    turn_id: 'turn-1',
    blocks: [{ id: 'plan:turn-1', seq: 1, kind: 'task_plan', detail_ref: { message_id: 'plan:turn-1' } }],
  });

  it('matches by plan id or detail_ref message id', () => {
    expect(isPlanCoveredByActivity([planActivity], { id: 'plan:turn-1', content: {} })).toBe(true);
    expect(
      isPlanCoveredByActivity(
        [makeActivity({ blocks: [{ id: 'plan:x', seq: 1, kind: 'task_plan', detail_ref: { message_id: 'plan:p' } }] })],
        { id: 'plan:p', content: {} }
      )
    ).toBe(true);
  });

  it('does not match unrelated plans or conversations without task_plan blocks', () => {
    expect(isPlanCoveredByActivity([planActivity], { id: 'plan:other', content: { turn_id: 'turn-9' } })).toBe(false);
    expect(isPlanCoveredByActivity([makeActivity()], { id: 'plan:turn-1', content: {} })).toBe(false);
    expect(isPlanCoveredByActivity([], { id: 'plan:turn-1', content: {} })).toBe(false);
  });
});

describe('R1 blocked is non-terminal and never shows a frozen 0s clock', () => {
  it('treats only done/failed/denied/stopped as terminal', () => {
    expect(isTerminalStatus('running')).toBe(false);
    expect(isTerminalStatus('blocked')).toBe(false);
    expect(isTerminalStatus('done')).toBe(true);
    expect(isTerminalStatus('failed')).toBe(true);
    expect(isTerminalStatus('denied')).toBe(true);
    expect(isTerminalStatus('stopped')).toBe(true);
  });

  it('keeps timing a blocked activity from started_at_ms and ignores a stale header.elapsed_ms', () => {
    const blocked = makeActivity({
      started_at_ms: 1000,
      status: 'blocked',
      ended_at_ms: undefined,
      header: { title_kind: 'WaitingApproval', step_count: 1, elapsed_ms: 0 },
    });
    expect(elapsedMs(blocked, 1000)).toBe(0);
    expect(elapsedMs(blocked, 4000)).toBe(3000);
    expect(elapsedMs(blocked, 6000)).toBe(5000);
    expect(elapsedMs(makeActivity({ started_at_ms: 5000, status: 'blocked' }), 1000)).toBe(0);
  });

  it('forces WaitingApproval in headerView while status is blocked', () => {
    const staleCompleted = headerView(
      {
        title_kind: 'CompletedSteps',
        title_source: 'Completed',
        step_count: 3,
        counts: { failed: 1 },
        title_text: 'stale',
      },
      t,
      { status: 'blocked' }
    );
    expect(staleCompleted.titleKind).toBe('WaitingApproval');
    expect(staleCompleted.text).toBe('Waiting for approval');
    expect(staleCompleted.waitingApproval).toBe(true);
    expect(staleCompleted.verbatim).toBe(false);

    const staleWorkedFor = headerView({ title_kind: 'WorkedFor', title_source: 'Completed', step_count: 0 }, t, {
      status: 'blocked',
      elapsedMs: 9000,
    });
    expect(staleWorkedFor.text).toBe('Waiting for approval');
    // Non-blocked statuses keep the completed title kinds.
    expect(headerView({ title_kind: 'CompletedSteps', step_count: 2 }, t, { status: 'done' }).text).toBe('2 steps');
  });
});

describe('BUG-185 renderable block helpers', () => {
  it('isRenderableTurnActivityBlock excludes task_plan only', () => {
    expect(isRenderableTurnActivityBlock({ id: 'p', seq: 1, kind: 'task_plan' })).toBe(false);
    expect(isRenderableTurnActivityBlock({ id: 't', seq: 1, kind: 'thinking' })).toBe(true);
    expect(isRenderableTurnActivityBlock({ id: 's', seq: 1, kind: 'status' })).toBe(true);
    expect(isRenderableTurnActivityBlock({ id: 'u', seq: 1, kind: 'future_kind' })).toBe(true);
  });

  it('countRenderableBlocks counts only non-task_plan blocks', () => {
    expect(countRenderableBlocks(makeActivity({ blocks: [] }))).toBe(0);
    expect(countRenderableBlocks(makeActivity({ blocks: [{ id: 'p1', seq: 1, kind: 'task_plan' }] }))).toBe(0);
    expect(
      countRenderableBlocks(
        makeActivity({
          blocks: [
            { id: 'p1', seq: 1, kind: 'task_plan' },
            { id: 't1', seq: 2, kind: 'thinking' },
            { id: 's1', seq: 3, kind: 'status' },
            { id: 'p2', seq: 4, kind: 'task_plan' },
          ],
        })
      )
    ).toBe(2);
  });
});
