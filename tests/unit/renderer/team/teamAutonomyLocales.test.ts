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

type TeamMessages = {
  autonomy?: Record<string, string>;
  longRunConfirm?: Record<string, string>;
  systemNotice?: Record<string, string>;
};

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

const AUTONOMY_KEYS = [
  'budgetNoProgressMax',
  'budgetNoProgressProgress',
  'budgetSummary',
  'budgetTimeMax',
  'budgetTimeRemaining',
  'budgetTurnsMax',
  'budgetTurnsProgress',
  'continuedCount',
  'dismiss',
  'dismissGeneric',
  'dismissToast',
  'enable',
  'enableFailed',
  'enableTooltip',
  'nearLimitHint',
  'noProgress',
  'offLabel',
  'optInNotice',
  'optInNoticeDismiss',
  'paused',
  'pausedHint',
  'pausedReasonUserCancel',
  'pausedReasonUserStop',
  'remainingTime',
  'resume',
  'resumeFailed',
  'resumeShort',
  'running',
  'runningIdle',
  'stop',
  'stopFailed',
  'stopShort',
  'stopTooltip',
  'stoppedCompleted',
  'stoppedError',
  'stoppedGeneric',
  'stoppedMaxDuration',
  'stoppedMaxTurns',
  'stoppedNoProgress',
  'timeUsed',
  'unitHour',
  'unitMinute',
] as const;

const NEW_KEYS = [
  'budgetNoProgressMax',
  'budgetNoProgressProgress',
  'budgetSummary',
  'budgetTimeMax',
  'budgetTimeRemaining',
  'budgetTurnsMax',
  'budgetTurnsProgress',
  'dismissGeneric',
] as const;

