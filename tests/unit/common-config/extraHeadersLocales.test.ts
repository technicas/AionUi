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

const readSettings = (locale: string): Record<string, unknown> =>
  JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, 'settings.json'), 'utf-8'));

const BASE_KEYS = [
  'extraHeaders',
  'extraHeadersScope',
  'extraHeadersReservedHint',
  'extraHeadersSecurityTip',
  'extraHeadersEmpty',
  'extraHeadersAdd',
  'extraHeadersNamePlaceholder',
  'extraHeadersValuePlaceholder',
  'extraHeadersShowValue',
  'extraHeadersHideValue',
  'extraHeadersSensitiveTag',
  'extraHeadersSensitiveHint',
  'extraHeadersOverrideAuthHint',
  'extraHeadersErrNameRequired',
  'extraHeadersErrNameInvalid',
  'extraHeadersErrNameReserved',
  'extraHeadersErrNameTooLong',
  'extraHeadersErrValueRequired',
  'extraHeadersErrValueInvalid',
  'extraHeadersErrValueTooLong',
  'extraHeadersErrDuplicate',
  'extraHeadersErrTooMany',
  'extraHeadersErrFix',
  'extraHeadersCount',
  'extraHeadersUnsupported',
];

const PLACEHOLDERS: Record<string, string[]> = {
  extraHeadersErrNameReserved: ['name'],
  extraHeadersErrNameTooLong: ['max'],
  extraHeadersErrValueTooLong: ['max'],
  extraHeadersErrTooMany: ['max'],
  extraHeadersCount: ['count'],
};

const placeholders = (value: string): string[] =>
  [...value.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).toSorted();

describe('extraHeaders i18n keys (BUG-094)', () => {
  it('includes all 25 base keys with non-empty strings in every locale', () => {
    for (const locale of LOCALES) {
      const settings = readSettings(locale);
      for (const key of BASE_KEYS) {
        expect(typeof settings[key], `${locale}:${key}`).toBe('string');
        expect((settings[key] as string).trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('includes plural forms: _one/_other everywhere, _few/_many for ru-RU and uk-UA', () => {
    for (const locale of LOCALES) {
      const settings = readSettings(locale);
      for (const suffix of ['_one', '_other']) {
        const key = `extraHeadersCount${suffix}`;
        expect(typeof settings[key], `${locale}:${key}`).toBe('string');
        expect((settings[key] as string).trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
      const extra = locale === 'ru-RU' || locale === 'uk-UA';
      for (const suffix of ['_few', '_many']) {
        const key = `extraHeadersCount${suffix}`;
        if (extra) {
          expect(typeof settings[key], `${locale}:${key}`).toBe('string');
          expect((settings[key] as string).trim().length, `${locale}:${key}`).toBeGreaterThan(0);
        } else {
          expect(settings[key], `${locale}:${key}`).toBeUndefined();
        }
      }
    }
  });

  it('keeps placeholder sets identical to en-US and declares none elsewhere', () => {
    const reference = readSettings('en-US');
    for (const locale of LOCALES) {
      const settings = readSettings(locale);
      for (const [key, expected] of Object.entries(PLACEHOLDERS)) {
        const candidates =
          key === 'extraHeadersCount' ? [`${key}`, `${key}_one`, `${key}_other`, `${key}_few`, `${key}_many`] : [key];
        for (const candidate of candidates) {
          const value = settings[candidate];
          if (typeof value !== 'string') continue;
          expect(placeholders(value), `${locale}:${candidate}`).toEqual(expected);
        }
        expect(placeholders(reference[key] as string), `en-US:${key}`).toEqual(expected);
      }
      for (const [key, value] of Object.entries(settings)) {
        if (!key.startsWith('extraHeaders')) continue;
        const baseKey = key.replace(/_(one|few|many|other)$/, '');
        if (!(baseKey in PLACEHOLDERS)) {
          expect(value, `${locale}:${key}`).not.toMatch(/\{\{\w+\}\}/);
        }
      }
    }
  });

  it('keeps the extraHeaders key family complete per locale', () => {
    for (const locale of LOCALES) {
      const settings = readSettings(locale);
      const keys = Object.keys(settings).filter((key) => key.startsWith('extraHeaders'));
      expect(keys.length, locale).toBe(locale === 'ru-RU' || locale === 'uk-UA' ? 29 : 27);
    }
  });
});
