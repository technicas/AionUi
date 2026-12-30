/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const LOCALES = [
  'zh-CN',
  'en-US',
  'ja-JP',
  'zh-TW',
  'ko-KR',
  'tr-TR',
  'ru-RU',
  'uk-UA',
  'pt-BR',
  'de-DE',
  'es-ES',
  'fr-FR',
  'fa-IR',
];

const LOCALES_DIR = path.resolve(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');

const readJson = (locale: string, moduleName: string): Record<string, unknown> =>
  JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, `${moduleName}.json`), 'utf-8'));

const flattenKeys = (value: unknown, prefix = ''): string[] => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }
  const keys: string[] = [];
  for (const [key, child] of Object.entries(value)) {
    keys.push(...flattenKeys(child, prefix ? `${prefix}.${key}` : key));
  }
  return keys;
};

const collectStrings = (value: unknown, prefix = ''): Array<[string, string]> => {
  if (typeof value === 'string') return [[prefix, value]];
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([key, child]) => collectStrings(child, prefix ? `${prefix}.${key}` : key));
};

describe('turnActivity i18n keys', () => {
  const reference = readJson('en-US', 'conversation') as { turnActivity: Record<string, string> };
  const referenceKeys = Object.keys(reference.turnActivity).toSorted();

  it('en-US has the base turnActivity keys', () => {
    const required = [
      'working',
      'thinking',
      'thinkingParallel',
      'waitingApproval',
      'workedFor',
      'completedSteps',
      'expand',
      'collapse',
      'showDetails',
      'hideDetails',
      'newSteps',
      'showEarlier',
      'showingSteps',
      'truncated',
      'blockedHint',
      'running',
      'failed',
      'stopped',
      'denied',
      'blocked',
      'noStepsYet',
    ];
    for (const key of required) expect(referenceKeys).toContain(key);
  });

  it('all 13 locales carry the same non-empty turnActivity key set', () => {
    for (const locale of LOCALES) {
      const data = readJson(locale, 'conversation') as { turnActivity?: Record<string, string> };
      expect(data.turnActivity, locale).toBeDefined();
      const keys = Object.keys(data.turnActivity ?? {}).toSorted();
      const baseKeys = keys.filter((key) => !/_(one|few|many|other)$/.test(key));
      const referenceBaseKeys = referenceKeys.filter((key) => !/_(one|few|many|other)$/.test(key));
      expect(baseKeys, locale).toEqual(referenceBaseKeys);
      for (const [key, value] of collectStrings(data.turnActivity)) {
        expect(value.trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('all 13 locales carry the settings display-mode keys', () => {
    const required = [
      'sessionDisplayMode',
      'sessionDisplayModeDesc',
      'sessionDisplayModeClassic',
      'sessionDisplayModeActivity',
    ];
    for (const locale of LOCALES) {
      const data = readJson(locale, 'settings');
      for (const key of required) {
        expect(typeof data[key], `${locale}:${key}`).toBe('string');
        expect((data[key] as string).trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('keeps conversation key sets uniform across locales for turnActivity', () => {
    const referenceAll = flattenKeys(readJson('en-US', 'conversation')).toSorted();
    for (const locale of LOCALES) {
      const keys = flattenKeys(readJson(locale, 'conversation'));
      for (const key of referenceAll) {
        if (key.startsWith('turnActivity.')) {
          expect(keys, locale).toContain(key);
        }
      }
    }
  });

  it('defines showEarlier plural forms following the subagent precedent', () => {
    const en = readTurnActivity('en-US');
    const zh = readTurnActivity('zh-CN');
    expect(en.showEarlier).toBe('Show {{count}} earlier steps');
    expect(en.showEarlier_one).toBe('Show {{count}} earlier step');
    expect(en.showEarlier_other).toBe('Show {{count}} earlier steps');
    expect(zh.showEarlier).toBe('显示更早的 {{count}} 个步骤');
    for (const locale of LOCALES) {
      const ta = readTurnActivity(locale);
      for (const key of ['showEarlier', 'showEarlier_one', 'showEarlier_other']) {
        expect(typeof ta[key], `${locale}:${key}`).toBe('string');
        expect((ta[key] ?? '').trim().length, `${locale}:${key}`).toBeGreaterThan(0);
        expect(ta[key] ?? '', `${locale}:${key}`).toContain('{{count}}');
        expect(ta[key], `${locale}:${key}`).not.toBe(key);
      }
      const hasFewMany = locale === 'ru-RU' || locale === 'uk-UA';
      for (const suffix of ['_few', '_many'] as const) {
        const key = `showEarlier${suffix}`;
        if (hasFewMany) {
          expect(typeof ta[key], `${locale}:${key}`).toBe('string');
          expect((ta[key] ?? '').trim().length, `${locale}:${key}`).toBeGreaterThan(0);
          expect(ta[key] ?? '', `${locale}:${key}`).toContain('{{count}}');
        } else {
          expect(ta[key], `${locale}:${key}`).toBeUndefined();
        }
      }
    }
  });

  it('defines showingSteps with the shown/total placeholders in every locale', () => {
    expect(readTurnActivity('en-US').showingSteps).toBe('Showing {{shown}} of {{total}} steps');
    expect(readTurnActivity('zh-CN').showingSteps).toBe('已显示 {{shown}} / {{total}} 个步骤');
    for (const locale of LOCALES) {
      const value = readTurnActivity(locale).showingSteps;
      expect(typeof value, `${locale}:showingSteps`).toBe('string');
      expect((value ?? '').trim().length, `${locale}:showingSteps`).toBeGreaterThan(0);
      expect(value, `${locale}:showingSteps`).not.toBe('showingSteps');
      const placeholders = [...(value ?? '').matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).toSorted();
      expect(placeholders, `${locale}:showingSteps`).toEqual(['shown', 'total']);
    }
  });
});

describe('turnActivity translation coverage (stage 2)', () => {
  it('each non-English locale has real translations instead of English placeholders', () => {
    const en = readJson('en-US', 'conversation') as { turnActivity: Record<string, string> };
    const enSettings = readJson('en-US', 'settings') as Record<string, string>;
    for (const locale of LOCALES) {
      if (locale === 'en-US') continue;
      const data = readJson(locale, 'conversation') as { turnActivity: Record<string, string> };
      expect(data.turnActivity.working, `${locale}:working`).not.toBe(en.turnActivity.working);
      expect(data.turnActivity.waitingApproval, `${locale}:waitingApproval`).not.toBe(en.turnActivity.waitingApproval);
      const settings = readJson(locale, 'settings');
      expect(settings.sessionDisplayMode, `${locale}:sessionDisplayMode`).not.toBe(enSettings.sessionDisplayMode);
      expect(settings.sessionDisplayModeClassic, `${locale}:classic`).not.toBe(enSettings.sessionDisplayModeClassic);
      expect(settings.sessionDisplayModeActivity, `${locale}:activity`).not.toBe(enSettings.sessionDisplayModeActivity);
    }
  });

  it('preserves interpolation placeholders in every locale', () => {
    const en = readJson('en-US', 'conversation') as { turnActivity: Record<string, string> };
    const placeholderKeys = Object.entries(en.turnActivity).filter(([, value]) => /\{\{\w+\}\}/.test(value));
    expect(placeholderKeys.length).toBeGreaterThan(0);
    for (const locale of LOCALES) {
      const data = readJson(locale, 'conversation') as { turnActivity: Record<string, string> };
      for (const [key, enValue] of placeholderKeys) {
        const expected = [...enValue.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).toSorted();
        const actual = [...(data.turnActivity[key] ?? '').matchAll(/\{\{(\w+)\}\}/g)]
          .map((match) => match[1])
          .toSorted();
        expect(actual, `${locale}:${key}`).toEqual(expected);
      }
    }
  });
});

const readTurnActivity = (locale: string): Record<string, string> =>
  (readJson(locale, 'conversation') as { turnActivity: Record<string, string> }).turnActivity;

describe('subagent i18n keys (P5-1077)', () => {
  const BASE_KEYS = [
    'subagentStatusRunning',
    'subagentStatusCompleted',
    'subagentStatusFailed',
    'subagentStatusInterrupted',
    'subagentStatusClosed',
    'subagentTurns',
    'subagentTokens',
    'subagentTokensFull',
    'subagentSteps',
    'subagentStepsAria',
    'subagentStepsMore',
    'subagentStepsShowLess',
    'subagentStepsOmitted',
    'subagentStepAria',
    'subagentResult',
    'subagentError',
    'subagentCopyResult',
    'subagentCopyError',
    'subagentUnseenDone',
    'subagentUnseenFailed',
    'subagentUnseenAria',
    'subagentAnnounceCompleted',
    'subagentAnnounceFailed',
    'subagentAnnounceInterrupted',
    'subagentAnnounceClosed',
  ];
  const PLURAL_KEYS = ['subagentTurns', 'subagentStepsMore', 'subagentStepsOmitted'];
  const PLACEHOLDERS: Record<string, string[]> = {
    subagentTurns: ['count'],
    subagentTokens: ['input', 'output'],
    subagentTokensFull: ['input', 'output'],
    subagentStepsAria: ['name'],
    subagentStepsMore: ['count'],
    subagentStepsOmitted: ['count'],
    subagentStepAria: ['tool', 'status'],
    subagentAnnounceCompleted: ['name'],
    subagentAnnounceFailed: ['name'],
    subagentAnnounceInterrupted: ['name'],
    subagentAnnounceClosed: ['name'],
  };

  it('includes all 25 base keys in every locale with non-empty values', () => {
    for (const locale of LOCALES) {
      const ta = readTurnActivity(locale);
      for (const key of BASE_KEYS) {
        expect(typeof ta[key], `${locale}:${key}`).toBe('string');
        expect(ta[key].trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('includes plural forms: _one/_other everywhere, _few/_many for ru-RU and uk-UA', () => {
    for (const locale of LOCALES) {
      const ta = readTurnActivity(locale);
      const hasFewMany = locale === 'ru-RU' || locale === 'uk-UA';
      for (const key of PLURAL_KEYS) {
        for (const suffix of ['_one', '_other']) {
          expect(typeof ta[`${key}${suffix}`], `${locale}:${key}${suffix}`).toBe('string');
          expect(ta[`${key}${suffix}`].trim().length, `${locale}:${key}${suffix}`).toBeGreaterThan(0);
        }
        if (hasFewMany) {
          for (const suffix of ['_few', '_many']) {
            expect(typeof ta[`${key}${suffix}`], `${locale}:${key}${suffix}`).toBe('string');
            expect(ta[`${key}${suffix}`].trim().length, `${locale}:${key}${suffix}`).toBeGreaterThan(0);
          }
        } else {
          expect(ta[`${key}_few`], `${locale}:${key}_few`).toBeUndefined();
          expect(ta[`${key}_many`], `${locale}:${key}_many`).toBeUndefined();
        }
      }
    }
  });

  it('keeps placeholder sets identical to en-US across all locales and plural forms', () => {
    const reference = readTurnActivity('en-US');
    for (const locale of LOCALES) {
      const ta = readTurnActivity(locale);
      for (const [key, expectedNames] of Object.entries(PLACEHOLDERS)) {
        const keys = [`${key}`, ...(PLURAL_KEYS.includes(key) ? ['_one', '_other', '_few', '_many'] : [])];
        for (const candidate of keys) {
          const referenceValue = reference[candidate] ?? reference[key];
          if (referenceValue === undefined) continue;
          const value = ta[candidate] ?? ta[key] ?? '';
          if (candidate.endsWith('_few') || candidate.endsWith('_many')) {
            if (ta[candidate] === undefined) continue;
          }
          const actual = [...value.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).toSorted();
          expect(actual, `${locale}:${candidate}`).toEqual(expectedNames.toSorted());
        }
      }
      for (const [key, value] of Object.entries(ta)) {
        if (!key.startsWith('subagent')) continue;
        const baseKey = key.replace(/_(one|few|many|other)$/, '');
        if (!(baseKey in PLACEHOLDERS)) {
          expect(value, `${locale}:${key}`).not.toMatch(/\{\{\w+\}\}/);
        }
      }
    }
  });

  it('defines the subagent type labels in all 13 locales (P5-1294/P5-1302)', () => {
    const zh = readJson('zh-CN', 'conversation') as { turnActivity: Record<string, string> };
    const en = readJson('en-US', 'conversation') as { turnActivity: Record<string, string> };
    for (const locale of LOCALES) {
      const ta = (readJson(locale, 'conversation') as { turnActivity?: Record<string, string> }).turnActivity ?? {};
      for (const key of ['subagentTypeExplore', 'subagentTypeVerifier', 'subagentTypeFork']) {
        expect(ta[key], `${locale}.${key}`).toBeTypeOf('string');
        expect((ta[key] ?? '').trim().length, `${locale}.${key}`).toBeGreaterThan(0);
        expect(ta[key], `${locale}.${key}`).not.toBe(key);
      }
      expect(ta.subagentTypeGeneral, `${locale}.subagentTypeGeneral`).toBeUndefined();
    }
    expect(zh.turnActivity.subagentTypeExplore).toBe('探索');
    expect(zh.turnActivity.subagentTypeVerifier).toBe('验证');
    expect(zh.turnActivity.subagentTypeFork).toBe('Fork');
    expect(en.turnActivity.subagentTypeExplore).toBe('Explore');
    expect(en.turnActivity.subagentTypeVerifier).toBe('Verifier');
    expect(en.turnActivity.subagentTypeFork).toBe('Fork');
  });
});
