/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import {
  EXCERPT_MAX_CHARS,
  EXCERPT_MAX_LINES,
  backgroundSubagentProgress,
  formatClassicStepName,
  formatCompactTokens,
  formatFullTokens,
  formatSubagentMeta,
  formatSubagentStepName,
  isClassicSubagentItem,
  isKnownSubagentType,
  isSubagentStepBlock,
  isSubagentV2,
  normalizeAgentType,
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
  subagentTypeLabel,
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
  'conversation.turnActivity.toolCall': '工具调用',
  'conversation.turnActivity.subagentTypeExplore': '探索',
  'conversation.turnActivity.subagentTypeVerifier': '验证',
  'conversation.turnActivity.subagentTypeFork': 'Fork',
  'conversation.toolSteps.label.readEmpty': '读取',
  'conversation.toolSteps.label.writeEmpty': '写入',
  'conversation.toolSteps.label.editEmpty': '编辑',
  'conversation.toolSteps.label.runEmpty': '执行命令',
  'conversation.toolSteps.label.searchEmpty': '搜索',
  'conversation.toolSteps.label.globEmpty': '匹配文件',
  'conversation.toolSteps.label.read': '读取 {{detail}}',
  'conversation.toolSteps.label.run': '执行 {{detail}}',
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

describe('subagent step helpers and normalization (P5-1077c)', () => {
  it('strips defensive detail fields from substep blocks during normalization', () => {
    const block = normalizeTurnActivityBlock({
      id: 'substep:sa_1:0',
      seq: 1,
      kind: 'tool_call',
      status: 'error',
      raw_name: 'ExecCommand',
      description: 'secret-description',
      detail_ref: { call_id: 'secret-call' },
      progress: { kind: 'background_task', task_id: 'secret-task' },
      label: { kind: 'run', detail: 'rm -rf secret', detail_source: 'description' },
      children: [],
    });
    expect(block).not.toBeNull();
    expect(block?.id).toBe('substep:sa_1:0');
    expect(block?.raw_name).toBe('ExecCommand');
    expect(block?.description).toBeUndefined();
    expect(block?.detail_ref).toBeUndefined();
    expect(block?.progress).toBeUndefined();
    expect(block?.label?.kind).toBe('run');
    expect(block?.label?.detail).toBeUndefined();
    expect(block?.label?.detail_source).toBeUndefined();
    expect(block?.status).toBe('error');
  });

  it('keeps detail on non-substep blocks', () => {
    const block = normalizeTurnActivityBlock({
      id: 'call-1',
      seq: 1,
      kind: 'tool_call',
      description: 'kept',
      detail_ref: { call_id: 'call-1' },
      label: { kind: 'run', detail: 'ls' },
    });
    expect(block?.description).toBe('kept');
    expect(block?.detail_ref?.call_id).toBe('call-1');
    expect(block?.label?.detail).toBe('ls');
  });

  it('formats step names from labels, ignoring details and falling back to raw_name', () => {
    expect(formatSubagentStepName({ kind: 'read' }, 'Read', t)).toEqual({ text: '读取', verbatim: false });
    expect(formatSubagentStepName({ kind: 'run', detail: 'secret-cmd' }, 'ExecCommand', t)).toEqual({
      text: '执行命令',
      verbatim: false,
    });
    expect(formatSubagentStepName(undefined, 'CustomTool', t)).toEqual({ text: 'CustomTool', verbatim: true });
    expect(formatSubagentStepName({ kind: 'raw' }, 'Weird', t)).toEqual({ text: 'Weird', verbatim: true });
    expect(formatSubagentStepName(undefined, undefined, t)).toEqual({ text: '工具调用', verbatim: false });
  });

  it('formats classic step names via label or mapped tool_name', () => {
    expect(formatClassicStepName({ step_index: 0, tool_name: 'Read', status: 'done' }, t)).toEqual({
      text: '读取',
      verbatim: false,
    });
    expect(
      formatClassicStepName(
        { step_index: 1, tool_name: 'ExecCommand', status: 'error', label: { kind: 'run', detail: 'secret' } },
        t
      )
    ).toEqual({ text: '执行命令', verbatim: false });
    expect(formatClassicStepName({ step_index: 2, tool_name: 'McpFoo', status: 'pending' }, t)).toEqual({
      text: 'McpFoo',
      verbatim: true,
    });
    expect(formatClassicStepName({ step_index: 3, status: 'running' }, t)).toEqual({
      text: '工具调用',
      verbatim: false,
    });
  });

  it('normalizes classic step labels without details', () => {
    const subagent = normalizeClassicSubagent({
      subagent_id: 'sa_1',
      status: 'running',
      steps: [
        {
          step_index: 0,
          tool_name: 'ExecCommand',
          status: 'running',
          elapsed_ms: 1100,
          label: { kind: 'run', detail: 'secret-cmd', detail_source: 'description' },
        },
        {
          step_index: 1,
          tool_name: 'subagent',
          status: 'running',
          label: { kind: 'subagent', detail: 'File Counter', subagent_count: 3 },
        },
      ],
    });
    expect(subagent?.steps?.[0].label?.detail).toBeUndefined();
    expect(subagent?.steps?.[0].label?.detail_source).toBeUndefined();
    expect(subagent?.steps?.[0].elapsed_ms).toBe(1100);
    expect(subagent?.steps?.[1].label?.kind).toBe('subagent');
    expect(subagent?.steps?.[1].label?.subagent_count).toBe(3);
    expect(subagent?.steps?.[1].label?.detail).toBeUndefined();
  });

  it('step CSS uses logical properties and no hardcoded colors', () => {
    const turnCss = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'packages/desktop/src/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivity.module.css'
      ),
      'utf-8'
    );
    const stepCss = turnCss.slice(turnCss.indexOf('/* ===== P5-1077c'));
    expect(stepCss).toContain('grid-template-columns: 20px minmax(0, 1fr) auto');
    expect(stepCss).toContain('margin-inline-start');
    expect(stepCss).toContain('prefers-reduced-motion');
    expect(stepCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const classicCss = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'packages/desktop/src/renderer/pages/conversation/Messages/components/Subagent/SubagentStatusCard.module.css'
      ),
      'utf-8'
    );
    const classicStepCss = classicCss.slice(classicCss.indexOf('/* ===== P5-1077c'));
    expect(classicStepCss).toContain('grid-template-columns: 16px minmax(0, 1fr) auto');
    expect(classicStepCss).toContain('prefers-reduced-motion');
    expect(classicStepCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('agent_type data layer and labels (P5-1294)', () => {
  it('normalizes agent_type: trim, control chars, empty and 32-char bound', () => {
    expect(normalizeAgentType('  explore  ')).toBe('explore');
    expect(normalizeAgentType('  a\u0000\u001Fb\u007F  ')).toBe('ab');
    expect(normalizeAgentType('   ')).toBeUndefined();
    expect(normalizeAgentType('\u0000\u001F')).toBeUndefined();
    expect(normalizeAgentType('')).toBeUndefined();
    expect(normalizeAgentType(42)).toBeUndefined();
    expect(normalizeAgentType(null)).toBeUndefined();
    expect(normalizeAgentType(undefined)).toBeUndefined();
    const long = 'a'.repeat(40);
    expect(normalizeAgentType(long)).toBe('a'.repeat(32));
    expect(normalizeAgentType(`  ${long}  `)).toHaveLength(32);
  });

  it('keeps agent_type through normalizeSubagentMeta and normalizeClassicSubagent', () => {
    expect(normalizeSubagentMeta({ status: 'running', agent_type: '  fork ' })).toEqual({
      status: 'running',
      agent_type: 'fork',
    });
    expect(normalizeSubagentMeta({ agent_type: '   ' })).toBeUndefined();
    const classic = normalizeClassicSubagent({
      subagent_id: 'sa_1',
      name: 'worker',
      agent_type: 'verifier',
      steps: [{ step_index: 0, status: 'done' }],
    });
    expect(classic?.agent_type).toBe('verifier');
  });

  it('reads agent_type from background progress subagent and top-level fallback', () => {
    expect(
      backgroundSubagentProgress({
        kind: 'background_task',
        task_kind: 'subagent',
        task_id: 'sa_1',
        description: 'dig',
        subagent: { agent_type: ' explore ' },
      })
    ).toEqual({ task_id: 'sa_1', description: 'dig', agent_type: 'explore' });
    expect(
      backgroundSubagentProgress({
        kind: 'background_task',
        task_kind: 'subagent',
        task_id: 'sa_2',
        agent_type: 'fork',
      })
    ).toEqual({ task_id: 'sa_2', agent_type: 'fork' });
    expect(
      backgroundSubagentProgress({
        kind: 'background_task',
        task_kind: 'subagent',
        subagent: { agent_type: '   ' },
      })
    ).toEqual({});
  });

  it('preserves agent_type on normalized turn activity blocks', () => {
    const block = normalizeTurnActivityBlock({
      id: 'subagent:sa_1',
      seq: 1,
      kind: 'subagent',
      status: 'done',
      subagent: { status: 'completed', agent_type: 'fork', turns: 1 },
    });
    expect(block?.subagent?.agent_type).toBe('fork');
    const legacy = normalizeTurnActivityBlock({
      id: 'subagent:old',
      seq: 2,
      kind: 'subagent',
      status: 'done',
      subagent: { status: 'completed' },
    });
    expect(legacy?.subagent?.agent_type).toBeUndefined();
  });

  it('labels built-in types, hides general/empty and passes custom types verbatim', () => {
    expect(subagentTypeLabel('explore', t)).toEqual({ text: '探索', verbatim: false });
    expect(subagentTypeLabel('verifier', t)).toEqual({ text: '验证', verbatim: false });
    expect(subagentTypeLabel('fork', t)).toEqual({ text: 'Fork', verbatim: false });
    expect(subagentTypeLabel('general', t)).toBeUndefined();
    expect(subagentTypeLabel('', t)).toBeUndefined();
    expect(subagentTypeLabel(undefined, t)).toBeUndefined();
    expect(subagentTypeLabel('my-custom-agent', t)).toEqual({ text: 'my-custom-agent', verbatim: true });
    expect(subagentTypeLabel('Explore', t)).toEqual({ text: 'Explore', verbatim: true });
    expect(subagentTypeLabel('a'.repeat(32), t)).toEqual({ text: 'a'.repeat(32), verbatim: true });
    expect(subagentTypeLabel('<script>', t)).toEqual({ text: '<script>', verbatim: true });
  });

  it('identifies built-in display types', () => {
    expect(isKnownSubagentType('explore')).toBe(true);
    expect(isKnownSubagentType('verifier')).toBe(true);
    expect(isKnownSubagentType('fork')).toBe(true);
    expect(isKnownSubagentType('general')).toBe(false);
    expect(isKnownSubagentType('custom')).toBe(false);
    expect(isKnownSubagentType(undefined)).toBe(false);
  });
});
