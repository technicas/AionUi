import { describe, expect, it } from 'vitest';
import deDE from '@/renderer/services/i18n/locales/de-DE/messages.json';
import enUS from '@/renderer/services/i18n/locales/en-US/messages.json';
import esES from '@/renderer/services/i18n/locales/es-ES/messages.json';
import faIR from '@/renderer/services/i18n/locales/fa-IR/messages.json';
import frFR from '@/renderer/services/i18n/locales/fr-FR/messages.json';
import jaJP from '@/renderer/services/i18n/locales/ja-JP/messages.json';
import koKR from '@/renderer/services/i18n/locales/ko-KR/messages.json';
import ptBR from '@/renderer/services/i18n/locales/pt-BR/messages.json';
import ruRU from '@/renderer/services/i18n/locales/ru-RU/messages.json';
import trTR from '@/renderer/services/i18n/locales/tr-TR/messages.json';
import ukUA from '@/renderer/services/i18n/locales/uk-UA/messages.json';
import zhCN from '@/renderer/services/i18n/locales/zh-CN/messages.json';
import zhTW from '@/renderer/services/i18n/locales/zh-TW/messages.json';

type Messages = { permission?: { subagent?: string } };

const LOCALES: Record<string, Messages> = {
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

describe('messages.permission.subagent i18n', () => {
  it('defines a non-empty interpolated label in all 13 locales', () => {
    for (const [locale, messages] of Object.entries(LOCALES)) {
      const value = messages.permission?.subagent ?? '';
      expect(value.trim().length, `${locale}.permission.subagent`).toBeGreaterThan(0);
      expect(value, `${locale}.permission.subagent`).not.toBe('messages.permission.subagent');
      expect(value, `${locale}.permission.subagent`).toContain('{{name}}');
    }
  });

  it('matches the design wording for zh-CN and en-US', () => {
    expect(zhCN.permission?.subagent).toBe('子代理 · {{name}}');
    expect(enUS.permission?.subagent).toBe('Subagent · {{name}}');
  });
});
