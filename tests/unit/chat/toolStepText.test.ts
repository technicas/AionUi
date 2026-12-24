/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { formatToolLabel, formatToolProgress } from '@/common/chat/toolStepText';
import type { ToolStepLabelDto } from '@/common/chat/toolStepText';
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

const ALL_KINDS: ToolStepLabelDto[] = [
  { kind: 'run', detail: 'cargo test' },
  { kind: 'read', detail: 'service.rs' },
  { kind: 'edit', detail: 'main.ts' },
  { kind: 'write', detail: 'out.txt' },
  { kind: 'search', detail: 'needle' },
  { kind: 'glob', detail: '*.ts' },
  { kind: 'fetch', detail: 'https://example.com' },
  { kind: 'skill', detail: 'github' },
  { kind: 'list_files', detail: 'src' },
  { kind: 'agent', detail: 'investigate' },
  { kind: 'task_create', detail: 'Audit config' },
  { kind: 'task_update', task_id: '3', status: 'completed' },
  { kind: 'stop_task', task_id: 'task-9' },
  { kind: 'message', detail: 'worker-1' },
  { kind: 'monitor', detail: 'build' },
  { kind: 'subagent', detail: 'File Counter' },
  { kind: 'subagent', subagent_count: 2 },
];

describe('formatToolLabel (REQ-035 Part 2 stage A)', () => {
  it.each(['en-US', 'zh-CN', 'ja-JP', 'ru-RU'])('renders every kind in %s', (locale) => {
    const t = translatorFor(locale);
    for (const label of ALL_KINDS) {
      const result = formatToolLabel(label, t);
      expect(result?.name, `${locale}:${label.kind}`).toBeTruthy();
      expect(result?.name, `${locale}:${label.kind}`).not.toContain('conversation.toolSteps');
      expect(result?.name, `${locale}:${label.kind}`).not.toContain('{{');
    }
  });

  it('renders exact en-US and zh-CN templates', () => {
    const en = translatorFor('en-US');
    const zh = translatorFor('zh-CN');
    expect(formatToolLabel({ kind: 'run', detail: 'cargo test' }, en)?.name).toBe('Run cargo test');
    expect(formatToolLabel({ kind: 'run' }, en)?.name).toBe('Run command');
    expect(formatToolLabel({ kind: 'run', detail: 'cargo test' }, zh)?.name).toBe('执行 cargo test');
    expect(formatToolLabel({ kind: 'run' }, zh)?.name).toBe('执行命令');
    expect(formatToolLabel({ kind: 'read', detail: 'a.rs' }, zh)?.name).toBe('读取 a.rs');
    expect(formatToolLabel({ kind: 'list_files', detail: 'src' }, zh)?.name).toBe('列出文件 src');
    expect(formatToolLabel({ kind: 'stop_task', task_id: 'task-9' }, zh)?.name).toBe('停止任务 task-9');
    expect(formatToolLabel({ kind: 'task_update', task_id: '3', status: 'completed' }, zh)?.name).toBe(
      '任务 3 → 已完成'
    );
    expect(formatToolLabel({ kind: 'task_update', task_id: '3' }, zh)?.name).toBe('任务 3');
    expect(formatToolLabel({ kind: 'message', detail: 'worker-1' }, zh)?.name).toBe('发送消息给 worker-1');
    expect(formatToolLabel({ kind: 'message' }, zh)).toBeUndefined();
  });

  it('aligns en-US templates and empty fallbacks with legacy_name', () => {
    const en = translatorFor('en-US');
    expect(formatToolLabel({ kind: 'run', detail_source: 'command', detail: 'cargo test' }, en)?.name).toBe(
      'Run cargo test'
    );
    expect(formatToolLabel({ kind: 'run', detail_source: 'description', detail: 'Run the test suite' }, en)?.name).toBe(
      'Run the test suite'
    );
    expect(formatToolLabel({ kind: 'run' }, en)?.name).toBe('Run command');
    expect(formatToolLabel({ kind: 'read' }, en)?.name).toBe('Read command');
    expect(formatToolLabel({ kind: 'edit' }, en)?.name).toBe('Edit command');
    expect(formatToolLabel({ kind: 'write' }, en)?.name).toBe('Write command');
    expect(formatToolLabel({ kind: 'search' }, en)?.name).toBe('Search command');
    expect(formatToolLabel({ kind: 'glob' }, en)?.name).toBe('Glob command');
    expect(formatToolLabel({ kind: 'fetch' }, en)?.name).toBe('Fetch command');
    expect(formatToolLabel({ kind: 'skill' }, en)?.name).toBe('Skill command');
    expect(formatToolLabel({ kind: 'list_files' }, en)?.name).toBe('List files command');
    expect(formatToolLabel({ kind: 'stop_task', task_id: 'b4p422pva' }, en)?.name).toBe('Stop task b4p422pva');
    expect(formatToolLabel({ kind: 'task_update', task_id: '3', status: 'completed' }, en)?.name).toBe(
      'Task 3 → completed'
    );
    expect(formatToolLabel({ kind: 'task_update', task_id: '3' }, en)?.name).toBe('Task 3');
    expect(formatToolLabel({ kind: 'message', detail: 'worker-1' }, en)?.name).toBe('Message worker-1');
    expect(formatToolLabel({ kind: 'run', detail: 'echo hi', action_count: 2 }, en)?.name).toBe(
      'Run echo hi · 2 actions'
    );
  });

  it('renders description-sourced run/monitor and agent/task_create as bare model text in every locale', () => {
    for (const locale of ['en-US', 'zh-CN', 'ja-JP', 'ru-RU']) {
      const t = translatorFor(locale);
      expect(formatToolLabel({ kind: 'run', detail: 'Inspect config', detail_source: 'description' }, t)?.name).toBe(
        'Inspect config'
      );
      expect(formatToolLabel({ kind: 'monitor', detail: 'Watch build', detail_source: 'description' }, t)?.name).toBe(
        'Watch build'
      );
      expect(formatToolLabel({ kind: 'agent', detail: 'investigate the crash' }, t)?.name).toBe(
        'investigate the crash'
      );
      expect(formatToolLabel({ kind: 'task_create', detail: 'Audit config' }, t)?.name).toBe('Audit config');
    }
    const en = translatorFor('en-US');
    expect(formatToolLabel({ kind: 'run', detail: 'Run the test suite', detail_source: 'description' }, en)?.name).toBe(
      'Run the test suite'
    );
    const zh = translatorFor('zh-CN');
    expect(formatToolLabel({ kind: 'run', detail: 'Inspect config', detail_source: 'description' }, zh)?.name).toBe(
      'Inspect config'
    );
  });

  it('falls back to legacy (undefined) for empty detail on agent/task_create/message/stop_task', () => {
    const en = translatorFor('en-US');
    expect(formatToolLabel({ kind: 'agent' }, en)).toBeUndefined();
    expect(formatToolLabel({ kind: 'agent', detail: '   ' }, en)).toBeUndefined();
    expect(formatToolLabel({ kind: 'task_create' }, en)).toBeUndefined();
    expect(formatToolLabel({ kind: 'message' }, en)).toBeUndefined();
    expect(formatToolLabel({ kind: 'stop_task' }, en)).toBeUndefined();
    expect(formatToolLabel({ kind: 'stop_task', detail: 'ignored-detail' }, en)).toBeUndefined();
  });

  it('treats monitor like run (command template, runEmpty fallback) in every locale', () => {
    const en = translatorFor('en-US');
    const zh = translatorFor('zh-CN');
    expect(formatToolLabel({ kind: 'monitor', detail: 'build', detail_source: 'command' }, en)?.name).toBe('Run build');
    expect(formatToolLabel({ kind: 'monitor', detail: 'build', detail_source: 'command' }, zh)?.name).toBe(
      '执行 build'
    );
    expect(formatToolLabel({ kind: 'monitor' }, en)?.name).toBe('Run command');
    expect(formatToolLabel({ kind: 'monitor' }, zh)?.name).toBe('执行命令');
  });

  it('keeps model text verbatim as data', () => {
    const zh = translatorFor('zh-CN');
    expect(formatToolLabel({ kind: 'read', detail: 'README.md' }, zh)?.name).toBe('读取 README.md');
    expect(formatToolLabel({ kind: 'search', detail: 'TODO: 待办' }, zh)?.name).toBe('搜索 TODO: 待办');
  });

  it('maps known task_update statuses and falls back to raw status', () => {
    const zh = translatorFor('zh-CN');
    expect(formatToolLabel({ kind: 'task_update', task_id: '1', status: 'pending' }, zh)?.name).toBe('任务 1 → 待处理');
    expect(formatToolLabel({ kind: 'task_update', task_id: '1', status: 'in_progress' }, zh)?.name).toBe(
      '任务 1 → 进行中'
    );
    expect(formatToolLabel({ kind: 'task_update', task_id: '1', status: 'blocked' }, zh)?.name).toBe(
      '任务 1 → blocked'
    );
  });

  it('appends localized action count for multi-action labels', () => {
    const en = translatorFor('en-US');
    const zh = translatorFor('zh-CN');
    expect(formatToolLabel({ kind: 'run', detail: 'echo hi', action_count: 2 }, en)?.name).toBe(
      'Run echo hi · 2 actions'
    );
    expect(formatToolLabel({ kind: 'run', detail: 'echo hi', action_count: 2 }, zh)?.name).toBe(
      '执行 echo hi · 2 个动作'
    );
    expect(formatToolLabel({ kind: 'run', detail: 'echo hi', action_count: 1 }, en)?.name).toBe('Run echo hi');
  });

  it('renders subagent dispatch labels in all three shapes (REQ-035 G1)', () => {
    const en = translatorFor('en-US');
    const zh = translatorFor('zh-CN');
    expect(formatToolLabel({ kind: 'subagent' }, en)?.name).toBe('subagent');
    expect(formatToolLabel({ kind: 'subagent' }, zh)?.name).toBe('子代理');
    expect(formatToolLabel({ kind: 'subagent', detail: 'File Counter' }, en)?.name).toBe('subagent: File Counter');
    expect(formatToolLabel({ kind: 'subagent', detail: 'File Counter' }, zh)?.name).toBe('子代理：File Counter');
    expect(formatToolLabel({ kind: 'subagent', subagent_count: 2 }, en)?.name).toBe('2 subagents');
    expect(formatToolLabel({ kind: 'subagent', subagent_count: 2 }, zh)?.name).toBe('2 个子代理');

    // A batch count (>=2) wins over detail; single/invalid counts fall back to detail or the bare word.
    expect(formatToolLabel({ kind: 'subagent', subagent_count: 2, detail: 'File Counter' }, en)?.name).toBe(
      '2 subagents'
    );
    expect(formatToolLabel({ kind: 'subagent', subagent_count: 1, detail: 'Solo' }, en)?.name).toBe('subagent: Solo');
    expect(formatToolLabel({ kind: 'subagent', subagent_count: 1 }, en)?.name).toBe('subagent');
    expect(formatToolLabel({ kind: 'subagent', subagent_count: Number.NaN }, en)?.name).toBe('subagent');
    expect(formatToolLabel({ kind: 'subagent', detail: '  ' }, en)?.name).toBe('subagent');
    expect(formatToolLabel({ kind: 'subagent', subagent_count: 2, action_count: 3 }, en)?.name).toBe(
      '2 subagents · 3 actions'
    );
  });

  it('returns undefined for raw/unknown/missing labels so callers use legacy', () => {
    const en = translatorFor('en-US');
    expect(formatToolLabel(undefined, en)).toBeUndefined();
    expect(formatToolLabel({ kind: 'raw', detail: 'mcp__foo' }, en)).toBeUndefined();
    expect(formatToolLabel({ kind: 'future_kind', detail: 'x' }, en)).toBeUndefined();
    expect(formatToolLabel({ kind: 'task_update' }, en)).toBeUndefined();
  });

  it.each(Object.keys(LOCALES))('%s defines all label keys as non-empty translations', (locale) => {
    const messages = LOCALES[locale];
    for (const key of [
      'label.run',
      'label.runEmpty',
      'label.read',
      'label.readEmpty',
      'label.edit',
      'label.editEmpty',
      'label.write',
      'label.writeEmpty',
      'label.search',
      'label.searchEmpty',
      'label.glob',
      'label.globEmpty',
      'label.fetch',
      'label.fetchEmpty',
      'label.skill',
      'label.skillEmpty',
      'label.listFiles',
      'label.listFilesEmpty',
      'label.agent',
      'label.agentEmpty',
      'label.taskCreate',
      'label.taskCreateEmpty',
      'label.taskUpdate',
      'label.taskId',
      'label.stopTask',
      'label.stopTaskEmpty',
      'label.message',
      'label.messageEmpty',
      'label.messageTo',
      'label.monitor',
      'label.monitorEmpty',
      'label.subagent',
      'label.subagentWithLabel',
      'label.subagentCount',
      'label.actionCount',
      'label.status.completed',
      'label.status.in_progress',
      'label.status.pending',
    ]) {
      const value = readKey(messages, `toolSteps.${key}`);
      expect(value, `${locale}.toolSteps.${key}`).toBeTypeOf('string');
      expect((value as string).trim().length, `${locale}.toolSteps.${key}`).toBeGreaterThan(0);
      expect(value, `${locale}.toolSteps.${key}`).not.toContain('{{missing');
    }
  });
});

describe('formatToolProgress note (BUG-210)', () => {
  it('appends note after the clock only when non-empty', () => {
    const en = translatorFor('en-US');
    const progress = {
      kind: 'background_task',
      task_kind: 'bg_task',
      task_id: 'b123',
      description: 'npm run dev',
      elapsed_ms: 5000,
    };
    expect(formatToolProgress({ ...progress, note: 'exit 0' }, en)?.description).toBe(
      'npm run dev · bg task b123 · 00:05 · exit 0'
    );
    expect(formatToolProgress({ ...progress, note: '' }, en)?.description).toBe('npm run dev · bg task b123 · 00:05');
    expect(formatToolProgress(progress, en)?.description).toBe('npm run dev · bg task b123 · 00:05');
  });
});
