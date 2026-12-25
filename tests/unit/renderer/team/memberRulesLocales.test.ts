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

type TeamMessages = { memberRules?: Record<string, string> };

const TEAM_LOCALES: Record<string, TeamMessages> = {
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

const MEMBER_RULES_KEYS = [
  'cancel',
  'clearHint',
  'configured',
  'description',
  'edit',
  'noAssistant',
  'placeholder',
  'placeholderOptional',
  'save',
  'saveFailed',
  'saved',
  'title',
  'titleWithName',
  'tooLong',
] as const;

describe('member rules locale copy (P5-1572 / P5-1586 / P5-1609)', () => {
  it.each(Object.keys(TEAM_LOCALES))('%s defines the 14 memberRules keys as non-empty translations', (locale) => {
    const memberRules = TEAM_LOCALES[locale].memberRules ?? {};
    expect(Object.keys(memberRules).toSorted(), locale).toEqual([...MEMBER_RULES_KEYS].toSorted());
    for (const key of MEMBER_RULES_KEYS) {
      expect(memberRules[key], `${locale}.${key}`).toBeTypeOf('string');
      expect((memberRules[key] as string).trim().length, `${locale}.${key}`).toBeGreaterThan(0);
      expect(memberRules[key], `${locale}.${key}`).not.toBe(key);
    }
  });

  it('keeps description, placeholderOptional and tooLong untouched for fork.83 verify strings (P5-1609)', () => {
    expect(zhCN.memberRules.description).toBe(
      '追加在该成员的助手规则之后，下一回合生效。成员规则与助手规则走同一注入通道。'
    );
    expect(enUS.memberRules.description).toBe(
      "Appended after this member's assistant rules and applied from its next turn. Member rules use the same injection channel as assistant rules."
    );
    expect(zhCN.memberRules.placeholderOptional).toBe('成员专属规则（可选）');
    expect(enUS.memberRules.placeholderOptional).toBe('Member rules (optional)');
    expect(zhCN.memberRules.tooLong).toBe('成员规则不能超过 {{max}} 个字符。');
    expect(enUS.memberRules.tooLong).toBe('Member rules cannot exceed {{max}} characters.');
  });

  it('uses titleWithName with the {{name}} placeholder in every locale (P5-1609)', () => {
    for (const [locale, messages] of Object.entries(TEAM_LOCALES)) {
      const title = messages.memberRules?.titleWithName ?? '';
      expect(title, locale).toContain('{{name}}');
      expect(title, locale).toContain(messages.memberRules?.title ?? '\u0000');
    }
    expect(zhCN.memberRules.titleWithName).toBe('成员规则 · {{name}}');
    expect(enUS.memberRules.titleWithName).toBe('Member rules · {{name}}');
  });

  it('drops the bracketed clear instruction from every placeholder and keeps clearHint as the only hint (P5-1609)', () => {
    for (const [locale, messages] of Object.entries(TEAM_LOCALES)) {
      const placeholder = messages.memberRules?.placeholder ?? '';
      expect(placeholder, locale).not.toMatch(/[()（）]/);
    }
    expect(zhCN.memberRules.placeholder).toBe('仅作用于该成员的规则');
    expect(enUS.memberRules.placeholder).toBe('Rules specific to this member');
    expect(enUS.memberRules.clearHint).toBe('Save an empty field to clear the member rules.');
  });

  it('unifies the ja-JP member rules term as メンバールール (P5-1609)', () => {
    expect(jaJP.memberRules.title).toBe('メンバールール');
    expect(jaJP.memberRules.titleWithName).toBe('メンバールール · {{name}}');
    expect(jaJP.memberRules.configured).toBe('メンバールール設定済み');
    expect(jaJP.memberRules.description).toContain('メンバールール');
    expect(jaJP.memberRules.title).not.toContain('メンバーのルール');
  });

  it('defines the persisted configured badge copy in zh-CN and en-US (P5-1609)', () => {
    expect(zhCN.memberRules.configured).toBe('已设置成员规则');
    expect(enUS.memberRules.configured).toBe('Member rules set');
    for (const [locale, messages] of Object.entries(TEAM_LOCALES)) {
      const configured = messages.memberRules?.configured ?? '';
      expect(configured.trim().length, `${locale}.configured`).toBeGreaterThan(0);
      expect(configured, `${locale}.configured`).not.toBe('configured');
    }
  });
});
