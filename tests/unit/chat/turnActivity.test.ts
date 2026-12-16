/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import {
  coveredLegacyMessageIds,
  elapsedMs,
  formatElapsedDuration,
  headerView,
  isNewerRevision,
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
