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

/** Outdated copy (until P5-1802): claimed YOLO runs desktop actions automatically. */
const OLD_RISK_HINT: Record<string, string> = {
  'de-DE':
    'Freigabe: Im Standardmodus erfordert jeder CUA-Toolaufruf weiterhin Ihre Freigabe in der Bestätigungskarte. Der YOLO-Modus führt Desktop-Aktionen automatisch aus – bitte vorsichtig aktivieren.',
  'en-US':
    'Approval: in default mode every CUA tool call still needs your approval in the confirmation card. YOLO mode runs desktop actions automatically — enable with care.',
  'es-ES':
    'Aprobación: en el modo predeterminado, cada llamada a herramientas CUA sigue requiriendo tu aprobación en la tarjeta de confirmación. El modo YOLO ejecuta acciones de escritorio automáticamente; actívalo con cuidado.',
  'fa-IR':
    'تأیید: در حالت پیش‌فرض هر فراخوانی ابزار CUA هنوز نیاز به تأیید شما در کارت تأیید دارد. حالت YOLO اقدامات رومیزی را خودکار اجرا می‌کند؛ با احتیاط فعال کنید.',
  'fr-FR':
    'Approbation : en mode par défaut, chaque appel d’outil CUA nécessite toujours votre approbation dans la carte de confirmation. Le mode YOLO exécute automatiquement les actions sur le bureau — activez-le avec prudence.',
  'ja-JP':
    '承認：既定モードでは CUA ツールの呼び出しごとに確認カードでの承認が必要です。YOLO モードはデスクトップ操作を自動実行するため、慎重に有効にしてください。',
  'ko-KR':
    '승인: 기본 모드에서는 CUA 도구 호출마다 확인 카드에서 승인해야 합니다. YOLO 모드는 데스크톱 작업을 자동으로 실행하므로 신중히 켜세요.',
  'pt-BR':
    'Aprovação: no modo padrão, cada chamada de ferramenta CUA ainda exige sua aprovação no cartão de confirmação. O modo YOLO executa ações na área de trabalho automaticamente — ative com cuidado.',
  'ru-RU':
    'Подтверждение: в режиме по умолчанию каждый вызов инструмента CUA требует вашего подтверждения в карточке. Режим YOLO автоматически выполняет действия на рабочем столе — включайте осторожно.',
  'tr-TR':
    'Onay: varsayılan modda her CUA araç çağrısı için onay kartında onay gerekir. YOLO modu masaüstü işlemlerini otomatik çalıştırır, dikkatle açın.',
  'uk-UA':
    'Підтвердження: у режимі за замовчуванням кожен виклик інструмента CUA потребує вашого підтвердження в картці. Режим YOLO автоматично виконує дії на робочому столі — вмикайте обережно.',
  'zh-CN': '审批：默认模式下每次 CUA 工具调用仍需在确认卡中批准；YOLO 模式会自动执行桌面操作，请谨慎开启。',
  'zh-TW': '審批：預設模式下每次 CUA 工具呼叫仍需在確認卡中核准；YOLO 模式會自動執行桌面操作，請謹慎開啟。',
};

