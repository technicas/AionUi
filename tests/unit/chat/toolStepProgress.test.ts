/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { formatToolGroupEntryProgress, formatToolProgress } from '@/common/chat/toolStepText';
import deDE from '@/renderer/services/i18n/locales/de-DE/conversation.json';
import enUS from '@/renderer/services/i18n/locales/en-US/conversation.json';
import esES from '@/renderer/services/i18n/locales/es-ES/conversation.json';
import faIR from '@/renderer/services/i18n/locales/fa-IR/conversation.json';
import frFR from '@/renderer/services/i18n/locales/fr-FR/conversation.json';
import jaJP from '@/renderer/services/i18n/locales/ja-JP/conversation.json';
import koKR from '@/renderer/services/i18n/locales/ko-KR/conversation.json';
import ptBR from '@/renderer/services/i18n/locales/pt-BR/conversation.json';
import ruRU from '@/renderer/services/i18n/locales/ru-RU/conversation.json';
import trTR from '@/renderer/services/i18n/locales/tr-TR/conversation.json';
import ukUA from '@/renderer/services/i18n/locales/uk-UA/conversation.json';
import zhCN from '@/renderer/services/i18n/locales/zh-CN/conversation.json';
import zhTW from '@/renderer/services/i18n/locales/zh-TW/conversation.json';

const LOCALES: Record<string, Record<string, unknown>> = {
  'de-DE': deDE,
  'en-US': enUS,
  'es-ES': esES,
  'fa-IR': faIR,
  'fr-FR': frFR,
  'ja-JP': jaJP,
  'ko-KR': koKR,
  'pt-BR': ptBR,
  'ru-RU': ruRU,
  'tr-TR': trTR,
  'uk-UA': ukUA,
  'zh-CN': zhCN,
  'zh-TW': zhTW,
};

const readKey = (messages: Record<string, unknown>, key: string): string | undefined => {
  let cursor: unknown = messages;
  for (const part of key.split('.')) {
    if (typeof cursor !== 'object' || cursor === null) return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return typeof cursor === 'string' ? cursor : undefined;
};

const translatorFor = (locale: string): TFunction => {
  const messages = LOCALES[locale] ?? enUS;
  const fn = (key: string, options?: Record<string, unknown>) => {
    const relative = key.replace(/^conversation\./, '');
    const template = readKey(messages, relative) ?? readKey(enUS, relative) ?? options?.defaultValue ?? key;
    return String(template).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(options?.[name] ?? ''));
  };
  return fn as unknown as TFunction;
};

const WORKFLOW_KEYS = [
  'bgTask',
  'subagent',
  'headlineWithDesc',
  'headline',
  'headlineWithClock',
  'phaseWithProgress',
  'agentsCount',
  'tokens',
  'toolsCount',
  'seconds',
  'phaseLine',
  'agentLine',
  'phaseTag',
  'lastTool',
] as const;

