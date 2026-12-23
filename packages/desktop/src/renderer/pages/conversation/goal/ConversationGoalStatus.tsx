/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TChatConversation } from '@/common/config/storage';
import { DEFAULT_GOAL_BUDGET, type ConversationGoalDto } from '@/common/types/conversation/goalTypes';
import type { TeamAutonomyBudget } from '@/common/types/team/teamTypes';
import type { TeamAutonomyTimeUnits } from '@/common/utils/autonomyTime';
import { Button } from '@arco-design/web-react';
import {
  Attention,
  Caution,
  CheckOne,
  Close,
  Down,
  Info,
  Pause,
  Play,
  Refresh,
  SquareSmall,
  Target,
  Time,
} from '@icon-park/react';
import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { computePanelPosition } from '@/renderer/pages/team/skills/panelAnchor';
import { isLegacyReadOnlyConversationType } from '../utils/conversationRuntime';
import ConversationGoalModal, { type ConversationGoalModalMode } from './ConversationGoalModal';
import {
  deriveConversationGoalUiState,
  deriveGoalAnnounceText,
  deriveGoalBudgetChips,
  deriveGoalBudgetSummary,
  deriveGoalFullText,
  deriveGoalPausedDetail,
  deriveGoalPillLabel,
  deriveGoalPillTitle,
  deriveGoalPopTitle,
  goalActionErrorKey,
  goalDismissKey,
  type GoalActionKind,
  type GoalBudgetChip,
  type GoalErrorKind,
} from './conversationGoalView';
import { useConversationGoal } from './useConversationGoal';
import styles from './ConversationGoalStatus.module.css';

export type ConversationGoalStatusProps = {
  conversation: TChatConversation;
};

type Density = 'wide' | 'compact' | 'icon';
type Tone = 'primary' | 'warning' | 'danger' | 'success' | 'tertiary' | 'neutral';

// Matches P5-1215 §4 (same thresholds as the team status pill; border-box width).
export const GOAL_DENSITY_WIDE_MIN = 920;
export const GOAL_DENSITY_COMPACT_MIN = 760;

export const goalDensityForWidth = (width: number): Density => {
  if (!Number.isFinite(width) || width < GOAL_DENSITY_COMPACT_MIN) return 'icon';
  return width >= GOAL_DENSITY_WIDE_MIN ? 'wide' : 'compact';
};

const REMINDER_REFRESH_MS = 30_000;
const POPOVER_WIDTH = 340;
const POPOVER_MAX_HEIGHT = 440;

const TONE_CLASS: Record<Tone, string> = {
  primary: styles.tonePrimary,
  warning: styles.toneWarning,
  danger: styles.toneDanger,
  success: styles.toneSuccess,
  tertiary: styles.toneTertiary,
  neutral: styles.toneNeutral,
};

type GoalVisual = { Icon: typeof Target; tone: Tone };

const resolveGoalVisual = (
  kind: 'empty' | 'collapsed' | 'active' | 'paused' | 'completed' | 'stopped',
  goal?: ConversationGoalDto
): GoalVisual => {
  if (kind === 'empty' || kind === 'collapsed') return { Icon: Target, tone: 'neutral' };
  if (kind === 'active') return { Icon: Refresh, tone: 'primary' };
  if (kind === 'paused') return { Icon: Pause, tone: 'warning' };
  if (kind === 'completed') return { Icon: CheckOne, tone: 'success' };
  switch (goal?.last_stop_reason) {
    case 'max_turns':
    case 'max_wall_clock':
      return { Icon: Info, tone: 'warning' };
    case 'no_progress':
      return { Icon: Attention, tone: 'warning' };
    case 'error_terminal':
      return { Icon: Attention, tone: 'danger' };
    default:
      return { Icon: Info, tone: 'tertiary' };
  }
};