/** Reviewed copy (P5-1802): built-in Aion Agent sessions confirm every call in all modes. */
const NEW_RISK_HINT: Record<string, string> = {
  'de-DE':
    'Freigabe: In integrierten Aion-Agent-Sitzungen erfordert jeder CUA-Toolaufruf in allen Modi – auch im YOLO-Modus – weiterhin Ihre Freigabe in der Bestätigungs- oder Berechtigungskarte (kein „Immer erlauben“). Andere Agent-Typen folgen ihrem eigenen Berechtigungsmodus. CUA steuert Tastatur und Maus Ihres Desktops direkt – aktivieren Sie es nur in Sitzungen, denen Sie vertrauen.',
  'en-US':
    'Approval: in built-in Aion Agent sessions, every CUA tool call still needs your approval in the confirmation or consent card under all modes, including YOLO (there is no "always allow"). Other agent types follow their own permission mode. CUA controls your desktop keyboard and mouse directly — enable it only in sessions you trust.',
  'es-ES':
    'Aprobación: en las sesiones integradas de Aion Agent, cada llamada a una herramienta CUA sigue requiriendo tu aprobación en la tarjeta de confirmación o de autorización en todos los modos, incluido YOLO (no hay «permitir siempre»). Otros tipos de Agent siguen su propio modo de permisos. CUA controla directamente el teclado y el ratón de tu escritorio: actívalo solo en sesiones de confianza.',
  'fa-IR':
    'تأیید: در نشست‌های داخلی Aion Agent، در همه حالت‌ها از جمله YOLO، هر فراخوانی ابزار CUA همچنان به تأیید شما در کارت تأیید یا مجوز نیاز دارد (گزینهٔ «همیشه اجازه بده» وجود ندارد). انواع دیگر Agent از حالت مجوز خودشان پیروی می‌کنند. CUA مستقیماً صفحه‌کلید و ماوس رایانه را کنترل می‌کند — فقط در نشست‌های مورد اعتماد آن را فعال کنید.',
  'fr-FR':
    'Approbation : dans les sessions intégrées Aion Agent, chaque appel d’outil CUA nécessite toujours votre approbation dans la carte de confirmation ou d’autorisation, dans tous les modes, y compris YOLO (pas de « toujours autoriser »). Les autres types d’Agent suivent leur propre mode d’autorisation. CUA contrôle directement le clavier et la souris de votre bureau — activez-le uniquement dans des sessions de confiance.',
  'ja-JP':
    '承認：内蔵 Aion Agent セッションでは、既定モード・YOLO などすべてのモードで、CUA ツールの呼び出しごとに確認カードまたは許可カードでの承認が必要です（「常に許可」はありません）。その他の種類の Agent は各自の権限モードに従います。CUA はデスクトップのキーボードとマウスを直接操作します。信頼できるセッションでのみ有効にしてください。',
  'ko-KR':
    '승인: 내장 Aion Agent 세션에서는 기본 모드와 YOLO 등 모든 모드에서 CUA 도구 호출마다 확인 카드 또는 승인 카드에서 매번 승인해야 합니다("항상 허용" 없음). 다른 종류의 Agent는 각자의 권한 모드에 따릅니다. CUA는 데스크톱 키보드와 마우스를 직접 조작하므로 신뢰하는 세션에서만 켜세요.',
  'pt-BR':
    'Aprovação: nas sessões integradas do Aion Agent, cada chamada de ferramenta CUA ainda exige sua aprovação no cartão de confirmação ou de autorização em todos os modos, inclusive no YOLO (não há "permitir sempre"). Outros tipos de Agent seguem o próprio modo de permissões. O CUA controla diretamente o teclado e o mouse da sua área de trabalho — ative apenas em sessões confiáveis.',
  'ru-RU':
    'Подтверждение: во встроенных сессиях Aion Agent каждый вызов инструмента CUA по-прежнему требует вашего подтверждения в карточке подтверждения или авторизации во всех режимах, включая YOLO (без «разрешить всегда»). Другие типы Agent следуют своему режиму разрешений. CUA напрямую управляет клавиатурой и мышью рабочего стола — включайте только в доверенных сессиях.',
  'tr-TR':
    'Onay: yerleşik Aion Agent oturumlarında, YOLO dahil tüm modlarda her CUA araç çağrısı onay kartında veya yetki kartında yine tek tek onay gerektirir ("her zaman izin ver" yok). Diğer Agent türleri kendi izin modlarına uyar. CUA masaüstü klavye ve faresini doğrudan kontrol eder — yalnızca güvendiğiniz oturumlarda açın.',
  'uk-UA':
    'Підтвердження: у вбудованих сесіях Aion Agent кожен виклик інструмента CUA, як і раніше, потребує вашого підтвердження в картці підтвердження або авторизації в усіх режимах, зокрема YOLO (без «дозволити завжди»). Інші типи Agent дотримуються власного режиму дозволів. CUA безпосередньо керує клавіатурою та мишею робочого столу — вмикайте лише в довірених сесіях.',
  'zh-CN':
    '审批：内置 Aion Agent 会话在默认模式、YOLO 等所有模式下，每次 CUA 工具调用都需在确认卡或授权询问卡中逐次批准（没有「总是允许」）；其它类型的 Agent 受各自权限模式影响。CUA 会直接操作桌面键鼠，请只在信任的会话中开启。',
  'zh-TW':
    '審批：內建 Aion Agent 工作階段在預設模式、YOLO 等所有模式下，每次 CUA 工具呼叫都需在確認卡或授權詢問卡中逐次核准（沒有「總是允許」）；其它類型的 Agent 受各自權限模式影響。CUA 會直接操作桌面鍵鼠，請只在信任的工作階段中開啟。',
};

const ALL_LOCALES = Object.keys(LOCALES).toSorted();

describe('CUA risk hint copy (P5-1802)', () => {
  it('keeps the reviewed locale set and the key in every locale (values only, no key changes)', () => {
    expect(ALL_LOCALES).toHaveLength(13);
    for (const locale of ALL_LOCALES) {
      expect(Object.hasOwn(LOCALES[locale], 'cuaCapabilityRiskHint'), `${locale}.cuaCapabilityRiskHint`).toBe(true);
      expect(Object.hasOwn(OLD_RISK_HINT, locale), `${locale} old copy fixture`).toBe(true);
      expect(Object.hasOwn(NEW_RISK_HINT, locale), `${locale} new copy fixture`).toBe(true);
    }
  });

  it.each(ALL_LOCALES)('%s replaces the outdated YOLO auto-run hint', (locale) => {
    const value = LOCALES[locale].cuaCapabilityRiskHint;
    expect(value, `${locale}.cuaCapabilityRiskHint`).not.toBe(OLD_RISK_HINT[locale]);
  });

  it.each(ALL_LOCALES)('%s carries the reviewed copy verbatim', (locale) => {
    expect(LOCALES[locale].cuaCapabilityRiskHint, `${locale}.cuaCapabilityRiskHint`).toBe(NEW_RISK_HINT[locale]);
  });

  it('zh-CN / en-US state per-call approval for built-in Aion Agent sessions in all modes (no "always allow")', () => {
    const zh = LOCALES['zh-CN'].cuaCapabilityRiskHint;
    expect(zh).toContain('内置 Aion Agent 会话');
    expect(zh).toContain('YOLO 等所有模式下');
    expect(zh).toContain('逐次批准');
    expect(zh).toContain('没有「总是允许」');
    expect(zh).not.toContain('会自动执行桌面操作');

    const en = LOCALES['en-US'].cuaCapabilityRiskHint;
    expect(en).toContain('built-in Aion Agent sessions');
    expect(en).toContain('under all modes, including YOLO');
    expect(en).toContain('there is no "always allow"');
    expect(en).not.toContain('runs desktop actions automatically');
  });
});