describe('team autonomy i18n keys (P5-1172 / P5-1600)', () => {
  it.each(Object.keys(TEAM_LOCALES))('%s defines the 42 autonomy keys as non-empty translations', (locale) => {
    const autonomy = TEAM_LOCALES[locale].autonomy ?? {};
    expect(Object.keys(autonomy).toSorted(), locale).toEqual([...AUTONOMY_KEYS].toSorted());
    expect(AUTONOMY_KEYS).toHaveLength(42);
    for (const key of AUTONOMY_KEYS) {
      expect(autonomy[key], `${locale}.${key}`).toBeTypeOf('string');
      expect((autonomy[key] as string).trim().length, `${locale}.${key}`).toBeGreaterThan(0);
      expect(autonomy[key], `${locale}.${key}`).not.toBe(key);
    }
  });

  it('has the same key set across all supported locales', () => {
    const reference = Object.keys(enUS.autonomy).toSorted();
    for (const [locale, messages] of Object.entries(TEAM_LOCALES)) {
      expect(Object.keys(messages.autonomy ?? {}).toSorted(), `${locale} key set`).toEqual(reference);
    }
    for (const key of NEW_KEYS) {
      expect(reference, key).toContain(key);
      expect(reference, key).not.toContain('collapseDetails');
    }
  });

  it('zh-CN and en-US use the design wording for the new keys', () => {
    expect(zhCN.autonomy.dismissGeneric).toBe('关闭提示');
    expect(enUS.autonomy.dismissGeneric).toBe('Dismiss');
    expect(zhCN.autonomy.budgetSummary).toBe(
      '预算：最多 {{maxTurns}} 轮 · 最长 {{duration}} · 连续无进展上限 {{maxNoProgress}} 次'
    );
    expect(enUS.autonomy.budgetTurnsMax).toBe('Max auto-continue turns: {{max}} (stops when reached)');
    expect(zhCN.autonomy.budgetTimeRemaining).toBe('剩余 {{time}}（最长续跑 {{duration}}，到点自动停止）');
    expect(enUS.autonomy.budgetNoProgressProgress).toBe(
      'No progress {{count}} of {{max}} (stops after {{max}} in a row)'
    );
    expect(zhCN.autonomy.stopShort).toBe('停止');
    expect(enUS.autonomy.stopShort).toBe('Stop');
    expect(zhCN.autonomy.resumeShort).toBe('继续');
    expect(enUS.autonomy.resumeShort).toBe('Resume');
    expect(zhCN.autonomy.timeUsed).toBe('已用 {{time}}');
    expect(enUS.autonomy.timeUsed).toBe('{{time}} elapsed');
    expect(zhCN.autonomy.nearLimitHint).toBe('即将达到预算上限，自动续跑很快会停止。');
    expect(enUS.autonomy.nearLimitHint).toBe('Approaching the budget limit — auto-continue will stop soon.');
  });

  it('defines the explicit opt-in keys and rewrites pausedHint in zh-CN and en-US (P5-1600)', () => {
    expect(zhCN.autonomy.offLabel).toBe('自动续跑已关闭');
    expect(zhCN.autonomy.enable).toBe('开启自动续跑');
    expect(zhCN.autonomy.enableTooltip).toBe('开启后按预算自动续跑，直到停止或预算用完');
    expect(zhCN.autonomy.enableFailed).toBe('开启自动续跑失败，请重试');
    expect(zhCN.autonomy.optInNotice).toBe('自动续跑已改为手动开启');
    expect(zhCN.autonomy.optInNoticeDismiss).toBe('知道了');
    expect(enUS.autonomy.offLabel).toBe('Auto-continue off');
    expect(enUS.autonomy.enable).toBe('Turn on auto-continue');
    expect(enUS.autonomy.enableTooltip).toBe(
      'Runs automatically within the budget until stopped or the budget runs out'
    );
    expect(enUS.autonomy.enableFailed).toBe('Failed to turn on auto-continue. Please try again.');
    expect(enUS.autonomy.optInNotice).toBe('Auto-continue now starts only when you turn it on');
    expect(enUS.autonomy.optInNoticeDismiss).toBe('Got it');
    expect(zhCN.autonomy.pausedHint).toBe('再次点击「开启自动续跑」可恢复；发送普通消息不会自动恢复');
    expect(enUS.autonomy.pausedHint).toBe(
      'Turn on auto-continue again to resume; sending a regular message will not resume it'
    );
  });

  it('drops the old "send a new message to resume" hint from every locale (P5-1600)', () => {
    const legacyHintPhrases = [
      '发送新消息',
      '傳送新訊息',
      'Send a new message',
      'Envoyez un nouveau message',
      'Senden Sie eine neue Nachricht',
      'Envía un mensaje nuevo',
      'برای ادامه، پیام جدیدی',
      '新しいメッセージを送信',
      '새 메시지를 보내면',
      'Envie uma nova mensagem',
      'Отправьте новое сообщение',
      'Devam etmek için yeni bir mesaj',
      'Надішліть нове повідомлення',
    ];
    for (const [locale, messages] of Object.entries(TEAM_LOCALES)) {
      const hint = messages.autonomy?.pausedHint ?? '';
      expect(hint.trim().length, `${locale}.pausedHint`).toBeGreaterThan(0);
      for (const phrase of legacyHintPhrases) {
        expect(hint, `${locale}.pausedHint`).not.toContain(phrase);
      }
    }
  });

  it('updates longRunConfirm.noteStop in all locales to describe the title bar status and keeps viewConfirm', () => {
    for (const [locale, messages] of Object.entries(TEAM_LOCALES)) {
      const noteStop = messages.longRunConfirm?.noteStop ?? '';
      expect(noteStop.trim().length, `${locale}.noteStop`).toBeGreaterThan(0);
      expect(noteStop, `${locale}.noteStop`).not.toMatch(
        /状态条|status bar|barre d'état|Statusleiste|barra de estado/i
      );
      expect(messages.longRunConfirm?.viewConfirm, `${locale}.viewConfirm`).toBeTruthy();
    }
    expect(zhCN.longRunConfirm.noteStop).toBe(
      '运行期间团队页顶部标题栏会显示「自动续跑中」状态，点击可查看预算或停止。'
    );
  });

  it('defines longRunConfirm.confirmInConversation in all locales and keeps viewConfirm (BUG-198)', () => {
    for (const [locale, messages] of Object.entries(TEAM_LOCALES)) {
      const value = messages.longRunConfirm?.confirmInConversation ?? '';
      expect(value.trim().length, `${locale}.confirmInConversation`).toBeGreaterThan(0);
      expect(value, `${locale}.confirmInConversation`).not.toBe('confirmInConversation');
      expect(messages.longRunConfirm?.viewConfirm, `${locale}.viewConfirm`).toBeTruthy();
    }
    expect(zhCN.longRunConfirm?.confirmInConversation).toBe('请在会话中的确认卡里选择「开启长程模式」或「暂不续跑」。');
    expect(enUS.longRunConfirm?.confirmInConversation).toBe(
      'Confirm in the conversation card: start long-running mode or not now.'
    );
  });

  it('defines systemNotice.longRunDeadline in all locales with the {{deadline}} placeholder (P5-1400)', () => {
    for (const [locale, messages] of Object.entries(TEAM_LOCALES)) {
      const value = messages.systemNotice?.longRunDeadline ?? '';
      expect(value.trim().length, `${locale}.longRunDeadline`).toBeGreaterThan(0);
      expect(value, `${locale}.longRunDeadline`).not.toBe('longRunDeadline');
      expect(value, `${locale}.longRunDeadline`).toContain('{{deadline}}');
    }
    expect(zhCN.systemNotice?.longRunDeadline).toBe('截至 {{deadline}}');
    expect(enUS.systemNotice?.longRunDeadline).toBe('Until {{deadline}}');
    expect(jaJP.systemNotice?.longRunDeadline).toBe('{{deadline}} まで');
    expect(zhCN.systemNotice?.longRunDeadline?.replace('{{deadline}}', '12-24 15:00')).toBe('截至 12-24 15:00');
  });
});
