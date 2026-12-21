/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import {
  EXCERPT_MAX_CHARS,
  EXCERPT_MAX_LINES,
  backgroundSubagentProgress,
  formatCompactTokens,
  formatFullTokens,
  formatSubagentMeta,
  isClassicSubagentItem,
  isSubagentStepBlock,
  isSubagentV2,
  normalizeClassicSubagent,
  normalizeSubagentMeta,
  omittedCount,
  resolveSubagentStatus,
  shouldClipExcerpt,
  subagentAnnounceKey,
  subagentIdOf,
  subagentMetaParts,
  subagentStatusKey,
  subagentStatusTone,
  toolNameToLabelKind,
  unseenToneOf,
  visibleSteps,
} from '@/common/chat/subagent';
import { normalizeTurnActivityBlock } from '@/common/chat/turnActivity';

const TEMPLATES: Record<string, string> = {
  'conversation.turnActivity.subagentTurns_one': '{{count}} 轮',
  'conversation.turnActivity.subagentTurns_other': '{{count}} 轮',
  'conversation.turnActivity.subagentTokens': '{{input}} / {{output}} tok',
  'conversation.turnActivity.subagentTokensFull': '输入 {{input}}，输出 {{output}} tokens',
};

const t = ((key: string, options?: Record<string, unknown>) => {
  let template: string | undefined;
  if (typeof options?.count === 'number') {
    template = TEMPLATES[`${key}_${options.count === 1 ? 'one' : 'other'}`] ?? TEMPLATES[key];
  }
  template = template ?? TEMPLATES[key] ?? (options?.defaultValue as string | undefined) ?? key;
  return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(options?.[name] ?? ''));
}) as unknown as TFunction;

describe('normalizeSubagentMeta', () => {
  it('keeps valid fields and drops invalid ones', () => {
    const meta = normalizeSubagentMeta({
      status: 'completed',
      turns: 3,
      tokens_in: 1200,
      tokens_out: 400,
      elapsed_ms: 12300,
      result_excerpt: 'ok',
      error_excerpt: '   ',
      steps_total: 45,
      parent_call_id: 'call-1',
      notified_parent: true,
    });
    expect(meta).toEqual({
      status: 'completed',
      turns: 3,
      tokens_in: 1200,
      tokens_out: 400,
      elapsed_ms: 12300,
      result_excerpt: 'ok',
      steps_total: 45,
      parent_call_id: 'call-1',
      notified_parent: true,
    });
    expect(meta?.error_excerpt).toBeUndefined();
  });

  it('rejects unknown status, non-finite/negative numbers and non-string excerpts', () => {
    const meta = normalizeSubagentMeta({
      status: 'paused',
      turns: Number.NaN,
      tokens_in: Number.POSITIVE_INFINITY,
      tokens_out: -1,
      elapsed_ms: '12',
      result_excerpt: 42,
      error_excerpt: { text: 'x' },
      steps_total: 1.5,
      parent_call_id: '',
    });
    expect(meta).toBeUndefined();
  });

  it('keeps excerpts over 1000 chars without re-truncating', () => {
    const long = 'x'.repeat(1500);
    const meta = normalizeSubagentMeta({ result_excerpt: long });
    expect(meta?.result_excerpt).toBe(long);
  });

  it('returns undefined for non-objects', () => {
    expect(normalizeSubagentMeta(null)).toBeUndefined();
    expect(normalizeSubagentMeta('completed')).toBeUndefined();
    expect(normalizeSubagentMeta([])).toBeUndefined();
  });
});

describe('normalizeClassicSubagent', () => {
  it('parses meta + classic fields and steps', () => {
    const subagent = normalizeClassicSubagent({
      subagent_id: 'sa_1',
      name: 'researcher',
      description: 'dig',
      status: 'completed',
      turns: 2,
      steps: [
        { step_index: 0, tool_name: 'Read', status: 'done', elapsed_ms: 200 },
        { step_index: 1, tool_name: 'ExecCommand', status: 'error' },
        { step_index: 'bad', status: 'done' },
      ],
    });
    expect(subagent?.subagent_id).toBe('sa_1');
    expect(subagent?.name).toBe('researcher');
    expect(subagent?.status).toBe('completed');
    expect(subagent?.steps?.map((step) => step.step_index)).toEqual([0, 1]);
    expect(subagent?.steps?.[0].elapsed_ms).toBe(200);
  });

  it('returns undefined for empty/invalid payloads', () => {
    expect(normalizeClassicSubagent(undefined)).toBeUndefined();
    expect(normalizeClassicSubagent({ unknown: true })).toBeUndefined();
  });
});

