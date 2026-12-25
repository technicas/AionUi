import { describe, expect, it } from 'vitest';
import deDE from '@/renderer/services/i18n/locales/de-DE/settings.json';
import enUS from '@/renderer/services/i18n/locales/en-US/settings.json';
import esES from '@/renderer/services/i18n/locales/es-ES/settings.json';
import faIR from '@/renderer/services/i18n/locales/fa-IR/settings.json';
import frFR from '@/renderer/services/i18n/locales/fr-FR/settings.json';
import jaJP from '@/renderer/services/i18n/locales/ja-JP/settings.json';
import koKR from '@/renderer/services/i18n/locales/ko-KR/settings.json';
import ptBR from '@/renderer/services/i18n/locales/pt-BR/settings.json';
import ruRU from '@/renderer/services/i18n/locales/ru-RU/settings.json';
import trTR from '@/renderer/services/i18n/locales/tr-TR/settings.json';
import ukUA from '@/renderer/services/i18n/locales/uk-UA/settings.json';
import zhCN from '@/renderer/services/i18n/locales/zh-CN/settings.json';
import zhTW from '@/renderer/services/i18n/locales/zh-TW/settings.json';

type SettingsMessages = Record<string, string>;

const LOCALES: Record<string, SettingsMessages> = {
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

const KEYS = [
  'contentWidth',
  'contentWidthDesc',
  'contentWidthNarrow',
  'contentWidthMedium',
  'contentWidthWide',
  'contentWidthFull',
] as const;

describe('conversation content width i18n keys (P5-1467)', () => {
  it.each(Object.keys(LOCALES))('%s defines the six keys as non-empty translations', (locale) => {
    const messages = LOCALES[locale];
    for (const key of KEYS) {
      const value = messages[key];
      expect(value, `${locale}.${key}`).toBeTypeOf('string');
      expect((value as string).trim().length, `${locale}.${key}`).toBeGreaterThan(0);
      expect(value, `${locale}.${key}`).not.toBe(key);
    }
  });

  it('defines exactly the six contentWidth keys in the English reference and all locales', () => {
    expect(
      Object.keys(enUS)
        .filter((key) => key.startsWith('contentWidth'))
        .toSorted()
    ).toEqual([...KEYS].toSorted());
    for (const [locale, messages] of Object.entries(LOCALES)) {
      for (const key of KEYS) {
        expect(Object.hasOwn(messages, key), `${locale}.${key}`).toBe(true);
      }
    }
  });

  it('removes every legacy teamContentWidth key from all locales', () => {
    for (const [locale, messages] of Object.entries(LOCALES)) {
      expect(
        Object.keys(messages).filter((key) => key.startsWith('teamContentWidth')),
        locale
      ).toEqual([]);
    }
  });

  it('keeps the four option labels distinct in every locale', () => {
    for (const [locale, messages] of Object.entries(LOCALES)) {
      const options = [
        messages.contentWidthNarrow,
        messages.contentWidthMedium,
        messages.contentWidthWide,
        messages.contentWidthFull,
      ];
      expect(new Set(options).size, `${locale} option labels`).toBe(4);
    }
  });

  it('marks medium as the default in zh-CN and en-US and keeps the design copy', () => {
    expect(zhCN.contentWidth).toBe('会话内容宽度');
    expect(zhCN.contentWidthNarrow).toBe('窄');
    expect(zhCN.contentWidthMedium).toContain('默认');
    expect(zhCN.contentWidthWide).toBe('宽');
    expect(zhCN.contentWidthFull).toBe('满宽');
    expect(zhCN.contentWidthDesc).toContain('单聊与团队单聊视图');
    expect(zhCN.contentWidthDesc).toContain('窄 720 / 中 960 / 宽 1200 px');
    expect(zhCN.contentWidthDesc).not.toContain('所有会话');
    expect(zhCN.contentWidthDesc).not.toContain('并行');
    expect(enUS.contentWidth).toBe('Conversation content width');
    expect(enUS.contentWidthMedium).toContain('(default)');
    expect(enUS.contentWidthFull).toBe('Full width');
    expect(enUS.contentWidthDesc).toContain('single chats and the team single-chat view');
    expect(enUS.contentWidthDesc).toContain('Narrow 720 / Medium 960 / Wide 1200 px');
    expect(enUS.contentWidthDesc).not.toContain('all conversations');
    expect(enUS.contentWidthDesc).not.toContain('parallel');
  });

  it('never uses parentheses in content width descriptions across all locales', () => {
    for (const [locale, messages] of Object.entries(LOCALES)) {
      expect(messages.contentWidthDesc, locale).not.toMatch(/[()（）]/);
    }
  });

  it('uses the final ru-RU and tr-TR wording', () => {
    expect(LOCALES['ru-RU'].contentWidth).toBe('Ширина содержимого беседы');
    expect(LOCALES['ru-RU'].contentWidthDesc).toContain('личных чатов');
    expect(LOCALES['ru-RU'].contentWidthDesc).not.toContain('перепис');
    expect(LOCALES['tr-TR'].contentWidth).toBe('Sohbet içerik genişliği');
    expect(LOCALES['tr-TR'].contentWidthDesc).toContain('Tekli sohbetlerde');
    expect(LOCALES['tr-TR'].contentWidthDesc).not.toContain('konuşma');
  });

  it('applies the final copy fixes for ko/ja/pt/de/es/uk', () => {
    expect(LOCALES['ko-KR'].contentWidthDesc).toContain('1200 px');
    expect(LOCALES['ja-JP'].contentWidthDesc).toContain('個別チャット');
    expect(LOCALES['ja-JP'].contentWidthDesc).not.toContain('チームページ');
    expect(LOCALES['ja-JP'].contentWidthDesc).not.toContain('並列');
    expect(LOCALES['pt-BR'].contentWidthDesc).toContain('visão de chat individual');
    expect(LOCALES['pt-BR'].contentWidthDesc).not.toContain('paralela');
    expect(LOCALES['de-DE'].contentWidthDesc).toContain('Einzelgesprächen');
    expect(LOCALES['de-DE'].contentWidthDesc).not.toContain('aufgeteilt');
    expect(LOCALES['de-DE'].contentWidthDesc).not.toContain('Aktivitätsboard');
    expect(LOCALES['es-ES'].contentWidthDesc).toContain('ancho completo sin límite');
    expect(LOCALES['es-ES'].contentWidthDesc).not.toContain('paralela');
    expect(LOCALES['uk-UA'].contentWidthDesc).toContain('на всю ширину — без обмежень');
    expect(LOCALES['uk-UA'].contentWidthDesc).not.toContain('паралельн');
  });

  it('scopes the description to single chats and the team single-chat view in every locale (P5-1593)', () => {
    const legacyScopeWords = [
      'all conversations',
      '所有会话',
      '所有會話',
      'allen Unterhaltungen',
      'todas las conversaciones',
      'toutes les conversations',
      'すべての会話',
      '모든 대화',
      'todas as conversas',
      'всех бесед',
      'всіх розмов',
      'Tüm sohbetlerin',
      'همهٔ گفتگوها',
      'team page',
      'Teamseite',
      'página de equipo',
      'página da equipe',
      'page Équipe',
      'チームページ',
      '팀 페이지',
      'страницы команды',
      'сторінки команди',
      'ekip sayfası',
      'صفحهٔ تیم',
    ];
    const legacyViewWords = [
      'parallel',
      'Parallel',
      'paralela',
      'paralelo',
      'parallelen',
      'parallèle',
      '並列',
      '병렬',
      'параллельн',
      'paralel',
      'موازی',
      'board',
      'Board',
      '看板',
      '1画面',
      '1 画面',
      'aufgeteilt',
    ];
    for (const [locale, messages] of Object.entries(LOCALES)) {
      const desc = messages.contentWidthDesc;
      for (const word of [...legacyScopeWords, ...legacyViewWords]) {
        expect(desc, `${locale} still mentions ${word}`).not.toContain(word);
      }
      expect(desc, locale).toContain('720');
      expect(desc, locale).toContain('960');
      expect(desc, locale).toContain('1200');
    }
  });
});
