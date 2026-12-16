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
      'truncated',
      'blockedHint',
      'running',
      'failed',
      'stopped',
      'denied',
      'blocked',
    ];
    for (const key of required) expect(referenceKeys).toContain(key);
  });

  it('all 13 locales carry the same non-empty turnActivity key set', () => {
    for (const locale of LOCALES) {
      const data = readJson(locale, 'conversation') as { turnActivity?: Record<string, string> };
      expect(data.turnActivity, locale).toBeDefined();
      const keys = Object.keys(data.turnActivity ?? {}).toSorted();
      expect(keys, locale).toEqual(referenceKeys);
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
