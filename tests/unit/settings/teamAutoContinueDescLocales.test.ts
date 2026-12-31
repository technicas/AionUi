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

/** Outdated copy (until P5-1802): described auto-continue as if it just ran, never mentioning the two switches. */
const OLD_DESC: Record<string, string> = {
  'de-DE':
    'In Teamsitzungen automatisch mit der nächsten Runde fortfahren, solange das Aufgabenboard unerledigte Aufgaben enthält, bis alles erledigt oder das Budget aufgebraucht ist. Keine Desktop-Benachrichtigungen.',
  'en-US':
    'In team sessions, automatically continue to the next turn while the task board still has unfinished tasks, until done or the budget runs out. No desktop notifications.',
  'es-ES':
    'En las sesiones de equipo, continúa automáticamente al siguiente turno mientras el tablero tenga tareas inacabadas, hasta terminar o agotar el presupuesto. Sin notificaciones de escritorio.',
  'fa-IR':
    'در جلسات تیمی، تا وقتی تابلوی وظایف وظیفه ناتمام دارد نوبت بعدی را به‌طور خودکار ادامه می‌دهد تا کار تمام شود یا بودجه تمام شود. اعلان دسکتاپ نمایش داده نمی‌شود.',
  'fr-FR':
    "Dans les sessions d'équipe, passe automatiquement au tour suivant tant que le tableau contient des tâches inachevées, jusqu'à la fin ou l'épuisement du budget. Aucune notification sur le bureau.",
  'ja-JP':
    'チーム会話で、タスクボードに未完了のタスクがある場合に次のターンを自動で続行します。完了するか予算を使い切るまで続きます。デスクトップ通知は表示されません。',
  'ko-KR':
    '팀 대화에서 작업 보드에 미완료 작업이 있으면 다음 턴을 자동으로 계속 실행합니다. 완료되거나 예산을 다 쓸 때까지 계속됩니다. 데스크톱 알림은 표시되지 않습니다.',
  'pt-BR':
    'Nas sessões de equipe, continua automaticamente para o próximo turno enquanto o quadro de tarefas tiver tarefas inacabadas, até terminar ou o orçamento acabar. Sem notificações na área de trabalho.',
  'ru-RU':
    'В командных сессиях автоматически продолжает следующий раунд, пока на доске задач есть незавершённые задачи, до завершения или исчерпания бюджета. Уведомления на рабочем столе не показываются.',
  'tr-TR':
    'Ekip oturumlarında görev panosunda tamamlanmamış görevler varken otomatik olarak sonraki tura devam eder; bitene veya bütçe tükenene kadar sürer. Masaüstü bildirimi gösterilmez.',
  'uk-UA':
    'У командних сесіях автоматично продовжує наступний раунд, доки на дошці завдань є незавершені завдання, до завершення або вичерпання бюджету. Сповіщення на робочому столі не показуються.',
  'zh-CN': '团队会话中，任务板还有未完成任务时自动继续下一轮，直到完成或用完预算。不弹桌面通知。',
  'zh-TW': '團隊會話中，任務板還有未完成任務時自動繼續下一輪，直到完成或用完預算。不彈桌面通知。',
};

