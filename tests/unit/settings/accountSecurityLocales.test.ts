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

const NEW_SETTINGS_KEYS = [
  'account',
  'groupAccount',
  'accountDesc',
  'accountUsernameDesc',
  'accountPassword',
  'accountPasswordDesc',
  'webui.passwordChangedReloginTitle',
  'webui.passwordChangedReloginDesc',
];

const placeholders = (value: string): string[] => [...value.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);

describe('Account security i18n keys', () => {
  it('all 13 locales define the 8 settings keys and login.passwordReloginNotice', () => {
    expect(LOCALES).toHaveLength(13);
    for (const locale of LOCALES) {
      const settings = readJson(locale, 'settings');
      for (const key of NEW_SETTINGS_KEYS) {
        const value = settings[key];
        expect(typeof value, `${locale}:${key}`).toBe('string');
        expect((value as string).trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
      const login = readJson(locale, 'login');
      expect(typeof login.passwordReloginNotice, `${locale}:login.passwordReloginNotice`).toBe('string');
      expect((login.passwordReloginNotice as string).trim().length, locale).toBeGreaterThan(0);
    }
  });

  it('new keys carry no placeholders', () => {
    for (const locale of LOCALES) {
      const settings = readJson(locale, 'settings');
      for (const key of NEW_SETTINGS_KEYS) {
        expect(placeholders(settings[key] as string), `${locale}:${key}`).toEqual([]);
      }
      expect(placeholders(readJson(locale, 'login').passwordReloginNotice as string), locale).toEqual([]);
    }
  });
});