describe('formatToolProgress (REQ-035 Part 2 stage B)', () => {
  it('formats background_task/subagent headlines with clock', () => {
    const en = translatorFor('en-US');
    const zh = translatorFor('zh-CN');
    const bg = {
      kind: 'background_task',
      task_kind: 'bg_task',
      task_id: 'b123',
      description: 'Sleep 15 seconds',
      elapsed_ms: 9000,
    };
    expect(formatToolProgress(bg, en)?.description).toBe('Sleep 15 seconds · bg task b123 · 00:09');
    expect(formatToolProgress(bg, zh)?.description).toBe('Sleep 15 seconds · 后台任务 b123 · 00:09');
    expect(
      formatToolProgress({ kind: 'background_task', task_kind: 'bg_task', task_id: 'b1', elapsed_ms: 5000 }, en)
        ?.description
    ).toBe('bg task b1 · 00:05');
    expect(
      formatToolProgress({ kind: 'background_task', task_kind: 'subagent', task_id: 's9', elapsed_ms: 65000 }, en)
        ?.description
    ).toBe('subagent s9 · 01:05');
  });

  it('appends a non-empty terminal note after the clock and ignores blank notes (BUG-210)', () => {
    const en = translatorFor('en-US');
    const zh = translatorFor('zh-CN');
    const settled = {
      kind: 'background_task',
      task_kind: 'bg_task',
      task_id: 'b123',
      description: 'npm run dev',
      elapsed_ms: 9000,
    };
    expect(formatToolProgress({ ...settled, note: 'exit 0' }, en)?.description).toBe(
      'npm run dev · bg task b123 · 00:09 · exit 0'
    );
    expect(formatToolProgress({ ...settled, note: 'exit 0' }, zh)?.description).toBe(
      'npm run dev · 后台任务 b123 · 00:09 · exit 0'
    );
    expect(formatToolProgress({ ...settled, note: 'exit code 2' }, en)?.description).toBe(
      'npm run dev · bg task b123 · 00:09 · exit code 2'
    );
    expect(formatToolProgress({ ...settled, note: 'killed' }, en)?.description).toBe(
      'npm run dev · bg task b123 · 00:09 · killed'
    );
    // Missing, empty and whitespace-only notes leave the running format byte-for-byte intact.
    expect(formatToolProgress(settled, en)?.description).toBe('npm run dev · bg task b123 · 00:09');
    expect(formatToolProgress({ ...settled, note: '' }, en)?.description).toBe('npm run dev · bg task b123 · 00:09');
    expect(formatToolProgress({ ...settled, note: '   ' }, en)?.description).toBe('npm run dev · bg task b123 · 00:09');
  });

  it('formats workflow title and roster in en-US matching legacy content', () => {
    const en = translatorFor('en-US');
    const progress = {
      kind: 'workflow',
      phase: { title: 'Run', index: 1, done: 1, known: 2 },
      agent_label: 'run:A',
      agents_count: 2,
      tokens: 2000,
      elapsed_ms: 9000,
      phases: [
        { index: 1, title: 'Run', done: 1, known: 2 },
        { index: 2, title: 'Check', done: 0, known: 1 },
      ],
      agents: [
        {
          label: 'run:A',
          model: 'global.anthropic.claude-opus-4-8',
          done: true,
          tokens: 2000,
          tool_calls: 3,
          duration_ms: 1200,
        },
        {
          label: 'run:B',
          model: 'claude-sonnet-4-5',
          done: false,
          tokens: 1500,
          last_tool: { name: 'Read', summary: '/a/b/x.ts' },
          duration_ms: 2345,
        },
      ],
    };
    const formatted = formatToolProgress(progress, en);
    expect(formatted?.description).toBe('Run [1/2] · run:A · 2 agents · 2.0k tok · 00:09');
    // Legacy BTreeMap<Option<u32>, _>: unphased agents (None) come first, and
    // phases without agents produce no header line.
    expect(formatted?.output).toBe(
      ['  ✔ run:A opus-4-8 2.0k tok   3 tools   1.2s', '  ⋯ run:B sonnet-4-5 1.5k tok   Read: /a/b/x.ts   2.3s'].join(
        '\n'
      )
    );
  });

  it('groups roster agents under their phase in legacy order: unphased first, then phases ascending', () => {
    const en = translatorFor('en-US');
    const formatted = formatToolProgress(
      {
        kind: 'workflow',
        agents_count: 5,
        elapsed_ms: 5000,
        phases: [
          { index: 1, title: 'Run', done: 1, known: 2 },
          { index: 2, title: 'Check', done: 0, known: 1 },
          { index: 3, title: 'Verify', done: 0, known: 0 },
        ],
        agents: [
          { label: 'b', model: 'm2', done: true, tokens: 10, phase_index: 2 },
          { label: 'a', model: 'm1', done: true, tokens: 20, phase_index: 1 },
          { label: 'c', model: 'm3', done: false, phase_index: 2 },
          { label: 'orphan', model: 'm4', done: false },
          { label: 'd', done: true, phase_index: 1, phase_title: 'Run alt' },
        ],
      },
      en
    );
    expect(formatted?.output).toBe(
      [
        '  ⋯ orphan m4 — tok',
        'Phase 1  Run   [1/2]',
        '  ✔ a m1 20 tok',
        '  ✔ d ? — tok',
        'Phase 2  Check   [0/1]',
        '  ✔ b m2 10 tok',
        '  ⋯ c m3 — tok',
      ].join('\n')
    );
  });

  it('falls back to agent phase_title when the phase entry has no title', () => {
    const en = translatorFor('en-US');
    const formatted = formatToolProgress(
      {
        kind: 'workflow',
        elapsed_ms: 0,
        phases: [{ index: 1, done: 1, known: 1 }],
        agents: [{ label: 'a', done: true, tokens: 1, phase_index: 1, phase_title: 'FallbackTitle' }],
      },
      en
    );
    expect(formatted?.output).toBe(['Phase 1  FallbackTitle   [1/1]', '  ✔ a ? 1 tok'].join('\n'));
  });

  it('sorts agents by phase_index when phases is empty', () => {
    const en = translatorFor('en-US');
    const formatted = formatToolProgress(
      {
        kind: 'workflow',
        elapsed_ms: 0,
        phases: [],
        agents: [
          { label: 'second', done: true, tokens: 2, phase_index: 2 },
          { label: 'first', done: false, tokens: 1, phase_index: 1 },
        ],
      },
      en
    );
    expect(formatted?.output).toBe(['  ⋯ first ? 1 tok', '  ✔ second ? 2 tok'].join('\n'));
  });

  it('renders unphased agents first and then the single phase', () => {
    const en = translatorFor('en-US');
    const formatted = formatToolProgress(
      {
        kind: 'workflow',
        elapsed_ms: 1000,
        phases: [{ index: 1, title: 'Run', done: 1, known: 1 }],
        agents: [
          { label: 'x', done: false, tokens: 5 },
          { label: 'a', done: true, tokens: 1, phase_index: 1 },
        ],
      },
      en
    );
    expect(formatted?.output).toBe(['  ⋯ x ? 5 tok', 'Phase 1  Run   [1/1]', '  ✔ a ? 1 tok'].join('\n'));
  });

  it('sorts phases by numeric index even when the phases array is out of order', () => {
    const en = translatorFor('en-US');
    const formatted = formatToolProgress(
      {
        kind: 'workflow',
        elapsed_ms: 1000,
        phases: [
          { index: 2, title: 'Check', done: 1, known: 1 },
          { index: 1, title: 'Run', done: 0, known: 1 },
        ],
        agents: [
          { label: 'b', done: true, tokens: 2, phase_index: 2 },
          { label: 'a', done: false, tokens: 1, phase_index: 1 },
        ],
      },
      en
    );
    expect(formatted?.output).toBe(
      ['Phase 1  Run   [0/1]', '  ⋯ a ? 1 tok', 'Phase 2  Check   [1/1]', '  ✔ b ? 2 tok'].join('\n')
    );
  });

  it('handles a phase_index missing from phases using the agent phase_title and bucket progress', () => {
    const en = translatorFor('en-US');
    const formatted = formatToolProgress(
      {
        kind: 'workflow',
        elapsed_ms: 1000,
        phases: [{ index: 1, title: 'Run', done: 1, known: 1 }],
        agents: [
          { label: 'a', done: true, tokens: 1, phase_index: 1 },
          { label: 'u1', done: true, tokens: 2, phase_index: 7, phase_title: 'Adhoc' },
          { label: 'u2', done: false, tokens: 3, phase_index: 7 },
          { label: 'plain', done: false, tokens: 4, phase_index: 9 },
        ],
      },
      en
    );
    expect(formatted?.output).toBe(
      [
        'Phase 1  Run   [1/1]',
        '  ✔ a ? 1 tok',
        'Phase 7  Adhoc   [1/2]',
        '  ✔ u1 ? 2 tok',
        '  ⋯ u2 ? 3 tok',
        '  ⋯ plain ? 4 tok',
      ].join('\n')
    );
  });

  it('returns undefined when elapsed_ms is missing so callers fall back to legacy instead of 00:00', () => {
    const en = translatorFor('en-US');
    expect(formatToolProgress({ kind: 'background_task', task_kind: 'bg_task', task_id: 'b1' }, en)).toBeUndefined();
    expect(formatToolProgress({ kind: 'background_task', task_kind: 'subagent', task_id: 's1' }, en)).toBeUndefined();
    expect(formatToolProgress({ kind: 'workflow', agents: [{ label: 'a' }] }, en)).toBeUndefined();
    expect(formatToolProgress({ kind: 'workflow', elapsed_ms: -1, agents: [{ label: 'a' }] }, en)).toBeUndefined();
  });

  it('shows — for missing tokens, ? for missing model, and handles missing phase', () => {
    const en = translatorFor('en-US');
    const formatted = formatToolProgress(
      {
        kind: 'workflow',
        phase: null,
        agent_label: 'run:A',
        agents_count: 1,
        elapsed_ms: 0,
        phases: [],
        agents: [{ done: false }],
      },
      en
    );
    expect(formatted?.description).toBe('run:A · 1 agents · — tok · 00:00');
    expect(formatted?.output).toBe('  ⋯ ? ? — tok');
  });

  it('localizes workflow title/roster in zh-CN while keeping model text verbatim', () => {
    const zh = translatorFor('zh-CN');
    const formatted = formatToolProgress(
      {
        kind: 'workflow',
        phase: { title: '审查代码', index: 1, done: 1, known: 2 },
        agent_label: 'run:A',
        agents_count: 2,
        tokens: 2000,
        elapsed_ms: 9000,
        phases: [{ index: 1, title: '审查代码', done: 1, known: 2 }],
        agents: [{ label: 'run:A', model: 'opus-4-8', done: true, tokens: 2000, tool_calls: 3, duration_ms: 1200 }],
      },
      zh
    );
    expect(formatted?.description).toBe('审查代码 [1/2] · run:A · 2 个智能体 · 2.0k tok · 00:09');
    expect(formatted?.output).toBe('  ✔ run:A opus-4-8 2.0k tok   3 个工具   1.2s');
  });

  it('returns undefined for unknown/missing progress so callers keep legacy', () => {
    const en = translatorFor('en-US');
    expect(formatToolProgress(undefined, en)).toBeUndefined();
    expect(formatToolProgress({ kind: 'future_kind' }, en)).toBeUndefined();
    expect(formatToolProgress({ kind: 'background_task', task_kind: 'bg_task' }, en)).toBeUndefined();
  });

  it('formats tool_group entry progress with phase/model/tokens/tools/last_tool/duration', () => {
    const en = translatorFor('en-US');
    const zh = translatorFor('zh-CN');
    const entry = {
      phase_index: 1,
      phase_title: 'Run',
      label: 'run:A',
      model: 'global.anthropic.claude-opus-4-8',
      done: false,
      tokens: 2000,
      tool_calls: 3,
      last_tool: { name: 'Read', summary: '/x/y.ts' },
      duration_ms: 1234,
    };
    expect(formatToolGroupEntryProgress(entry, en)?.description).toBe(
      '[P1 Run] · opus-4-8 · 2.0k tok · 3 tools · Read: /x/y.ts · 1.2s'
    );
    expect(formatToolGroupEntryProgress(entry, zh)?.description).toBe(
      '[P1 Run] · opus-4-8 · 2.0k tok · 3 个工具 · Read: /x/y.ts · 1.2s'
    );
    expect(formatToolGroupEntryProgress({ phase_index: 2, done: true }, en)?.description).toBe('[P2] · ? · — tok');
    expect(formatToolGroupEntryProgress(undefined, en)).toBeUndefined();
  });

  it.each(Object.keys(LOCALES))('%s defines all workflow keys as non-empty translations', (locale) => {
    const messages = LOCALES[locale];
    for (const key of WORKFLOW_KEYS) {
      const value = readKey(messages, `toolSteps.workflow.${key}`);
      expect(value, `${locale}.workflow.${key}`).toBeTypeOf('string');
      expect((value as string).trim().length, `${locale}.workflow.${key}`).toBeGreaterThan(0);
    }
  });
});