describe('formatCompactTokens', () => {
  it('formats thresholds with one decimal and trims .0', () => {
    expect(formatCompactTokens(0)).toBe('0');
    expect(formatCompactTokens(999)).toBe('999');
    expect(formatCompactTokens(1000)).toBe('1k');
    expect(formatCompactTokens(1500)).toBe('1.5k');
    expect(formatCompactTokens(12500)).toBe('12.5k');
    expect(formatCompactTokens(999_999)).toBe('1M');
    expect(formatCompactTokens(1_000_000)).toBe('1M');
    expect(formatCompactTokens(1_200_000)).toBe('1.2M');
    expect(formatCompactTokens(Number.NaN)).toBe('0');
    expect(formatCompactTokens(-5)).toBe('0');
  });

  it('formats full tokens with locale grouping', () => {
    expect(formatFullTokens(12345, 'en-US')).toBe('12,345');
    expect(formatFullTokens(12345, 'de-DE')).toBe('12.345');
    expect(formatFullTokens(undefined)).toBe('0');
  });
});

describe('formatSubagentMeta / subagentMetaParts', () => {
  it('renders turns only', () => {
    expect(formatSubagentMeta({ turns: 3 }, t)).toBe('3 轮');
  });

  it('renders turns + tokens', () => {
    expect(formatSubagentMeta({ turns: 3, tokens_in: 1200, tokens_out: 400 }, t)).toBe('3 轮 · 1.2k / 400 tok');
  });

  it('defaults missing token side to 0', () => {
    expect(subagentMetaParts({ tokens_in: 1200 }, t).tokens).toBe('1.2k / 0 tok');
    expect(subagentMetaParts({ tokens_out: 400 }, t).tokens).toBe('0 / 400 tok');
  });

  it('omits tokens when both sides are missing', () => {
    const parts = subagentMetaParts({ turns: 2 }, t);
    expect(parts.tokens).toBeUndefined();
    expect(parts.tokensFull).toBeUndefined();
  });

  it('returns null when every segment is absent and includes description separately', () => {
    expect(formatSubagentMeta({}, t)).toBeNull();
    expect(formatSubagentMeta({}, t, '调研登录页')).toBe('调研登录页');
    const parts = subagentMetaParts({ turns: 1 }, t, '调研登录页');
    expect(parts.tokens).toBeUndefined();
    expect(parts.description).toBe('调研登录页');
    expect(formatSubagentMeta({ turns: 1 }, t, '调研登录页')).toBe('1 轮 · 调研登录页');
  });

  it('builds full token text for aria labels', () => {
    const parts = subagentMetaParts({ tokens_in: 1200, tokens_out: 400 }, t);
    expect(parts.tokensFull).toBe('输入 1,200，输出 400 tokens');
  });
});

describe('excerpt folding', () => {
  it('clips at >6 lines or >280 chars', () => {
    expect(EXCERPT_MAX_LINES).toBe(6);
    expect(EXCERPT_MAX_CHARS).toBe(280);
    expect(shouldClipExcerpt(Array.from({ length: 7 }, (_, i) => `l${i}`).join('\n'))).toBe(true);
    expect(shouldClipExcerpt(Array.from({ length: 6 }, (_, i) => `l${i}`).join('\n'))).toBe(false);
    expect(shouldClipExcerpt('a'.repeat(281))).toBe(true);
    expect(shouldClipExcerpt('a'.repeat(280))).toBe(false);
  });
});

describe('status helpers', () => {
  it('maps statuses to locale keys and tones', () => {
    expect(subagentStatusKey('running')).toBe('subagentStatusRunning');
    expect(subagentStatusKey('completed')).toBe('subagentStatusCompleted');
    expect(subagentStatusKey('failed')).toBe('subagentStatusFailed');
    expect(subagentStatusKey('interrupted')).toBe('subagentStatusInterrupted');
    expect(subagentStatusKey('closed')).toBe('subagentStatusClosed');
    expect(subagentStatusTone('running')).toBe('info');
    expect(subagentStatusTone('completed')).toBe('success');
    expect(subagentStatusTone('failed')).toBe('danger');
    expect(subagentStatusTone('interrupted')).toBe('neutral');
    expect(subagentStatusTone('closed')).toBe('neutral');
  });

  it('resolves raw status preferring subagent.status', () => {
    expect(resolveSubagentStatus({ status: 'closed' }, 'stopped')).toBe('closed');
    expect(resolveSubagentStatus({}, 'done')).toBe('completed');
    expect(resolveSubagentStatus({}, 'failed')).toBe('failed');
    expect(resolveSubagentStatus({}, 'stopped')).toBe('interrupted');
    expect(resolveSubagentStatus({}, 'running')).toBe('running');
    expect(resolveSubagentStatus(undefined, 'Weird')).toBe('running');
  });

  it('maps announce keys and unseen tones', () => {
    expect(subagentAnnounceKey('completed')).toBe('subagentAnnounceCompleted');
    expect(subagentAnnounceKey('failed')).toBe('subagentAnnounceFailed');
    expect(subagentAnnounceKey('interrupted')).toBe('subagentAnnounceInterrupted');
    expect(subagentAnnounceKey('closed')).toBe('subagentAnnounceClosed');
    expect(subagentAnnounceKey('running')).toBeNull();
    expect(unseenToneOf('completed')).toBe('done');
    expect(unseenToneOf('failed')).toBe('failed');
    expect(unseenToneOf('interrupted')).toBeNull();
    expect(unseenToneOf('closed')).toBeNull();
  });
});

