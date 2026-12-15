/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import deDE from '@/renderer/services/i18n/locales/de-DE/preview.json';
import enUS from '@/renderer/services/i18n/locales/en-US/preview.json';
import esES from '@/renderer/services/i18n/locales/es-ES/preview.json';
import faIR from '@/renderer/services/i18n/locales/fa-IR/preview.json';
import frFR from '@/renderer/services/i18n/locales/fr-FR/preview.json';
import jaJP from '@/renderer/services/i18n/locales/ja-JP/preview.json';
import koKR from '@/renderer/services/i18n/locales/ko-KR/preview.json';
import ptBR from '@/renderer/services/i18n/locales/pt-BR/preview.json';
import ruRU from '@/renderer/services/i18n/locales/ru-RU/preview.json';
import trTR from '@/renderer/services/i18n/locales/tr-TR/preview.json';
import ukUA from '@/renderer/services/i18n/locales/uk-UA/preview.json';
import zhCN from '@/renderer/services/i18n/locales/zh-CN/preview.json';
import zhTW from '@/renderer/services/i18n/locales/zh-TW/preview.json';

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

const KEYS = ['errors.unsupportedEncoding', 'encoding.saveUnmappable', 'encoding.badgeHint'] as const;

const readKey = (messages: Record<string, unknown>, key: string): unknown => {
  let cursor: unknown = messages;
  for (const part of key.split('.')) {
    if (typeof cursor !== 'object' || cursor === null) return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
};

describe('preview encoding i18n keys (BUG-151)', () => {
  it.each(Object.keys(LOCALES))('%s has all three keys as non-empty strings', (locale) => {
    const messages = LOCALES[locale];
    for (const key of KEYS) {
      const value = readKey(messages, key);
      expect(typeof value, `${locale} ${key}`).toBe('string');
      expect((value as string).trim().length, `${locale} ${key} empty`).toBeGreaterThan(0);
    }
  });

  it('interpolates the encoding placeholder in the save error for every locale', () => {
    for (const locale of Object.keys(LOCALES)) {
      expect(readKey(LOCALES[locale], 'encoding.saveUnmappable'), locale).toContain('{{encoding}}');
    }
  });
});