const pillToneClass = (kind: 'empty' | 'collapsed' | 'active' | 'paused' | 'completed' | 'stopped'): string => {
  if (kind === 'empty') return styles.pillGhost;
  if (kind === 'collapsed') return styles.pillNeutral;
  if (kind === 'active') return styles.pillActive;
  if (kind === 'paused') return styles.pillPaused;
  if (kind === 'completed') return styles.pillCompleted;
  return styles.pillNeutral;
};

const chipIcon = (key: GoalBudgetChip['key']) => {
  const Icon = key === 'turns' ? Refresh : key === 'time' ? Time : Attention;
  return <Icon size={12} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />;
};

type ModalState = { mode: ConversationGoalModalMode; initial?: { text: string; done_criteria?: string } };
type ActionError = { action: GoalActionKind; kind: GoalErrorKind };

/**
 * REQ-055 Phase 2 solo conversation Goal status (P5-1215): a title-bar pill
 * (ghost entry when empty, 26px state pill otherwise) + anchored popover with
 * goal text, done criteria, budget chips, and actions; create/edit uses
 * `ConversationGoalModal`. A single sr-only live region is the only status
 * announcer; visible pills are plain buttons without `role='status'`.
 */
const ConversationGoalStatus: React.FC<ConversationGoalStatusProps> = ({ conversation }) => {
  const { t } = useTranslation();
  const idPrefix = useId();
  const popoverId = `${idPrefix}-popover`;
  const popTitleId = `${idPrefix}-title`;

  const conversationId = conversation.id;
  const goalSupported = useMemo(
    () =>
      !isLegacyReadOnlyConversationType(conversation.type) &&
      (!conversation.source || conversation.source === 'aionui') &&
      !conversation.channel_chat_id,
    [conversation.channel_chat_id, conversation.source, conversation.type]
  );

  const goalApi = useConversationGoal(conversationId, { supported: goalSupported });
  const { createOrUpdate, remove: removeGoal, resume: resumeGoal, stop: stopGoal } = goalApi;

  const [dismissedKeys, setDismissedKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [modalState, setModalState] = useState<ModalState | null>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState<GoalErrorKind | null>(null);
  const [actionBusy, setActionBusy] = useState<GoalActionKind | null>(null);
  const [actionError, setActionError] = useState<ActionError | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [density, setDensity] = useState<Density>('icon');
  const [now, setNow] = useState(() => Date.now());
  const [position, setPosition] = useState<{ left: number; top: number }>({ left: 8, top: 60 });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const deleteBtnRef = useRef<HTMLButtonElement | null>(null);
  const actionBusyRef = useRef(false);
  const modalSubmittingRef = useRef(false);
  const lastActionRef = useRef<GoalActionKind | null>(null);
  const lastModalPayloadRef = useRef<{ text: string; done_criteria?: string } | null>(null);

  const currentGoal = goalApi.goal;
  const ui = useMemo(
    () =>
      deriveConversationGoalUiState({
        supported: goalApi.supported,
        loading: goalApi.loading,
        error: goalApi.error,
        goal: currentGoal,
        dismissedKeys,
      }),
    [currentGoal, dismissedKeys, goalApi.error, goalApi.loading, goalApi.supported]
  );
  const visible = ui.kind !== 'loading' && ui.kind !== 'error';

  const units: TeamAutonomyTimeUnits = useMemo(
    () => ({ hour: t('conversation.goal.unitHour'), minute: t('conversation.goal.unitMinute') }),
    [t]
  );

  // Density follows the measured title bar border-box width (mobile Portal → icon).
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
      setDensity(goalDensityForWidth(measured));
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

  const hasCountdown = Boolean(
    currentGoal &&
    (currentGoal.status === 'active' || currentGoal.status === 'paused') &&
    typeof currentGoal.wall_clock_started_at === 'number' &&
    currentGoal.budget.max_wall_clock_hours > 0
  );
  const wallClockStartedAt = currentGoal?.wall_clock_started_at;
  const goalStatus = currentGoal?.status;

  // 30s countdown tick; paused while the document is hidden, refreshed on visibility.
  useEffect(() => {
    setNow(Date.now());
    if (!hasCountdown) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };
    const start = () => {
      if (timer === null) timer = setInterval(() => setNow(Date.now()), REMINDER_REFRESH_MS);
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
  }, [hasCountdown, goalStatus, wallClockStartedAt]);

  // Reset transient UI on conversation switch.
  useEffect(() => {
    setDismissedKeys(new Set());
    setPopoverOpen(false);
    setModalState(null);
    setModalError(null);
    setConfirmDelete(false);
    setActionError(null);
  }, [conversationId]);

  // goal.stateChanged(goal:null): close popover and modal, show the ghost entry.
  useEffect(() => {
    if (currentGoal) return;
    setPopoverOpen(false);
    setConfirmDelete(false);
    setActionError(null);
    setModalState(null);
    setModalError(null);
  }, [currentGoal]);

  // active ↔ paused keeps the popover open; terminal transitions reset a pending delete confirm.
  const prevStatusRef = useRef<ConversationGoalDto['status'] | null>(null);
  useEffect(() => {
    const previous = prevStatusRef.current;
    const status = currentGoal?.status ?? null;
    prevStatusRef.current = status;
    if (!popoverOpen || !currentGoal) return;
    if (confirmDelete && (status === 'completed' || status === 'stopped') && previous !== status) {
      setConfirmDelete(false);
      popRef.current?.focus();
      return;
    }
    if (previous !== status && popRef.current && !popRef.current.contains(document.activeElement)) {
      popRef.current.focus();
    }
  }, [confirmDelete, currentGoal, popoverOpen]);

  // Error row receives focus when it mounts.
  useEffect(() => {
    if (popoverOpen && actionError) errorRef.current?.focus();
  }, [actionError, popoverOpen]);

  // Focus the popover container on open (the error row keeps focus when present).
  useEffect(() => {
    if (!popoverOpen) return;
    const raf = requestAnimationFrame(() => {
      if (popRef.current?.contains(document.activeElement)) return;
      popRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [popoverOpen]);

  const closePopover = useCallback((restoreFocus: boolean) => {
    setPopoverOpen(false);
    setConfirmDelete(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // Esc: back out of the delete confirm first, otherwise close and restore focus.
  useEffect(() => {
    if (!popoverOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (actionBusyRef.current) return;
      if (confirmDelete) {
        setConfirmDelete(false);
        requestAnimationFrame(() => deleteBtnRef.current?.focus());
        return;
      }
      closePopover(true);
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [closePopover, confirmDelete, popoverOpen]);

  // Outside pointerdown closes without stealing focus.
  useEffect(() => {
    if (!popoverOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (popRef.current?.contains(event.target)) return;
      if (triggerRef.current?.contains(event.target)) return;
      setPopoverOpen(false);
      setConfirmDelete(false);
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

  // Delete confirmation starts with focus on Cancel.
  useEffect(() => {
    if (!popoverOpen || !confirmDelete) return;
    const raf = requestAnimationFrame(() => cancelRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [confirmDelete, popoverOpen]);

  const openCreateModal = useCallback(() => {
    setPopoverOpen(false);
    setModalError(null);
    setModalState({ mode: 'create' });
  }, []);

  const openEditModal = useCallback((goal: ConversationGoalDto) => {
    setPopoverOpen(false);
    setModalError(null);
    setModalState({
      mode: 'edit',
      initial: {
        text: goal.text,
        ...(goal.done_criteria ? { done_criteria: goal.done_criteria } : {}),
      },
    });
  }, []);

  const closeModal = useCallback(() => {
    if (modalSubmittingRef.current) return;
    setModalState(null);
    setModalError(null);
  }, []);

  const handleModalAfterClose = useCallback(() => {
    triggerRef.current?.focus();
  }, []);

  const submitModal = useCallback(
    async (payload: { text: string; done_criteria?: string }) => {
      if (modalSubmittingRef.current) return;
      modalSubmittingRef.current = true;
      lastModalPayloadRef.current = payload;
      setModalSubmitting(true);
      setModalError(null);
      const result = await createOrUpdate(payload);
      modalSubmittingRef.current = false;
      setModalSubmitting(false);
      if (result.ok) {
        setModalState(null);
        setModalError(null);
        return;
      }
      const kind = result.kind ?? 'generic';
      if (kind === 'busy') return;
      if (kind === 'not-found') {
        setModalState(null);
        setModalError(null);
        return;
      }
      setModalError(kind);
    },
    [createOrUpdate]
  );

  const retryModal = useCallback(() => {
    const last = lastModalPayloadRef.current;
    if (last) void submitModal(last);
  }, [submitModal]);

  const executeAction = useCallback(
    async (action: GoalActionKind) => {
      if (actionBusyRef.current) return;
      actionBusyRef.current = true;
      lastActionRef.current = action;
      setActionBusy(action);
      setActionError(null);
      const result =
        action === 'stop' ? await stopGoal() : action === 'resume' ? await resumeGoal() : await removeGoal();
      actionBusyRef.current = false;
      setActionBusy(null);
      if (result.ok) {
        if (action === 'delete') {
          setPopoverOpen(false);
          setConfirmDelete(false);
        }
        return;
      }
      const kind = result.kind ?? 'generic';
      if (kind === 'busy') return;
      if (kind === 'not-found' || kind === 'invalid-state') {
        setPopoverOpen(false);
        setConfirmDelete(false);
        return;
      }
      if (action === 'delete') setConfirmDelete(false);
      setActionError({ action, kind });
    },
    [removeGoal, resumeGoal, stopGoal]
  );

  const retryAction = useCallback(() => {
    const last = lastActionRef.current;
    if (last) void executeAction(last);
  }, [executeAction]);

  const handleCollapse = useCallback(() => {
    if (!currentGoal) return;
    setDismissedKeys((prev) => new Set(prev).add(goalDismissKey(currentGoal)));
    setPopoverOpen(false);
    setConfirmDelete(false);
    setActionError(null);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, [currentGoal]);

  const startDelete = useCallback(() => {
    setActionError(null);
    setConfirmDelete(true);
  }, []);

  const cancelDelete = useCallback(() => {
    if (actionBusyRef.current) return;
    setConfirmDelete(false);
    requestAnimationFrame(() => deleteBtnRef.current?.focus());
  }, []);

  const confirmDeleteAction = useCallback(() => {
    void executeAction('delete');
  }, [executeAction]);

  const handleTriggerClick = useCallback(() => {
    if (popoverOpen) {
      setPopoverOpen(false);
      setConfirmDelete(false);
      return;
    }
    setActionError(null);
    setPopoverOpen(true);
  }, [popoverOpen]);

  if (!visible) return null;

  const stateKind = ui.kind as 'empty' | 'collapsed' | 'active' | 'paused' | 'completed' | 'stopped';
  const goalForState: ConversationGoalDto | undefined = ui.kind === 'empty' ? undefined : ui.goal;

  let pillLabel = '';
  let fullText = '';
  let pillTitle = '';
  let popTitle = '';
  let detailText: string | null = null;
  let announceText = '';
  let chipNodes: GoalBudgetChip[] = [];

  if (ui.kind === 'empty') {
    pillLabel = t('conversation.goal.entry');
    fullText = pillLabel;
    pillTitle = pillLabel;
    announceText = pillLabel;
  } else if (ui.kind === 'collapsed') {
    pillLabel = t('conversation.goal.entryExisting');
    fullText = t('conversation.goal.viewGoal');
    const summary = deriveGoalBudgetSummary(t, ui.goal, units);
    pillTitle = summary ? `${fullText} · ${summary}` : fullText;
    announceText = summary ? `${fullText} · ${summary}` : fullText;
    popTitle = deriveGoalPopTitle(t, ui.goal, units);
    chipNodes = deriveGoalBudgetChips(t, ui.goal, units, now);
  } else {
    const goal = ui.goal;
    pillLabel = deriveGoalPillLabel(t, goal);
    detailText = deriveGoalPausedDetail(t, goal);
    fullText = deriveGoalFullText(t, goal);
    pillTitle = deriveGoalPillTitle(t, goal, units);
    announceText = deriveGoalAnnounceText(t, goal, units);
    popTitle = deriveGoalPopTitle(t, goal, units);
    chipNodes = deriveGoalBudgetChips(t, goal, units, now);
  }

  const isIconDensity = density === 'icon';
  const showInline = !isIconDensity;
  const interactive = ui.kind !== 'empty';
  const iconSize = isIconDensity ? 16 : 14;
  const visual = resolveGoalVisual(stateKind, goalForState);
  const pillIcon = (size: number) => {
    const { Icon, tone: visualTone } = visual;
    return (
      <span className={`${styles.pillIcon} ${TONE_CLASS[visualTone]}`} aria-hidden='true'>
        <Icon size={size} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
      </span>
    );
  };
  const showChevron = interactive && ui.kind !== 'collapsed' && !isIconDensity;
  const pillClass = `${styles.pill} ${pillToneClass(stateKind)} ${isIconDensity ? styles.iconPill : ''}`;
  const triggerContent = (
    <>
      {pillIcon(iconSize)}
      {!isIconDensity ? <span className={styles.pillLabel}>{pillLabel}</span> : null}
      {showChevron ? (
        <span className={styles.chev} aria-hidden='true'>
          <Down size={12} theme='outline' strokeWidth={4} />
        </span>
      ) : null}
    </>
  );

  const trigger =
    ui.kind === 'empty' ? (
      <button
        ref={triggerRef}
        type='button'
        className={pillClass}
        data-testid='goal-trigger'
        aria-label={fullText}
        aria-haspopup='dialog'
        title={fullText}
        onClick={openCreateModal}
      >
        {triggerContent}
      </button>
    ) : (
      <button
        ref={triggerRef}
        type='button'
        className={pillClass}
        data-testid='goal-trigger'
        aria-haspopup='dialog'
        aria-expanded={popoverOpen}
        aria-controls={popoverOpen ? popoverId : undefined}
        aria-label={fullText}
        title={pillTitle}
        onClick={handleTriggerClick}
      >
        {triggerContent}
      </button>
    );

  const stopping = actionBusy === 'stop';
  const resuming = actionBusy === 'resume';
  const deleting = actionBusy === 'delete';
  const busy = stopping || resuming;

  let inlineAction: React.ReactNode = null;
  if (showInline && goalForState) {
    if (ui.kind === 'active') {
      inlineAction = (
        <button
          type='button'
          className={`${styles.iconBtn} ${styles.iconBtnStop}`}
          aria-label={t('conversation.goal.stop')}
          title={t('conversation.goal.stopTooltip')}
          disabled={stopping}
          data-loading={stopping ? 'true' : undefined}
          onClick={() => void executeAction('stop')}
          data-testid='goal-stop'
        >
          {stopping ? (
            <span className={styles.spinner} aria-hidden='true' />
          ) : (
            <SquareSmall size={12} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
          )}
        </button>
      );
    } else if (ui.kind === 'paused') {
      inlineAction = (
        <button
          type='button'
          className={`${styles.iconBtn} ${styles.iconBtnResume}`}
          aria-label={t('conversation.goal.resume')}
          title={t('conversation.goal.resume')}
          disabled={resuming}
          data-loading={resuming ? 'true' : undefined}
          onClick={() => void executeAction('resume')}
          data-testid='goal-resume'
        >
          {resuming ? (
            <span className={styles.spinner} aria-hidden='true' />
          ) : (
            <Play size={12} fill='currentColor' aria-hidden='true' />
          )}
        </button>
      );
    } else if (ui.kind === 'completed' || ui.kind === 'stopped') {
      inlineAction = (
        <button
          type='button'
          className={styles.iconBtn}
          aria-label={t('conversation.goal.collapse')}
          title={t('conversation.goal.collapse')}
          onClick={handleCollapse}
          data-testid='goal-collapse'
        >
          <Close size={12} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
        </button>
      );
    }
  }

  const renderPopover = () => {
    if (!currentGoal) return null;
    let bodyActions: React.ReactNode = null;
    if (confirmDelete) {
      bodyActions = (
        <div
          className={styles.confirmBlock}
          role='group'
          aria-label={t('conversation.goal.deleteConfirmTitle')}
          data-testid='goal-popover-delete-confirm'
        >
          <span className={styles.confirmTitle}>{t('conversation.goal.deleteConfirmTitle')}</span>
          <span className={styles.confirmHint}>{t('conversation.goal.deleteConfirmHint')}</span>
          <div className={styles.confirmActions}>
            <Button
              ref={cancelRef}
              size='small'
              disabled={deleting}
              onClick={cancelDelete}
              data-testid='goal-popover-delete-cancel'
            >
              {t('common.cancel')}
            </Button>
            <Button
              size='small'
              type='primary'
              status='danger'
              loading={deleting}
              disabled={deleting}
              onClick={confirmDeleteAction}
              data-testid='goal-popover-delete-ok'
            >
              {t('conversation.goal.delete')}
            </Button>
          </div>
        </div>
      );
    } else {
      const actionKind: 'active' | 'paused' | 'completed' | 'stopped' =
        ui.kind === 'collapsed'
          ? currentGoal.status === 'completed'
            ? 'completed'
            : 'stopped'
          : (ui.kind as 'active' | 'paused' | 'completed' | 'stopped');
      const actions: React.ReactNode[] = [];
      if (actionKind === 'active' || actionKind === 'paused' || actionKind === 'stopped') {
        actions.push(
          <Button
            key='edit'
            size='small'
            disabled={actionBusy !== null}
            onClick={() => openEditModal(currentGoal)}
            data-testid='goal-popover-edit'
          >
            {t('conversation.goal.edit')}
          </Button>
        );
      }
      actions.push(
        <Button
          key='delete'
          ref={deleteBtnRef}
          size='small'
          type='text'
          status='danger'
          disabled={actionBusy !== null}
          onClick={startDelete}
          data-testid='goal-popover-delete'
        >
          {t('conversation.goal.delete')}
        </Button>
      );
      if (actionKind === 'active') {
        actions.push(
          <Button
            key='stop'
            size='small'
            type='text'
            status='danger'
            className={styles.dangerBtn}
            loading={stopping}
            disabled={stopping || actionBusy !== null}
            title={t('conversation.goal.stopTooltip')}
            aria-label={t('conversation.goal.stop')}
            onClick={() => void executeAction('stop')}
            data-testid='goal-popover-stop'
          >
            <SquareSmall size={12} fill='currentColor' aria-hidden='true' />
            <span>{t('conversation.goal.stop')}</span>
          </Button>
        );
      } else if (actionKind === 'paused' || actionKind === 'stopped') {
        actions.push(
          <Button
            key='resume'
            type='primary'
            size='small'
            className={styles.primaryMini}
            loading={resuming}
            disabled={resuming || actionBusy !== null}
            onClick={() => void executeAction('resume')}
            data-testid='goal-popover-resume'
          >
            <Play size={12} fill='currentColor' aria-hidden='true' />
            {t('conversation.goal.resume')}
          </Button>
        );
      } else {
        actions.push(
          <Button
            key='new'
            type='primary'
            size='small'
            className={styles.primaryMini}
            disabled={actionBusy !== null}
            onClick={openCreateModal}
            data-testid='goal-popover-new'
          >
            {t('conversation.goal.newGoal')}
          </Button>
        );
      }
      bodyActions = (
        <>
          {actionKind === 'active' ? (
            <span className={styles.popHint} data-testid='goal-popover-hint'>
              {t('conversation.goal.activeHint')}
            </span>
          ) : null}
          <div className={styles.popActions}>{actions}</div>
        </>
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
        data-testid='goal-popover'
        data-state={currentGoal.status}
        aria-busy={actionBusy ? 'true' : undefined}
      >
        <div className={styles.popHead}>
          {pillIcon(16)}
          <span className={styles.popTitle} id={popTitleId} data-testid='goal-popover-title'>
            {popTitle}
          </span>
          <button
            type='button'
            className={styles.popClose}
            aria-label={t('common.close')}
            title={t('common.close')}
            onClick={() => closePopover(true)}
            data-testid='goal-popover-close'
          >
            <Close size={14} theme='outline' strokeWidth={4} fill='currentColor' aria-hidden='true' />
          </button>
        </div>
        <div className={styles.goalQuote} data-testid='goal-popover-text'>
          <span className={styles.quoteLabel}>{t('conversation.goal.textLabel')}</span>
          <span className={styles.quoteText}>{currentGoal.text}</span>
        </div>
        {currentGoal.done_criteria?.trim() ? (
          <div className={styles.goalCriteria} data-testid='goal-popover-criteria'>
            <span className={styles.quoteLabel}>{t('conversation.goal.criteriaLabel')}</span>
            <span className={styles.criteriaText}>{currentGoal.done_criteria}</span>
          </div>
        ) : null}
        {ui.kind === 'paused' && detailText ? (
          <div className={styles.popDetail} data-testid='goal-popover-detail'>
            {detailText}
          </div>
        ) : null}
        {chipNodes.length > 0 ? (
          <div className={styles.budget} aria-hidden='true' data-testid='goal-budget'>
            {chipNodes.map((chip) => (
              <span key={chip.key} className={styles.budgetItem} title={chip.title} data-testid={chip.testId}>
                {chipIcon(chip.key)}
                <span>{chip.value}</span>
              </span>
            ))}
          </div>
        ) : null}
        {actionError ? (
          <div
            ref={errorRef}
            className={styles.errorRow}
            role='alert'
            aria-live='assertive'
            tabIndex={-1}
            data-testid='goal-error'
          >
            <Caution theme='outline' size={14} fill='currentColor' aria-hidden='true' />
            <span className={styles.errorText}>{t(goalActionErrorKey(actionError.kind, actionError.action))}</span>
            <Button
              size='mini'
              type='text'
              disabled={actionBusy !== null}
              onClick={retryAction}
              data-testid='goal-retry'
            >
              {t('messages.askRetry')}
            </Button>
          </div>
        ) : null}
        {bodyActions}
      </div>,
      document.body
    );
  };

  const modalBudget: TeamAutonomyBudget = currentGoal?.budget ?? DEFAULT_GOAL_BUDGET;

  return (
    <>
      <div
        ref={rootRef}
        className={styles.st}
        data-testid='goal-status'
        data-kind={ui.kind}
        data-density={density}
        aria-busy={busy ? 'true' : undefined}
      >
        <div className='sr-only' role='status' aria-live='polite' aria-atomic='true' data-testid='goal-live'>
          {announceText}
        </div>
        {trigger}
        {inlineAction}
        {popoverOpen ? renderPopover() : null}
      </div>
      {modalState ? (
        <ConversationGoalModal
          visible
          mode={modalState.mode}
          initial={modalState.initial}
          budget={modalBudget}
          submitting={modalSubmitting}
          error={modalError}
          onSubmit={(payload) => void submitModal(payload)}
          onRetry={retryModal}
          onClose={closeModal}
          onAfterClose={handleModalAfterClose}
        />
      ) : null}
    </>
  );
};

export default ConversationGoalStatus;
