/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TeamAutonomyBudget } from '@/common/types/team/teamTypes';
import { Button, Message } from '@arco-design/web-react';
import {
  Attention,
  CheckOne,
  Close,
  Down,
  Info,
  Pause,
  Play,
  Refresh,
  SquareSmall,
  Time,
  Timer,
} from '@icon-park/react';
import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { computePanelPosition } from '../skills/panelAnchor';
import type { TeamLongRunConfirmCard } from '../hooks/useTeamLongRunConfirm';
import {
  deriveTeamAutonomyBarState,
  formatAutonomyElapsedMs,
  formatAutonomyHours,
  formatAutonomyRemainingMs,
  isAutonomyNearLimit,
  type TeamAutonomyBarState,
  type TeamAutonomyOffStopReason,
  type TeamAutonomyTimeUnits,
  type TeamAutonomyView,
} from '../hooks/teamAutonomyView';
import styles from './TeamAutonomyStatus.module.css';

export type TeamAutonomyStatusProps = {
  /** Output of `deriveTeamAutonomyView(state, { sessionStopped })`. */
  view: TeamAutonomyView;
  /** Confirm-card snapshot from `useTeamLongRunConfirm` (only `card` drives the derived state). */
  confirm?: {
    card: TeamLongRunConfirmCard | null;
  };
  /** Stop auto-continue: POST /api/teams/{id}/autonomy/stop. */
  onStop: () => Promise<unknown>;
  /** Resume auto-continue: PATCH /api/teams/{id}/autonomy { paused: false }. */
  onResume: () => Promise<unknown>;
  /** P5-1600: explicit enable — PATCH /api/teams/{id}/autonomy { enabled: true }. */
  onEnable: () => Promise<unknown>;
  /** Navigate from the pending popover to the in-conversation confirmation card. */
  onViewConfirm?: () => void;
};

type Density = 'wide' | 'compact' | 'icon';
type Tone = 'primary' | 'warning' | 'danger' | 'success' | 'tertiary';

// Matches P5-1172 design §4.1; changing thresholds requires re-checking de-DE / ru-RU widths.
export const DENSITY_WIDE_MIN = 920;
export const DENSITY_COMPACT_MIN = 760;

export const densityForWidth = (width: number): Density => {
  if (!Number.isFinite(width) || width < DENSITY_COMPACT_MIN) return 'icon';
  return width >= DENSITY_WIDE_MIN ? 'wide' : 'compact';
};

const REMAINING_REFRESH_MS = 30_000;
const POPOVER_WIDTH = 340;
const POPOVER_MAX_HEIGHT = 440;

/** P5-1600 Q9: localStorage key for the one-time opt-in notice, scoped per team. */
export const OPT_IN_NOTICE_SEEN_KEY_PREFIX = 'team.autonomy.optInNoticeSeen.';

const readOptInNoticeSeen = (teamId: string | null): boolean => {
  if (!teamId || typeof localStorage === 'undefined') return true;
  try {
    return localStorage.getItem(`${OPT_IN_NOTICE_SEEN_KEY_PREFIX}${teamId}`) === '1';
  } catch {
    return true;
  }
};

const TONE_CLASS: Record<Tone, string> = {
  primary: styles.tonePrimary,
  warning: styles.toneWarning,
  danger: styles.toneDanger,
  success: styles.toneSuccess,
  tertiary: styles.toneTertiary,
};

type StateVisual = { Icon: typeof CheckOne; tone: Tone };

const stateVisual = (state: TeamAutonomyBarState): StateVisual => {
  switch (state.kind) {
    case 'pending':
      return { Icon: Timer, tone: 'warning' };
    case 'approved':
      return { Icon: CheckOne, tone: 'success' };
    case 'running':
      return { Icon: Refresh, tone: 'primary' };
    case 'paused':
      return { Icon: Pause, tone: 'warning' };
    case 'stopped':
      if (state.reason === 'goal_complete') return { Icon: CheckOne, tone: 'success' };
      if (state.reason === 'error_terminal') return { Icon: Attention, tone: 'danger' };
      if (state.reason === 'unknown') return { Icon: Info, tone: 'tertiary' };
      return { Icon: Info, tone: 'warning' };
    case 'off':
      return { Icon: Info, tone: 'tertiary' };
    default:
      return { Icon: Info, tone: 'tertiary' };
  }
};

const chipIcon = (Icon: typeof Time) => (
  <Icon size={12} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
);

const pillToneClass = (kind: TeamAutonomyBarState['kind']): string => {
  switch (kind) {
    case 'pending':
      return styles.pillPending;
    case 'running':
      return styles.pillRunning;
    case 'paused':
      return styles.pillPaused;
    case 'approved':
      return styles.pillApproved;
    case 'off':
      return styles.pillNeutral;
    default:
      return styles.pillNeutral;
  }
};

/**
 * P5-1172: team auto-continue / long-running status pill mounted in the team
 * page title bar (`headerExtra`, first item). A 26px pill (28px icon-pill under
 * `icon` density) opens an anchored non-modal dialog with budget chips and
 * state details; pending is status-only and links to the in-conversation
 * confirmation card. Pure presentation: state is derived by
 * `deriveTeamAutonomyBarState`; the confirm state machine stays in
 * `useTeamLongRunConfirm`.
 */
