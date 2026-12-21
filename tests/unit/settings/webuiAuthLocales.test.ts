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

const NEW_WEBUI_KEYS = [
  'changeUsername',
  'currentUsername',
  'usernameChangeReloginNotice',
  'usernameSameAsCurrent',
  'usernameTaken',
  'usernameInvalid',
  'tooManyAttempts',
  'csrfError',
  'externalAccountUnsupported',
  'sessionExpired',
  'usernameChangedReloginTitle',
  'usernameChangedReloginDesc',
  'goToLogin',
  'qrGenerate',
  'qrAuthHint',
  'qrConfirmPasswordTitle',
  'qrConfirmPasswordDesc',
  'qrConfirmSubmit',
  'qrAuthValidityHint',
  'qrExpiresIn',
  'qrExpired',
  'qrExpiredDesc',
  'qrRegenerate',
];

const placeholders = (value: string): string[] => [...value.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).toSorted();

describe('WebUI auth i18n keys', () => {
  it('all 13 locales define the 23 settings keys and login.reloginNotice as non-empty strings', () => {
    expect(LOCALES).toHaveLength(13);
    for (const locale of LOCALES) {
      const settings = readJson(locale, 'settings');
      for (const key of NEW_WEBUI_KEYS) {
        const value = settings[`webui.${key}`];
        expect(typeof value, `${locale}:webui.${key}`).toBe('string');
        expect((value as string).trim().length, `${locale}:webui.${key}`).toBeGreaterThan(0);
      }
      const login = readJson(locale, 'login');
      expect(typeof login.reloginNotice, `${locale}:login.reloginNotice`).toBe('string');
      expect((login.reloginNotice as string).trim().length, `${locale}:login.reloginNotice`).toBeGreaterThan(0);
    }
  });

  it('keeps placeholders consistent with en-US', () => {
    const en = readJson('en-US', 'settings');
    const allowedPlaceholders: Record<string, string[]> = {
      'webui.usernameChangedReloginDesc': ['username'],
      'webui.qrExpiresIn': ['time'],
    };
    for (const key of NEW_WEBUI_KEYS) {
      const fullKey = `webui.${key}`;
      const expected = placeholders(en[fullKey] as string);
      expect(expected, `en-US:${fullKey}`).toEqual(allowedPlaceholders[fullKey] ?? []);
      for (const locale of LOCALES) {
        const settings = readJson(locale, 'settings');
        expect(placeholders(settings[fullKey] as string), `${locale}:${fullKey}`).toEqual(expected);
      }
    }
  });

  it('login.reloginNotice has no placeholders in any locale', () => {
    for (const locale of LOCALES) {
      expect(placeholders(readJson(locale, 'login').reloginNotice as string), locale).toEqual([]);
    }
  });
});
