/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import deDE from '@/renderer/services/i18n/locales/de-DE/team.json';
import enUS from '@/renderer/services/i18n/locales/en-US/team.json';
import esES from '@/renderer/services/i18n/locales/es-ES/team.json';
import faIR from '@/renderer/services/i18n/locales/fa-IR/team.json';
import frFR from '@/renderer/services/i18n/locales/fr-FR/team.json';
import jaJP from '@/renderer/services/i18n/locales/ja-JP/team.json';
import koKR from '@/renderer/services/i18n/locales/ko-KR/team.json';
import ptBR from '@/renderer/services/i18n/locales/pt-BR/team.json';
import ruRU from '@/renderer/services/i18n/locales/ru-RU/team.json';
import trTR from '@/renderer/services/i18n/locales/tr-TR/team.json';
import ukUA from '@/renderer/services/i18n/locales/uk-UA/team.json';
import zhCN from '@/renderer/services/i18n/locales/zh-CN/team.json';
import zhTW from '@/renderer/services/i18n/locales/zh-TW/team.json';

const TEAM_LOCALES: Record<string, Record<string, unknown>> = {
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

const LEADER_KEYS = [
  'setLeader',
  'setLeaderBusy',
  'setLeaderAlreadyLeader',
  'setLeaderSuccess',
  'setLeaderFailed',
  'setLeaderWarmingUp',
] as const;

describe('team leader i18n keys', () => {
  it.each(Object.keys(TEAM_LOCALES))('%s defines all setLeader keys as non-empty translations', (locale) => {
    const messages = TEAM_LOCALES[locale];
    for (const key of LEADER_KEYS) {
      expect(messages[key], `${locale}.${key}`).toBeTypeOf('string');
      expect((messages[key] as string).trim().length, `${locale}.${key}`).toBeGreaterThan(0);
      expect(messages[key], `${locale}.${key}`).not.toBe(key);
    }
  });

  it('has the same leader key set across all supported locales', () => {
    const reference = LEADER_KEYS.filter((key) => key in enUS);
    for (const [locale, messages] of Object.entries(TEAM_LOCALES)) {
      expect(
        LEADER_KEYS.filter((key) => key in messages),
        `${locale} key set`
      ).toEqual(reference);
    }
  });
});