/** Reviewed copy (P5-1802): global master switch + per-team default-off + both must be on. */
const NEW_DESC: Record<string, string> = {
  'de-DE':
    'Globaler Hauptschalter (standardmäßig an): Er legt nur fest, ob automatisches Fortfahren erlaubt ist. Jedes Team ist standardmäßig aus und muss auf der Teamseite manuell aktiviert oder über die Bestätigungskarte für den Langzeitmodus bestätigt werden – erst wenn beide Schalter an sind, läuft es automatisch weiter. Danach setzt das Team automatisch die nächste Runde fort, solange das Aufgabenboard unerledigte Aufgaben enthält, bis alles erledigt oder das Budget aufgebraucht ist. Keine Desktop-Benachrichtigungen. Wenn Sie diesen Schalter ausschalten, läuft kein Team mehr automatisch weiter und der Einstieg dafür wird auf Teamseiten ausgeblendet.',
  'en-US':
    'Global master switch (on by default): it only allows auto-continue. Each team starts off and must be turned on from the team page ("Turn on auto-continue") or via the long-run confirmation card — both must be on. Once on, the team automatically continues to the next turn while the task board still has unfinished tasks, until done or the budget runs out; no desktop notifications. Turning this switch off stops auto-continue for all teams and hides the auto-continue entry on team pages.',
  'es-ES':
    'Interruptor global (activado por defecto): solo decide si se permite la continuación automática. Cada equipo empieza desactivado y hay que activarlo manualmente en la página del equipo o aprobar la tarjeta de confirmación de ejecución prolongada: ambos interruptores deben estar activados. Una vez activado, el equipo continúa automáticamente al siguiente turno mientras el tablero tenga tareas inacabadas, hasta terminar o agotar el presupuesto. Sin notificaciones de escritorio. Si desactiva este interruptor, ningún equipo continuará automáticamente y la entrada de continuación automática dejará de mostrarse en las páginas de equipo.',
  'fa-IR':
    'کلید اصلی سراسری (به‌طور پیش‌فرض روشن): فقط تعیین می‌کند که ادامهٔ خودکار مجاز است یا نه. هر تیم به‌طور پیش‌فرض خاموش است و باید در صفحهٔ تیم به‌صورت دستی روشن شود یا کارت تأیید حالت طولانی تأیید گردد — فقط وقتی هر دو روشن باشند ادامه می‌یابد. پس از روشن شدن، تا زمانی که تابلوی وظایف وظیفهٔ ناتمام دارد تیم به‌طور خودکار به دور بعدی ادامه می‌دهد، تا کار تمام شود یا بودجه تمام شود. اعلان دسکتاپ نمایش داده نمی‌شود. خاموش کردن این کلید ادامهٔ خودکار را برای همهٔ تیم‌ها متوقف می‌کند و ورودی ادامهٔ خودکار را در صفحه‌های تیم پنهان می‌کند.',
  'fr-FR':
    "Interrupteur général (activé par défaut) : il détermine seulement si la poursuite automatique est autorisée. Chaque équipe est désactivée par défaut et doit être activée manuellement sur la page de l'équipe ou via la carte de confirmation du mode longue durée — les deux doivent être activés. Une fois activée, l'équipe passe automatiquement au tour suivant tant que le tableau contient des tâches inachevées, jusqu'à la fin ou l'épuisement du budget. Aucune notification sur le bureau. Désactiver cet interrupteur arrête la poursuite automatique pour toutes les équipes et masque l'entrée correspondante sur les pages d'équipe.",
  'ja-JP':
    'グローバル総合スイッチ（既定でオン）：自動継続を許可するかどうかだけを決めます。各チームは既定でオフのため、チームページで手動でオンにするか、会話内の長時間実行の確認カードで承認しないと有効になりません（両方がオンのときだけ自動継続します）。オンになると、タスクボードに未完了のタスクがある間は次のターンを自動で続行し、完了するか予算を使い切ると停止します。デスクトップ通知は表示されません。このスイッチをオフにすると、すべてのチームで自動継続が停止し、チームページに自動継続の入口も表示されなくなります。',
  'ko-KR':
    '전역 마스터 스위치(기본 켜짐): 자동 계속 실행을 허용할지 여부만 결정합니다. 각 팀은 기본적으로 꺼져 있으며, 팀 페이지에서 직접 켜거나 대화에서 장시간 실행 확인 카드를 승인해야 적용됩니다(둘 다 켜져야 자동 계속 실행). 켜지면 작업 보드에 미완료 작업이 있는 동안 다음 턴을 자동으로 계속하고, 완료되거나 예산을 다 쓰면 멈춥니다. 데스크톱 알림은 표시되지 않습니다. 이 스위치를 끄면 모든 팀의 자동 계속 실행이 중지되고 팀 페이지에 자동 계속 실행 진입점도 표시되지 않습니다.',
  'pt-BR':
    'Interruptor global (ligado por padrão): decide apenas se a continuação automática é permitida. Cada equipe começa desligada e precisa ser ativada manualmente na página da equipe ou pela aprovação do cartão de confirmação de execução longa — os dois precisam estar ligados. Depois de ativada, a equipe continua automaticamente para o próximo turno enquanto o quadro de tarefas tiver tarefas inacabadas, até terminar ou o orçamento acabar. Sem notificações na área de trabalho. Desligar este interruptor interrompe a continuação automática de todas as equipes e oculta a entrada de continuação automática nas páginas de equipe.',
  'ru-RU':
    'Глобальный общий переключатель (включён по умолчанию): он определяет только, разрешено ли автоматическое продолжение. Каждая команда по умолчанию выключена — её нужно включить вручную на странице команды или подтвердить карточку подтверждения длительного режима; работать будет только при включённых обоих переключателях. После включения команда автоматически переходит к следующему раунду, пока на доске задач есть незавершённые задачи, до завершения или исчерпания бюджета. Уведомления на рабочем столе не показываются. При выключении этого переключателя автоматическое продолжение останавливается для всех команд, а вход в него на страницах команд скрывается.',
  'tr-TR':
    'Genel ana anahtar (varsayılan olarak açık): yalnızca otomatik devamın izin verilip verilmeyeceğini belirler. Her ekip varsayılan olarak kapalıdır; ekip sayfasından elle açılmalı veya uzun süreli çalışma onay kartı onaylanmalıdır — ikisi de açıkken otomatik devam eder. Açıldığında, görev panosunda tamamlanmamış görevler varken ekip sonraki tura otomatik devam eder; iş bitene veya bütçe tükenene kadar sürer. Masaüstü bildirimi gösterilmez. Bu anahtar kapatılırsa hiçbir ekip otomatik devam etmez ve ekip sayfalarında otomatik devam girişi gösterilmez.',
  'uk-UA':
    'Глобальний загальний перемикач (увімкнено за замовчуванням): він визначає лише, чи дозволено автоматичне продовження. Кожна команда за замовчуванням вимкнена — її потрібно ввімкнути вручну на сторінці команди або підтвердити картку підтвердження тривалого режиму; працює лише коли ввімкнено обидва перемикачі. Після ввімкнення команда автоматично переходить до наступного раунду, доки на дошці завдань є незавершені завдання, до завершення або вичерпання бюджету. Сповіщення на робочому столі не показуються. Вимкнення цього перемикача зупиняє автоматичне продовження для всіх команд і приховує відповідний вхід на сторінках команд.',
  'zh-CN':
    '全局总开关（默认开启）：只决定是否允许自动续跑。每个团队默认关闭，需在团队页点「开启自动续跑」或在对话中批准长程确认卡才会生效——两层都开才自动续跑。生效后，任务板还有未完成任务时会自动继续下一轮，直到完成或用完预算；不弹桌面通知。关闭此开关后所有团队都不续跑，团队页也不再显示自动续跑入口。',
  'zh-TW':
    '全域總開關（預設開啟）：只決定是否允許自動續跑。每個團隊預設關閉，需在團隊頁點「開啟自動續跑」或在對話中核准長程確認卡才會生效——兩層都開才會自動續跑。生效後，任務板還有未完成任務時會自動繼續下一輪，直到完成或用完預算；不彈桌面通知。關閉此開關後所有團隊都不續跑，團隊頁也不再顯示自動續跑入口。',
};