const TeamAutonomyStatus: React.FC<TeamAutonomyStatusProps> = ({
  view,
  confirm,
  onStop,
  onResume,
  onEnable,
  onViewConfirm,
}) => {
  const { t } = useTranslation();
  const idPrefix = useId();
  const popoverId = `${idPrefix}-popover`;
  const popTitleId = `${idPrefix}-title`;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const stoppingRef = useRef(false);
  const resumingRef = useRef(false);
  const enablingRef = useRef(false);

  const [dismissedKeys, setDismissedKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [density, setDensity] = useState<Density>('icon');
  const [stopping, setStopping] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [enabling, setEnabling] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [position, setPosition] = useState<{ left: number; top: number }>({ left: 8, top: 60 });
  const [deadlineAt, setDeadlineAt] = useState<number | null>(() =>
    view.kind === 'running' && view.remainingMin !== null ? Date.now() + view.remainingMin * 60_000 : null
  );

  const state = useMemo(() => deriveTeamAutonomyBarState(view, confirm?.card ?? null), [view, confirm?.card]);
  const dismissKey =
    state.kind === 'stopped' || state.kind === 'rejected' || state.kind === 'expired' ? state.dismissKey : null;
  const visible = state.kind !== 'hidden' && !(dismissKey !== null && dismissedKeys.has(dismissKey));
  const effectiveKind: TeamAutonomyBarState['kind'] = visible ? state.kind : 'hidden';

  // P5-1600 Q9: one-time opt-in notice, scoped by team id. Seen is re-read when the
  // off view switches to another team; enabling or "got it" records it.
  const optInTeamId = state.kind === 'off' ? state.teamId : null;
  const [optInSeen, setOptInSeen] = useState(() => readOptInNoticeSeen(optInTeamId));
  useEffect(() => {
    setOptInSeen(readOptInNoticeSeen(optInTeamId));
  }, [optInTeamId]);
  const markOptInSeen = useCallback(() => {
    if (!optInTeamId) return;
    try {
      localStorage.setItem(`${OPT_IN_NOTICE_SEEN_KEY_PREFIX}${optInTeamId}`, '1');
    } catch {
      // Storage unavailable: keep the in-memory flag so the notice still goes away.
    }
    setOptInSeen(true);
  }, [optInTeamId]);

  const units: TeamAutonomyTimeUnits = useMemo(
    () => ({ hour: t('team.autonomy.unitHour'), minute: t('team.autonomy.unitMinute') }),
    [t]
  );

  // Density follows the measured title bar width (mobile Portal has no `.chat-layout-header` → icon).
  useEffect(() => {
    if (!visible) return;
    const root = rootRef.current;
    const header = root?.closest('.chat-layout-header') as HTMLElement | null;
    if (!header) {
      setDensity('icon');
      return;
    }
    const measure = (width?: number) => {
      const measured =
        typeof width === 'number' && Number.isFinite(width) && width > 0 ? width : header.getBoundingClientRect().width;
      setDensity(densityForWidth(measured));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const borderBox = entry?.borderBoxSize?.[0]?.inlineSize;
      const rectWidth =
        typeof borderBox === 'number' && Number.isFinite(borderBox)
          ? borderBox
          : entry?.target?.getBoundingClientRect?.().width;
      if (typeof rectWidth === 'number' && Number.isFinite(rectWidth)) measure(rectWidth);
    });
    observer.observe(header);
    return () => observer.disconnect();
  }, [visible]);

  const runningRemainingMin = view.kind === 'running' ? view.remainingMin : null;

  // Re-anchor the countdown whenever a fresh derived view arrives.
  useEffect(() => {
    if (view.kind === 'running' && runningRemainingMin !== null) {
      const anchorNow = Date.now();
      setDeadlineAt(anchorNow + runningRemainingMin * 60_000);
      setNow(anchorNow);
    } else {
      setDeadlineAt(null);
    }
  }, [view, runningRemainingMin]);

  // 30s refresh only while running with a visible countdown; paused while the
  // document is hidden and recomputed immediately when it becomes visible again.
  useEffect(() => {
    if (view.kind !== 'running' || deadlineAt === null) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };
    const start = () => {
      if (timer === null) timer = setInterval(() => setNow(Date.now()), REMAINING_REFRESH_MS);
    };
    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        stop();
      } else {
        setNow(Date.now());
        start();
      }
    };
    if (typeof document === 'undefined' || !document.hidden) start();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      stop();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [deadlineAt, view.kind]);

  const closePopover = useCallback((restoreFocus: boolean) => {
    setPopoverOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // Auto-close on transitions whose popover content no longer applies (§5.5).
  const prevKindRef = useRef<TeamAutonomyBarState['kind']>(effectiveKind);
  useEffect(() => {
    const previous = prevKindRef.current;
    prevKindRef.current = effectiveKind;
    if (!popoverOpen) return;
    const focusInPopover = popRef.current?.contains(document.activeElement) ?? false;
    if (effectiveKind === 'hidden' || effectiveKind === 'approved') {
      setPopoverOpen(false);
      if (focusInPopover && effectiveKind !== 'hidden') triggerRef.current?.focus();
      return;
    }
    if (previous === 'pending' && effectiveKind !== 'pending') {
      setPopoverOpen(false);
      if (focusInPopover) triggerRef.current?.focus();
      return;
    }
    if ((effectiveKind === 'rejected' || effectiveKind === 'expired') && previous !== effectiveKind) {
      setPopoverOpen(false);
      if (focusInPopover) triggerRef.current?.focus();
      return;
    }
    if (previous !== effectiveKind && popRef.current && !popRef.current.contains(document.activeElement)) {
      popRef.current.focus();
    }
  }, [effectiveKind, popoverOpen]);

  // Focus the popover container on open.
  useEffect(() => {
    if (!popoverOpen) return;
    const raf = requestAnimationFrame(() => {
      if (popRef.current?.contains(document.activeElement)) return;
      popRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [popoverOpen]);

  // Esc closes and returns focus to the pill (§5.4).
  useEffect(() => {
    if (!popoverOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      closePopover(true);
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [closePopover, popoverOpen]);

  // Outside pointerdown closes without stealing focus (§5.4).
  useEffect(() => {
    if (!popoverOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (popRef.current?.contains(event.target)) return;
      if (triggerRef.current?.contains(event.target)) return;
      setPopoverOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [popoverOpen]);

  const updatePosition = useCallback(() => {
    const anchor = triggerRef.current ?? rootRef.current;
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const measuredHeight = popRef.current?.getBoundingClientRect().height ?? 0;
    const panel = {
      width: Math.min(POPOVER_WIDTH, vw - 16),
      height: measuredHeight > 0 ? measuredHeight : Math.min(POPOVER_MAX_HEIGHT, vh * 0.6),
    };
    const rect = anchor?.getBoundingClientRect() ?? null;
    const rtl = anchor ? getComputedStyle(anchor).direction === 'rtl' : false;
    setPosition(computePanelPosition(rect, panel, { width: vw, height: vh }, rtl));
  }, []);

  // Layout effect so the first painted frame already uses the anchored position.
  useLayoutEffect(() => {
    if (!popoverOpen) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [popoverOpen, updatePosition]);

  const handleStop = useCallback(async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    setStopping(true);
    try {
      await onStop();
    } catch {
      // The caller (useTeamAutonomy.stop) already toasted + reconciled; just release loading.
    } finally {
      stoppingRef.current = false;
      setStopping(false);
    }
  }, [onStop]);

  const handleResume = useCallback(async () => {
    if (resumingRef.current) return;
    resumingRef.current = true;
    setResuming(true);
    try {
      await onResume();
    } catch {
      // The caller (useTeamAutonomy.resume) already toasted; stay paused.
    } finally {
      resumingRef.current = false;
      setResuming(false);
    }
  }, [onResume]);

  const handleEnable = useCallback(async () => {
    if (enablingRef.current) return;
    enablingRef.current = true;
    setEnabling(true);
    // P5-1600 Q9: turning auto-continue on also counts as having seen the notice.
    markOptInSeen();
    try {
      await onEnable();
    } catch {
      // The caller (useTeamAutonomy.enable) already toasted + reconciled; just release loading.
    } finally {
      enablingRef.current = false;
      setEnabling(false);
    }
  }, [markOptInSeen, onEnable]);

  const handleDismiss = useCallback(
    (kind: 'stopped' | 'rejected' | 'expired', key: string) => {
      setDismissedKeys((prev) => new Set(prev).add(key));
      setPopoverOpen(false);
      if (kind === 'stopped') Message.info(t('team.autonomy.dismissToast'));
    },
    [t]
  );

  if (!visible) return null;

  // ── Derived texts ────────────────────────────────────────────────────────
  // P5-1600: off-state display priority — one-time opt-in notice → last stop reason
  // (dismissible back to the plain off pill) → plain off label. The enable action
  // stays available in every off variant.
  const offNoticeDismissed =
    state.kind === 'off' && state.dismissKey !== undefined && dismissedKeys.has(state.dismissKey);
  const showOptInNotice = state.kind === 'off' && !optInSeen;
  const showOffStopReason =
    state.kind === 'off' && !showOptInNotice && state.lastStopReason !== undefined && !offNoticeDismissed;

  const formatDuration = (hours: number): string | null => (hours > 0 ? formatAutonomyHours(hours, units) : null);

  const offStopReasonText = (reason: TeamAutonomyOffStopReason, reasonBudget: TeamAutonomyBudget): string => {
    switch (reason) {
      case 'goal_complete':
        return t('team.autonomy.stoppedCompleted');
      case 'max_turns':
        return t('team.autonomy.stoppedMaxTurns', { max: reasonBudget.max_turns });
      case 'max_wall_clock':
        return t('team.autonomy.stoppedMaxDuration', {
          duration: formatAutonomyHours(reasonBudget.max_wall_clock_hours, units) ?? '',
        });
      case 'no_progress':
        return t('team.autonomy.stoppedNoProgress', { max: reasonBudget.max_no_progress });
      case 'error_terminal':
        return t('team.autonomy.stoppedError');
      default:
        return t('team.autonomy.stoppedGeneric');
    }
  };

  const buildBudgetSummary = (budget: TeamAutonomyBudget | null): string | null => {
    if (!budget) return null;
    const duration = formatDuration(budget.max_wall_clock_hours);
    if (!duration || budget.max_turns <= 0 || budget.max_no_progress <= 0) return null;
    return t('team.autonomy.budgetSummary', {
      maxTurns: budget.max_turns,
      duration,
      maxNoProgress: budget.max_no_progress,
    });
  };

  let label = '';
  let fullText = '';
  let detailText: string | null = null;
  let popTitle = '';
  let budgetSummary: string | null = null;
  const iconNode = (size: number) => {
    const { Icon, tone } = stateVisual(state);
    return (
      <span className={`${styles.pillIcon} ${TONE_CLASS[tone]}`} aria-hidden='true'>
        <Icon size={size} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
      </span>
    );
  };

  if (state.kind === 'pending') {
    label = t('team.longRunConfirm.waitingConfirm');
    fullText = label;
    popTitle = label;
    budgetSummary = buildBudgetSummary(state.budget);
  } else if (state.kind === 'approved') {
    label = t('team.longRunConfirm.approved');
    fullText = label;
    popTitle = label;
  } else if (state.kind === 'running') {
    label =
      state.current === 0 || state.max <= 0
        ? t('team.autonomy.runningIdle')
        : t('team.autonomy.running', { current: state.current, max: state.max });
    fullText = label;
    popTitle = label;
    budgetSummary = buildBudgetSummary(state.budget);
  } else if (state.kind === 'paused') {
    label = t('team.autonomy.paused');
    const reasonText =
      state.reason === 'user_stop'
        ? t('team.autonomy.pausedReasonUserStop')
        : state.reason === 'user_cancel'
          ? t('team.autonomy.pausedReasonUserCancel')
          : null;
    detailText = [reasonText, t('team.autonomy.pausedHint')].filter(Boolean).join(' · ');
    fullText = detailText ? `${label} · ${detailText}` : label;
    popTitle = label;
    budgetSummary = buildBudgetSummary(state.budget);
  } else if (state.kind === 'off') {
    detailText = t('team.autonomy.enableTooltip');
    if (showOptInNotice) {
      budgetSummary = buildBudgetSummary(state.budget);
      label = t('team.autonomy.optInNotice');
      fullText = label;
      popTitle = label;
    } else if (showOffStopReason && state.lastStopReason) {
      // Mirrors the stopped notice: the reason is the title, no budget suffix.
      label = t('team.autonomy.stoppedGeneric');
      const reasonText = offStopReasonText(state.lastStopReason, state.budget);
      fullText = reasonText;
      popTitle = reasonText;
    } else {
      budgetSummary = buildBudgetSummary(state.budget);
      label = t('team.autonomy.offLabel');
      fullText = label;
      popTitle = label;
    }
  } else if (state.kind === 'stopped') {
    label = t('team.autonomy.stoppedGeneric');
    let reasonText: string;
    switch (state.reason) {
      case 'goal_complete':
        reasonText = t('team.autonomy.stoppedCompleted');
        break;
      case 'max_turns':
        reasonText = t('team.autonomy.stoppedMaxTurns', { max: state.budget.max_turns });
        break;
      case 'max_wall_clock':
        reasonText = t('team.autonomy.stoppedMaxDuration', {
          duration: formatAutonomyHours(state.budget.max_wall_clock_hours, units) ?? '',
        });
        break;
      case 'no_progress':
        reasonText = t('team.autonomy.stoppedNoProgress', { max: state.budget.max_no_progress });
        break;
      case 'error_terminal':
        reasonText = t('team.autonomy.stoppedError');
        break;
      default:
        reasonText = t('team.autonomy.stoppedGeneric');
    }
    fullText = reasonText;
    popTitle = reasonText;
  } else if (state.kind === 'rejected') {
    label = t('team.longRunConfirm.rejected');
    fullText = label;
    popTitle = label;
  } else {
    // expired
    label = t('team.longRunConfirm.expired');
    fullText = label;
    popTitle = label;
  }

  const announceText = [fullText, budgetSummary].filter(Boolean).join(' · ');
  const pillTitle = budgetSummary ? `${fullText} · ${budgetSummary}` : fullText;

  const isRunning = state.kind === 'running';
  const runningRemainingMs = isRunning && deadlineAt !== null ? Math.max(0, deadlineAt - now) : null;
  const runningRemainingText =
    runningRemainingMs !== null ? formatAutonomyRemainingMs(runningRemainingMs, units) : null;
  // P5-1374: near-limit and the accessible name follow the same live countdown
  // as the visible remaining text (30s ticks + visibility re-sync), not the view
  // snapshot; turn/no-progress thresholds still come from `state` (event-driven).
  const nearLimitRemainingMin =
    runningRemainingMs !== null ? runningRemainingMs / 60_000 : isRunning ? state.remainingMin : null;
  const nearLimit = isRunning && isAutonomyNearLimit(state, nearLimitRemainingMin);
  const runningBudgetMs = isRunning ? state.budget.max_wall_clock_hours * 3_600_000 : 0;
  const runningBudgetText = isRunning ? (formatAutonomyHours(state.budget.max_wall_clock_hours, units) ?? '') : '';
  const runningUsedMs =
    isRunning && runningRemainingMs !== null && runningBudgetMs > 0
      ? Math.max(0, runningBudgetMs - runningRemainingMs)
      : null;
  const runningUsedText = runningUsedMs !== null ? formatAutonomyElapsedMs(runningUsedMs, units) : null;
  const runningUsedPercent =
    runningUsedMs !== null && runningBudgetMs > 0
      ? Math.min(100, Math.max(0, Math.round((runningUsedMs / runningBudgetMs) * 100)))
      : null;
  const nearLimitHint = nearLimit ? t('team.autonomy.nearLimitHint') : null;
  const pillTimeText =
    isRunning && runningRemainingText ? t('team.autonomy.remainingTime', { time: runningRemainingText }) : null;
  const triggerAriaLabel = isRunning ? [fullText, pillTimeText, nearLimitHint].filter(Boolean).join(' · ') : fullText;
  const triggerTitle = nearLimitHint ? `${pillTitle} · ${nearLimitHint}` : pillTitle;
  const pillStatusText = isRunning ? t('team.autonomy.runningIdle') : label;
  const showPillTime = density === 'wide' && pillTimeText !== null;

  const interactive = state.kind !== 'approved';
  const isIconDensity = density === 'icon';
  const showInline = !isIconDensity;

  // ── Budget chips (popover only) ──────────────────────────────────────────
  const chipNodes: React.ReactNode[] = [];
  const pushChip = (key: string, testId: string, icon: React.ReactNode, value: string, title: string) => {
    chipNodes.push(
      <span key={key} className={styles.budgetItem} title={title} data-testid={testId}>
        {icon}
        <span>{value}</span>
      </span>
    );
  };
  if (state.kind === 'pending' && state.budget) {
    const budget = state.budget;
    const durationText = formatDuration(budget.max_wall_clock_hours);
    if (budget.max_turns > 0) {
      pushChip(
        'turns',
        'team-autonomy-budget-turns',
        chipIcon(Refresh),
        `${budget.max_turns}`,
        t('team.autonomy.budgetTurnsMax', { max: budget.max_turns })
      );
    }
    if (durationText) {
      pushChip(
        'time',
        'team-autonomy-budget-time',
        chipIcon(Time),
        durationText,
        t('team.autonomy.budgetTimeMax', { duration: durationText })
      );
    }
    if (budget.max_no_progress > 0) {
      pushChip(
        'no-progress',
        'team-autonomy-budget-no-progress',
        chipIcon(Attention),
        `${budget.max_no_progress}`,
        t('team.autonomy.budgetNoProgressMax', { max: budget.max_no_progress })
      );
    }
  } else if (state.kind === 'running') {
    // Time moved into the labelled time block (§3.4); only no-progress stays a chip.
    if (state.noProgress >= 1) {
      pushChip(
        'no-progress',
        'team-autonomy-budget-no-progress',
        chipIcon(Attention),
        `${state.noProgress}/${state.maxNoProgress}`,
        t('team.autonomy.budgetNoProgressProgress', { count: state.noProgress, max: state.maxNoProgress })
      );
    }
  } else if (state.kind === 'paused') {
    const durationText = formatDuration(state.budget.max_wall_clock_hours);
    if (state.maxTurns > 0) {
      pushChip(
        'turns',
        'team-autonomy-budget-turns',
        chipIcon(Refresh),
        `${state.turnsUsed}/${state.maxTurns}`,
        t('team.autonomy.budgetTurnsProgress', { count: state.turnsUsed, max: state.maxTurns })
      );
    }
    if (durationText) {
      pushChip(
        'time',
        'team-autonomy-budget-time',
        chipIcon(Time),
        durationText,
        t('team.autonomy.budgetTimeMax', { duration: durationText })
      );
    }
    if (state.budget.max_no_progress > 0) {
      pushChip(
        'no-progress',
        'team-autonomy-budget-no-progress',
        chipIcon(Attention),
        `${state.budget.max_no_progress}`,
        t('team.autonomy.budgetNoProgressMax', { max: state.budget.max_no_progress })
      );
    }
  } else if (state.kind === 'off') {
    // P5-1600: show the budget the next explicit enable will start with.
    const budget = state.budget;
    const durationText = formatDuration(budget.max_wall_clock_hours);
    if (budget.max_turns > 0) {
      pushChip(
        'turns',
        'team-autonomy-budget-turns',
        chipIcon(Refresh),
        `${budget.max_turns}`,
        t('team.autonomy.budgetTurnsMax', { max: budget.max_turns })
      );
    }
    if (durationText) {
      pushChip(
        'time',
        'team-autonomy-budget-time',
        chipIcon(Time),
        durationText,
        t('team.autonomy.budgetTimeMax', { duration: durationText })
      );
    }
    if (budget.max_no_progress > 0) {
      pushChip(
        'no-progress',
        'team-autonomy-budget-no-progress',
        chipIcon(Attention),
        `${budget.max_no_progress}`,
        t('team.autonomy.budgetNoProgressMax', { max: budget.max_no_progress })
      );
    }
  }

  // ── Pill trigger ─────────────────────────────────────────────────────────
  const strongPill = state.kind === 'running' || state.kind === 'paused' || state.kind === 'approved';
  const pillClassName = `${styles.pill} ${strongPill ? styles.pillStrong : ''} ${pillToneClass(state.kind)} ${isIconDensity ? styles.iconPill : ''}`;
  const triggerContent = (
    <>
      {iconNode(isIconDensity ? 16 : 14)}
      {!isIconDensity ? <span className={styles.pillLabel}>{pillStatusText}</span> : null}
      {showPillTime ? (
        <>
          <span className={styles.pillSep} aria-hidden='true'>
            ·
          </span>
          <span className={styles.pillTime} data-testid='team-autonomy-pill-time'>
            {pillTimeText}
          </span>
        </>
      ) : null}
      {!isIconDensity && interactive ? (
        <span className={styles.chev} aria-hidden='true'>
          <Down size={12} theme='outline' strokeWidth={4} />
        </span>
      ) : null}
      {nearLimit ? <span className={styles.nearDot} data-testid='team-autonomy-near-dot' aria-hidden='true' /> : null}
    </>
  );

  const trigger = interactive ? (
    <button
      ref={triggerRef}
      type='button'
      className={pillClassName}
      data-testid='team-autonomy-trigger'
      aria-haspopup='dialog'
      aria-expanded={popoverOpen}
      aria-controls={popoverOpen ? popoverId : undefined}
      aria-label={triggerAriaLabel}
      title={triggerTitle}
      onClick={() => setPopoverOpen((open) => !open)}
    >
      {triggerContent}
    </button>
  ) : (
    <span className={pillClassName} data-testid='team-autonomy-trigger' title={triggerTitle}>
      {triggerContent}
      {isIconDensity ? <span className='sr-only'>{fullText}</span> : null}
    </span>
  );

  // ── Inline action (at most one; pending has none) ────────────────────────
  // running / paused show a prominent labelled button at every density; the
  // receipt states keep the compact icon button (wide/compact only).
  let inlineAction: React.ReactNode = null;
  if (state.kind === 'running') {
    inlineAction = (
      <button
        type='button'
        className={`${styles.stopBtn} ${isIconDensity ? styles.stopBtnIcon : ''}`}
        aria-label={t('team.autonomy.stop')}
        title={t('team.autonomy.stopTooltip')}
        disabled={stopping}
        data-loading={stopping ? 'true' : undefined}
        onClick={() => void handleStop()}
        data-testid='team-autonomy-stop'
      >
        {stopping ? (
          <span className={styles.spinner} aria-hidden='true' />
        ) : (
          <SquareSmall
            size={isIconDensity ? 14 : 12}
            theme='outline'
            strokeWidth={4}
            fill='currentColor'
            aria-hidden='true'
          />
        )}
        {!isIconDensity ? <span>{t('team.autonomy.stopShort')}</span> : null}
      </button>
    );
  } else if (state.kind === 'paused') {
    inlineAction = (
      <button
        type='button'
        className={`${styles.resumeBtn} ${isIconDensity ? styles.resumeBtnIcon : ''}`}
        aria-label={t('team.autonomy.resume')}
        title={t('team.autonomy.resume')}
        disabled={resuming}
        data-loading={resuming ? 'true' : undefined}
        onClick={() => void handleResume()}
        data-testid='team-autonomy-resume'
      >
        {resuming ? (
          <span className={styles.spinner} aria-hidden='true' />
        ) : (
          <Play size={isIconDensity ? 14 : 12} fill='currentColor' aria-hidden='true' />
        )}
        {!isIconDensity ? <span>{t('team.autonomy.resumeShort')}</span> : null}
      </button>
    );
  } else if (state.kind === 'off') {
    // P5-1600: explicit enable is the primary action in every off variant. The
    // one-time notice adds "got it"; a dismissed stop reason adds a close button.
    const offDismissKey = showOffStopReason ? state.dismissKey : undefined;
    inlineAction = (
      <>
        <button
          type='button'
          className={`${styles.resumeBtn} ${isIconDensity ? styles.resumeBtnIcon : ''}`}
          aria-label={t('team.autonomy.enable')}
          title={t('team.autonomy.enableTooltip')}
          disabled={enabling}
          data-loading={enabling ? 'true' : undefined}
          onClick={() => void handleEnable()}
          data-testid='team-autonomy-enable'
        >
          {enabling ? (
            <span className={styles.spinner} aria-hidden='true' />
          ) : (
            <Play size={isIconDensity ? 14 : 12} fill='currentColor' aria-hidden='true' />
          )}
          {!isIconDensity ? <span>{t('team.autonomy.enable')}</span> : null}
        </button>
        {showOptInNotice ? (
          <button
            type='button'
            className={styles.noticeBtn}
            onClick={markOptInSeen}
            aria-label={t('team.autonomy.optInNoticeDismiss')}
            title={t('team.autonomy.optInNoticeDismiss')}
            data-testid='team-autonomy-opt-in-dismiss'
          >
            {t('team.autonomy.optInNoticeDismiss')}
          </button>
        ) : offDismissKey ? (
          <button
            type='button'
            className={styles.iconBtn}
            aria-label={t('team.autonomy.dismiss')}
            title={t('team.autonomy.dismiss')}
            onClick={() => handleDismiss('stopped', offDismissKey)}
            data-testid='team-autonomy-dismiss'
          >
            <Close size={14} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
          </button>
        ) : null}
      </>
    );
  } else if (showInline) {
    if (state.kind === 'stopped') {
      inlineAction = (
        <button
          type='button'
          className={styles.iconBtn}
          aria-label={t('team.autonomy.dismiss')}
          title={t('team.autonomy.dismiss')}
          onClick={() => handleDismiss('stopped', state.dismissKey)}
          data-testid='team-autonomy-dismiss'
        >
          <Close size={14} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
        </button>
      );
    } else if (state.kind === 'rejected' || state.kind === 'expired') {
      const dismissLabel = t('team.autonomy.dismissGeneric');
      inlineAction = (
        <button
          type='button'
          className={styles.iconBtn}
          aria-label={dismissLabel}
          title={dismissLabel}
          onClick={() => handleDismiss(state.kind, state.dismissKey)}
          data-testid='team-autonomy-dismiss'
        >
          <Close size={14} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
        </button>
      );
    }
  }

  const busy = stopping || resuming || enabling;

  // ── Popover body ─────────────────────────────────────────────────────────
  const renderPopover = () => {
    let actions: React.ReactNode = null;
    let pendingBlock: React.ReactNode = null;
    let hintNode: React.ReactNode = null;
    let timeBlockNode: React.ReactNode = null;
    let nearLimitNode: React.ReactNode = null;

    if (state.kind === 'pending') {
      const budget = state.budget;
      const durationText = budget ? (formatAutonomyHours(budget.max_wall_clock_hours, units) ?? '') : '';
      pendingBlock = (
        <div className={styles.popSection} data-testid='team-autonomy-details'>
          <span className={styles.popSectionTitle}>{t('team.longRunConfirm.title')}</span>
          <span className={styles.popDesc}>{t('team.longRunConfirm.desc')}</span>
          {budget ? (
            <div className={styles.budgetRows} data-testid='team-autonomy-details-budget'>
              <span className={styles.budgetRowsTitle}>{t('team.longRunConfirm.budgetTitle')}</span>
              <div className={styles.budgetRow}>
                <span className={styles.budgetRowLabel}>{t('settings.teamAutoContinueMaxTurns')}</span>
                <span className={styles.budgetRowValue}>
                  {`${budget.max_turns} ${t('settings.teamAutoContinueUnitTurns')}`}
                </span>
              </div>
              <div className={styles.budgetRow}>
                <span className={styles.budgetRowLabel}>{t('settings.teamAutoContinueMaxDuration')}</span>
                <span className={styles.budgetRowValue}>{durationText}</span>
              </div>
              <div className={styles.budgetRow}>
                <span className={styles.budgetRowLabel}>{t('settings.teamAutoContinueMaxNoProgress')}</span>
                <span className={styles.budgetRowValue}>
                  {`${budget.max_no_progress} ${t('settings.teamAutoContinueUnitTimes')}`}
                </span>
              </div>
            </div>
          ) : null}
          <div className={styles.notes}>
            <span className={styles.note}>· {t('team.longRunConfirm.noteStop')}</span>
            <span className={styles.note}>· {t('team.longRunConfirm.noteNoNotification')}</span>
          </div>
        </div>
      );
      hintNode = <span className={styles.popHint}>{t('team.longRunConfirm.confirmInConversation')}</span>;
      actions = (
        <div className={styles.popActions}>
          <Button
            type='primary'
            size='small'
            className={styles.primaryMini}
            onClick={() => {
              closePopover(false);
              onViewConfirm?.();
            }}
            data-testid='team-autonomy-popover-review'
          >
            {t('team.longRunConfirm.viewConfirm')}
          </Button>
        </div>
      );
    } else if (state.kind === 'running') {
      if (runningRemainingText) {
        const usedLabel = runningUsedText ? t('team.autonomy.timeUsed', { time: runningUsedText }) : null;
        timeBlockNode = (
          <div
            className={styles.timeBlock}
            data-testid='team-autonomy-time-block'
            data-near-limit={nearLimit ? 'true' : undefined}
          >
            <div className={styles.timeMainRow}>
              <span
                className={`${styles.timeRemaining} ${nearLimit ? styles.timeRemainingNear : ''}`}
                data-testid='team-autonomy-time-remaining'
                title={t('team.autonomy.budgetTimeRemaining', {
                  time: runningRemainingText,
                  duration: runningBudgetText,
                })}
              >
                <Time size={14} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
                <span>{t('team.autonomy.remainingTime', { time: runningRemainingText })}</span>
              </span>
              <span className={styles.timeBudget} data-testid='team-autonomy-time-budget'>
                {`${t('team.longRunConfirm.budgetTitle')} ${runningBudgetText}`}
              </span>
            </div>
            {runningUsedPercent !== null ? (
              <div
                className={`${styles.timeBar} ${nearLimit ? styles.timeBarNear : ''}`}
                role='progressbar'
                aria-label={t('team.longRunConfirm.budgetTitle')}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={runningUsedPercent}
                aria-valuetext={
                  usedLabel ? `${usedLabel} · ${t('team.longRunConfirm.budgetTitle')} ${runningBudgetText}` : undefined
                }
                data-testid='team-autonomy-time-bar'
              >
                <div className={styles.timeBarFill} style={{ width: `${runningUsedPercent}%` }} />
              </div>
            ) : null}
            {usedLabel ? (
              <span className={styles.timeUsed} data-testid='team-autonomy-time-used'>
                {usedLabel}
              </span>
            ) : null}
          </div>
        );
      }
      if (nearLimitHint) {
        nearLimitNode = (
          <div className={styles.nearLimitRow} data-testid='team-autonomy-near-limit'>
            <Attention size={14} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
            <span>{nearLimitHint}</span>
          </div>
        );
      }
      actions = (
        <div className={styles.popActions}>
          <button
            type='button'
            className={styles.stopBtn}
            disabled={stopping}
            data-loading={stopping ? 'true' : undefined}
            aria-label={t('team.autonomy.stop')}
            title={t('team.autonomy.stopTooltip')}
            onClick={() => void handleStop()}
            data-testid='team-autonomy-popover-stop'
          >
            {stopping ? (
              <span className={styles.spinner} aria-hidden='true' />
            ) : (
              <SquareSmall size={12} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
            )}
            <span>{t('team.autonomy.stop')}</span>
          </button>
        </div>
      );
    } else if (state.kind === 'paused') {
      actions = (
        <div className={styles.popActions}>
          <Button
            type='primary'
            size='small'
            className={styles.primaryMini}
            loading={resuming}
            disabled={resuming}
            onClick={() => void handleResume()}
            data-testid='team-autonomy-popover-resume'
          >
            <Play size={12} fill='currentColor' aria-hidden='true' />
            {t('team.autonomy.resume')}
          </Button>
        </div>
      );
    } else if (state.kind === 'off') {
      const offDismissKey = showOffStopReason ? state.dismissKey : undefined;
      actions = (
        <div className={styles.popActions}>
          {offDismissKey ? (
            <Button
              size='small'
              onClick={() => handleDismiss('stopped', offDismissKey)}
              data-testid='team-autonomy-popover-dismiss'
            >
              {t('common.close')}
            </Button>
          ) : null}
          <Button
            type='primary'
            size='small'
            className={styles.primaryMini}
            loading={enabling}
            disabled={enabling}
            onClick={() => void handleEnable()}
            data-testid='team-autonomy-popover-enable'
          >
            <Play size={12} fill='currentColor' aria-hidden='true' />
            {t('team.autonomy.enable')}
          </Button>
        </div>
      );
    } else if (state.kind === 'stopped') {
      hintNode = <span className={styles.popHint}>{t('team.autonomy.dismiss')}</span>;
      actions = (
        <div className={styles.popActions}>
          <Button
            size='small'
            onClick={() => handleDismiss('stopped', state.dismissKey)}
            data-testid='team-autonomy-popover-dismiss'
          >
            {t('common.close')}
          </Button>
        </div>
      );
    } else if (state.kind === 'rejected' || state.kind === 'expired') {
      actions = (
        <div className={styles.popActions}>
          <Button
            size='small'
            onClick={() => handleDismiss(state.kind, state.dismissKey)}
            data-testid='team-autonomy-popover-dismiss'
          >
            {t('common.close')}
          </Button>
        </div>
      );
    }

    return createPortal(
      <div
        ref={popRef}
        id={popoverId}
        role='dialog'
        aria-modal='false'
        aria-labelledby={popTitleId}
        tabIndex={-1}
        className={styles.pop}
        style={{ left: position.left, top: position.top }}
        data-testid='team-autonomy-popover'
        data-state={state.kind}
      >
        <div className={styles.popHead}>
          {iconNode(16)}
          <span className={styles.popTitle} id={popTitleId} data-testid='team-autonomy-popover-title'>
            {popTitle}
          </span>
          <button
            type='button'
            className={styles.popClose}
            aria-label={t('common.close')}
            title={t('common.close')}
            onClick={() => closePopover(true)}
            data-testid='team-autonomy-popover-close'
          >
            <Close size={14} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
          </button>
        </div>
        {detailText ? (
          <div className={styles.popDetail} data-testid='team-autonomy-popover-detail'>
            {detailText}
          </div>
        ) : null}
        {timeBlockNode}
        {chipNodes.length > 0 ? (
          <div className={styles.budget} aria-hidden='true' data-testid='team-autonomy-budget'>
            {chipNodes}
          </div>
        ) : null}
        {pendingBlock}
        {nearLimitNode}
        {hintNode}
        {actions}
      </div>,
      document.body
    );
  };

  return (
    <div
      ref={rootRef}
      className={styles.st}
      data-testid='team-autonomy-status'
      data-kind={state.kind}
      data-density={density}
      data-near-limit={nearLimit ? 'true' : undefined}
      tabIndex={-1}
      aria-busy={busy ? 'true' : undefined}
    >
      <div className='sr-only' role='status' aria-live='polite' aria-atomic='true' data-testid='team-autonomy-live'>
        {announceText}
      </div>
      {trigger}
      {inlineAction}
      {popoverOpen ? renderPopover() : null}
    </div>
  );
};

export default TeamAutonomyStatus;
