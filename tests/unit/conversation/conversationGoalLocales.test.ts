import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const LOCALES = [
  'zh-CN',
  'zh-TW',
  'en-US',
  'de-DE',
  'fr-FR',
  'es-ES',
  'pt-BR',
  'ja-JP',
  'ko-KR',
  'ru-RU',
  'uk-UA',
  'tr-TR',
  'fa-IR',
];

const LOCALES_DIR = path.resolve(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');

type GoalMessages = Record<string, string>;

const readGoal = (locale: string): GoalMessages => {
  const json = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, 'conversation.json'), 'utf-8')) as {
    goal?: GoalMessages;
  };
  return json.goal ?? {};
};

const placeholders = (value: string) => (value.match(/\{\{\w+\}\}/g) ?? []).toSorted();

describe('conversation Goal i18n keys (P5-1215 §10)', () => {
  const reference = readGoal('en-US');
  const referenceKeys = Object.keys(reference).toSorted();

  it('defines exactly 50 goal keys in en-US', () => {
    expect(referenceKeys).toHaveLength(50);
    expect(referenceKeys).toContain('entry');
    expect(referenceKeys).toContain('budgetSummary');
    expect(referenceKeys).toContain('unitMinute');
  });

  it('all 13 locales carry the same non-empty goal key set', () => {
    for (const locale of LOCALES) {
      const goal = readGoal(locale);
      expect(Object.keys(goal).toSorted(), locale).toEqual(referenceKeys);
      for (const [key, value] of Object.entries(goal)) {
        expect(value.trim().length, `${locale}.${key}`).toBeGreaterThan(0);
        expect(value, `${locale}.${key}`).not.toBe(key);
      }
    }
  });

  it('zh-CN and en-US use the finalized wording', () => {
    const zh = readGoal('zh-CN');
    const en = readGoal('en-US');
    expect(zh.entry).toBe('设定目标');
    expect(zh.entryExisting).toBe('目标');
    expect(zh.viewGoal).toBe('查看目标');
    expect(zh.pillActive).toBe('目标进行中 · 第 {{current}}/{{max}} 轮');
    expect(zh.collapse).toBe('收起目标提示（仍可从「目标」入口查看）');
    expect(zh.stopTooltip).toBe('停止自动续跑；当前回合会继续完成');
    expect(zh.deleteConfirmTitle).toBe('删除目标？');
    expect(zh.stoppedMaxTurns).toBe('目标已停止：已达到最大轮次（{{max}} 轮）');
    expect(zh.createNote).toContain('最多 {{maxTurns}} 轮、最长 {{duration}}、连续 {{maxNoProgress}} 轮无进展');
    expect(zh.errorUnsupported).toBe('该会话不支持目标（仅普通单聊会话可用）');
    expect(zh.budgetSummary).toBe(
      '预算：最多 {{maxTurns}} 轮 · 最长 {{duration}} · 连续无进展上限 {{maxNoProgress}} 轮'
    );
    expect(zh.unitHour).toBe('小时');
    expect(zh.unitMinute).toBe('分');

    expect(en.entry).toBe('Set goal');
    expect(en.pillActive).toBe('Goal running · turn {{current}}/{{max}}');
    expect(en.collapse).toBe('Collapse goal notice (still available from the Goal entry)');
    expect(en.deleteConfirmHint).toBe('The goal text, done criteria and budget progress will be cleared.');
    expect(en.stoppedNoProgress).toBe('Goal stopped: {{max}} turns in a row without progress');
    expect(en.errorInvalidState).toBe('The goal state has changed. Refresh and try again.');
    expect(en.budgetTimeRemaining).toBe('{{time}} left (time limit {{duration}}; stops when it runs out)');
    expect(en.unitHour).toBe('h');
    expect(en.unitMinute).toBe('m');
  });

  it('keeps interpolation placeholders aligned with en-US in every locale', () => {
    for (const locale of LOCALES) {
      const goal = readGoal(locale);
      for (const [key, enValue] of Object.entries(reference)) {
        expect(placeholders(goal[key] ?? ''), `${locale}.${key}`).toEqual(placeholders(enValue));
      }
    }
  });

  it('non-English locales translate the entry/paused/stopped labels instead of copying English', () => {
    const en = readGoal('en-US');
    for (const locale of LOCALES) {
      if (locale === 'en-US') continue;
      const goal = readGoal(locale);
      expect(goal.entry, `${locale}.entry`).not.toBe(en.entry);
      expect(goal.paused, `${locale}.paused`).not.toBe(en.paused);
      expect(goal.stoppedGeneric, `${locale}.stoppedGeneric`).not.toBe(en.stoppedGeneric);
    }
  });
});