describe('misc helpers', () => {
  it('maps tool names to label kinds', () => {
    expect(toolNameToLabelKind('Read')).toBe('read');
    expect(toolNameToLabelKind('Write')).toBe('write');
    expect(toolNameToLabelKind('Edit')).toBe('edit');
    expect(toolNameToLabelKind('ExecCommand')).toBe('run');
    expect(toolNameToLabelKind('Bash')).toBe('run');
    expect(toolNameToLabelKind('Grep')).toBe('search');
    expect(toolNameToLabelKind('Glob')).toBe('glob');
    expect(toolNameToLabelKind('TaskCreate')).toBe('taskCreate');
    expect(toolNameToLabelKind('Unknown')).toBeUndefined();
  });

  it('computes visible steps and omitted counts', () => {
    expect(visibleSteps(30, false)).toBe(30);
    expect(visibleSteps(31, false)).toBe(30);
    expect(visibleSteps(31, true)).toBe(31);
    expect(visibleSteps(0, true)).toBe(0);
    expect(omittedCount(45, 30)).toBe(15);
    expect(omittedCount(30, 30)).toBe(0);
    expect(omittedCount(10, 30)).toBe(0);
    expect(omittedCount(undefined, 30)).toBe(0);
  });

  it('derives a shared subagent id', () => {
    expect(subagentIdOf('subagent:sa_1')).toBe('sa_1');
    expect(subagentIdOf('call-1')).toBe('call-1');
    expect(subagentIdOf({ subagent_id: 'subagent:sa_2' })).toBe('sa_2');
    expect(subagentIdOf({ id: 'subagent:sa_3' })).toBe('sa_3');
  });

  it('detects v2 blocks, legacy background progress and classic items', () => {
    expect(isSubagentV2({ id: 'subagent:1', seq: 1, kind: 'subagent', subagent: {} })).toBe(true);
    expect(isSubagentV2({ id: 'subagent:1', seq: 1, kind: 'subagent' })).toBe(false);
    expect(
      isSubagentV2({
        id: 'g1',
        seq: 1,
        kind: 'tool_group',
        progress: { kind: 'background_task', task_kind: 'subagent' },
        subagent: {},
      })
    ).toBe(true);
    expect(
      isSubagentV2({
        id: 'g1',
        seq: 1,
        kind: 'tool_group',
        progress: { kind: 'background_task', task_kind: 'subagent' },
      })
    ).toBe(false);
    expect(backgroundSubagentProgress({ kind: 'background_task', task_kind: 'subagent', task_id: 'sa_1' })).toEqual({
      task_id: 'sa_1',
    });
    expect(
      backgroundSubagentProgress({ kind: 'background_task', task_kind: 'bg_task', task_id: 'bg_1' })
    ).toBeUndefined();
    expect(isClassicSubagentItem({ subagent: {} })).toBe(true);
    expect(isClassicSubagentItem({ progress: { kind: 'background_task', task_kind: 'subagent' } })).toBe(true);
    expect(isClassicSubagentItem({ progress: { kind: 'background_task', task_kind: 'bg_task' } })).toBe(false);
    expect(isSubagentStepBlock({ id: 'substep:sa_1:0', seq: 0, kind: 'tool_call' })).toBe(true);
  });

  it('normalizes the optional subagent field on turn activity blocks', () => {
    const block = normalizeTurnActivityBlock({
      id: 'subagent:sa_1',
      seq: 1,
      kind: 'subagent',
      status: 'done',
      title_text: 'researcher',
      subagent: { status: 'completed', turns: 3, tokens_in: 1200, tokens_out: 400, result_excerpt: 'ok' },
    });
    expect(block?.subagent).toEqual({
      status: 'completed',
      turns: 3,
      tokens_in: 1200,
      tokens_out: 400,
      result_excerpt: 'ok',
    });
    const old = normalizeTurnActivityBlock({ id: 'subagent:old', seq: 2, kind: 'subagent', status: 'done' });
    expect(old?.subagent).toBeUndefined();
  });
});