const ALL_LOCALES = Object.keys(LOCALES).toSorted();

describe('auto-continue master switch description (P5-1802)', () => {
  it('keeps the reviewed locale set and the key in every locale (values only, no key changes)', () => {
    expect(ALL_LOCALES).toHaveLength(13);
    for (const locale of ALL_LOCALES) {
      expect(Object.hasOwn(LOCALES[locale], 'teamAutoContinueEnabledDesc'), `${locale}.desc`).toBe(true);
      expect(Object.hasOwn(OLD_DESC, locale), `${locale} old fixture`).toBe(true);
      expect(Object.hasOwn(NEW_DESC, locale), `${locale} new fixture`).toBe(true);
    }
  });

  it.each(ALL_LOCALES)('%s replaces the old single-switch description', (locale) => {
    const value = LOCALES[locale].teamAutoContinueEnabledDesc;
    expect(value, `${locale}.teamAutoContinueEnabledDesc`).not.toBe(OLD_DESC[locale]);
  });

  it.each(ALL_LOCALES)('%s carries the reviewed copy verbatim', (locale) => {
    expect(LOCALES[locale].teamAutoContinueEnabledDesc, `${locale}.teamAutoContinueEnabledDesc`).toBe(NEW_DESC[locale]);
  });

  it('zh-CN explains the global master switch, per-team default-off and both-switches-on', () => {
    const zh = LOCALES['zh-CN'].teamAutoContinueEnabledDesc;
    expect(zh).toContain('全局总开关（默认开启）');
    expect(zh).toContain('只决定是否允许自动续跑');
    expect(zh).toContain('每个团队默认关闭');
    expect(zh).toContain('「开启自动续跑」');
    expect(zh).toContain('两层都开才自动续跑');
    expect(zh).toContain('团队页也不再显示自动续跑入口');
    expect(zh).toContain('不弹桌面通知');
  });

  it('en-US explains the global master switch, per-team default-off and both-switches-on', () => {
    const en = LOCALES['en-US'].teamAutoContinueEnabledDesc;
    expect(en).toContain('Global master switch (on by default)');
    expect(en).toContain('it only allows auto-continue');
    expect(en).toContain('Each team starts off');
    expect(en).toContain('"Turn on auto-continue"');
    expect(en).toContain('both must be on');
    expect(en).toContain('hides the auto-continue entry on team pages');
    expect(en).not.toContain('In team sessions, automatically continue to the next turn');
  });
});
