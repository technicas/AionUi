import { Plus } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AssistantRulesStatus } from '../hooks/useTeamAssistantRulesStatus';
import type { TeamMemberSkill, TeammateStatus } from '@/common/types/team/teamTypes';
import AgentStatusBadge from './AgentStatusBadge';
import TeamAgentIdentity from './TeamAgentIdentity';
import TeamMembersLauncher from './TeamMembersLauncher';
import TeamMembersPanel from './TeamMembersPanel';
import TeamMemberContextMenu from './TeamMemberContextMenu';
import styles from './TeamTabs.module.css';
import { nextHorizontalScroll } from './teamTabScroll';
import { useTeamTabs } from '../hooks/TeamTabsContext';
import TeamAddMemberPopover from './memberPicker/TeamAddMemberPopover';
import { teamSkillCount as countTeamSkills } from '../skills/skillModel';
import { hasMemberRules } from '../utils/memberRules';
import { contentWidthMaxWidth, type ContentWidth } from '@/renderer/hooks/config/useContentWidth';

const TAB_OVERFLOW_THRESHOLD = 10;
const LONG_PRESS_MS = 520;
const LONG_PRESS_MOVE_TOLERANCE = 8;
const CLICK_SUPPRESS_AFTER_LONG_PRESS_MS = 900;

type TeamTabViewProps = {
  slot_id: string;
  assistant_name: string;
  assistant_backend: string;
  icon?: string;
  conversation_id?: string;
  isActive: boolean;
  status: TeammateStatus;
  isLeader: boolean;
  /** warmup 失败：头像加红环 + 感叹角标提示。 */
  warmupFailed?: boolean;
  /** 成员身份色 CSS 值（胶囊底色 / 选中描边）。 */
  color: string;
  /** Number of pending permission confirmations for this agent */
  pendingCount?: number;
  /** REQ-025: state of the last assistant-rules update for this member. */
  rulesStatus?: AssistantRulesStatus;
  /** REQ-036: number of team-assigned skills (shows the 6px brand dot). */
  teamSkillCount?: number;
  editing: boolean;
  editValue: string;
  editWidth?: number;
  onSwitch: (slot_id: string) => void;
  onStartEdit?: (slot_id: string) => void;
  onEditValueChange: (value: string) => void;
  onEditCommit: () => void;
  onEditCancel: () => void;
  onMenuRequest: (slot_id: string, x: number, y: number) => void;
  /** Jump straight to this member's single chat when a permission request is pending (#4357). */
  onPendingClick?: (slot_id: string) => void;
};

const TeamTabView: React.FC<TeamTabViewProps> = ({
  slot_id,
  assistant_name,
  assistant_backend,
  icon,
  conversation_id,
  isActive,
  status,
  isLeader,
  warmupFailed = false,
  color,
  pendingCount = 0,
  rulesStatus,
  teamSkillCount = 0,
  editing,
  editValue,
  editWidth,
  onSwitch,
  onStartEdit,
  onEditValueChange,
  onEditCommit,
  onEditCancel,
  onMenuRequest,
  onPendingClick,
}) => {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const pressRef = useRef<{ timer: number; x: number; y: number } | null>(null);
  const suppressClickUntilRef = useRef(0);
  const pillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const clearLongPress = useCallback(() => {
    if (pressRef.current) {
      window.clearTimeout(pressRef.current.timer);
      pressRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (editing) clearLongPress();
  }, [editing, clearLongPress]);
  useEffect(() => clearLongPress, [clearLongPress]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (editing) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target as Element | null;
    if (target?.closest('[data-testid^="team-tab-pending-"]')) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const timer = window.setTimeout(() => {
      pressRef.current = null;
      suppressClickUntilRef.current = Date.now() + CLICK_SUPPRESS_AFTER_LONG_PRESS_MS;
      onMenuRequest(slot_id, startX, startY);
    }, LONG_PRESS_MS);
    pressRef.current = { timer, x: startX, y: startY };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const press = pressRef.current;
    if (!press) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > LONG_PRESS_MOVE_TOLERANCE) {
      clearLongPress();
    }
  };

  const handleContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const hasPointerCoords = event.clientX !== 0 || event.clientY !== 0;
    if (hasPointerCoords) {
      onMenuRequest(slot_id, event.clientX, event.clientY);
    } else {
      const rect = pillRef.current?.getBoundingClientRect();
      onMenuRequest(slot_id, rect?.left ?? 0, (rect?.bottom ?? 0) + 4);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (editing) return;
    const target = event.target as Element | null;
    if (target?.closest('[data-testid^="team-tab-pending-"]')) return;
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      event.stopPropagation();
      const rect = pillRef.current?.getBoundingClientRect();
      onMenuRequest(slot_id, rect?.left ?? 0, (rect?.bottom ?? 0) + 4);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSwitch(slot_id);
    }
  };

  return (
    <div
      ref={pillRef}
      role='tab'
      aria-selected={isActive}
      tabIndex={isActive ? 0 : -1}
      data-testid={`team-tab-${slot_id}`}
      data-team-tab-role={isLeader ? 'leader' : 'teammate'}
      data-active={isActive ? 'true' : 'false'}
      data-editing={editing ? 'true' : 'false'}
      title={isLeader ? t('team.currentLeader', { defaultValue: 'Current leader' }) : undefined}
      className={`${styles.pill} relative flex items-center gap-6px ps-6px pe-10px h-34px max-w-220px cursor-pointer rounded-999px border border-solid transition-colors duration-150 shrink-0`}
      style={{
        ['--mc' as string]: color,
        borderColor: isActive || editing ? color : 'transparent',
        width: editing && editWidth && editWidth > 0 ? `${editWidth}px` : undefined,
      }}
      onClick={(event) => {
        if (editing) return;
        if (Date.now() < suppressClickUntilRef.current) {
          event.preventDefault();
          return;
        }
        onSwitch(slot_id);
      }}
      onDoubleClick={(event) => {
        if (editing) return;
        event.stopPropagation();
        onStartEdit?.(slot_id);
      }}
      onContextMenu={handleContextMenu}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={clearLongPress}
      onPointerCancel={clearLongPress}
      onPointerLeave={clearLongPress}
    >
      {editing ? (
        <input
          ref={inputRef}
          data-testid={`team-tab-rename-input-${slot_id}`}
          className='text-15px flex-1 min-w-0 bg-transparent border-none outline-none text-[color:var(--color-text-1)] p-0'
          value={editValue}
          onChange={(event) => onEditValueChange(event.target.value)}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
          onBlur={onEditCommit}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === 'Enter') {
              event.preventDefault();
              onEditCommit();
            } else if (event.key === 'Escape') {
              event.preventDefault();
              onEditCancel();
            }
          }}
        />
      ) : (
        <div className='min-w-0 flex-1 flex items-center gap-4px'>
          {rulesStatus && (
            <span
              data-testid={`team-tab-rules-${slot_id}`}
              className='shrink-0 w-6px h-6px rounded-full'
              style={{
                background:
                  rulesStatus.status === 'failed'
                    ? 'var(--danger)'
                    : rulesStatus.status === 'applied'
                      ? 'rgb(var(--success-6))'
                      : 'var(--text-tertiary)',
              }}
              title={
                rulesStatus.status === 'failed'
                  ? `${t('team.rulesStatus.failed')}${rulesStatus.error ? `: ${rulesStatus.error}` : ''}`
                  : t(rulesStatus.status === 'applied' ? 'team.rulesStatus.applied' : 'team.rulesStatus.pending')
              }
            />
          )}
          {teamSkillCount > 0 && (
            <>
              <span
                data-testid={`team-tab-skills-${slot_id}`}
                aria-hidden='true'
                className='shrink-0 w-6px h-6px rounded-full'
                style={{ background: 'var(--brand)' }}
                title={t('team.skills.memberBadgeAria', { count: teamSkillCount })}
              />
              <span className='sr-only'>{t('team.skills.tabSkillsAria', { count: teamSkillCount })}</span>
            </>
          )}
          {pendingCount > 0 && (
            <span
              role='button'
              tabIndex={0}
              data-testid={`team-tab-pending-${slot_id}`}
              className='shrink-0 text-14px leading-none animate-wiggle cursor-pointer'
              title={`${pendingCount} · ${t('team.pendingPermissionJump', {
                defaultValue: 'Pending permission request — click to open this chat',
              })}`}
              onClick={(event) => {
                if (!onPendingClick) return;
                event.stopPropagation();
                onPendingClick(slot_id);
              }}
              onKeyDown={(event) => {
                if (!onPendingClick) return;
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                event.stopPropagation();
                onPendingClick(slot_id);
              }}
            >
              ‼️
            </span>
          )}
          <TeamAgentIdentity
            assistant_name={assistant_name}
            assistant_backend={assistant_backend}
            icon={icon}
            conversation_id={conversation_id}
            isLeader={isLeader}
            className='min-w-0 flex-1 !gap-6px'
            logoClassName={`w-22px h-22px object-cover rounded-full ${warmupFailed ? 'grayscale' : ''}`}
            avatarClassName={`w-22px h-22px rounded-full flex items-center justify-center text-12px leading-none bg-fill-2 shrink-0 ${warmupFailed ? 'grayscale' : ''}`}
            nameClassName='text-13px font-600 whitespace-nowrap overflow-hidden text-ellipsis select-none'
            nameStyle={{ color }}
            nameTestId={`team-tab-name-${slot_id}`}
            avatarOverlay={
              warmupFailed ? (
                <span
                  data-testid={`team-tab-failed-${slot_id}`}
                  className='absolute -end-2px -bottom-2px w-12px h-12px rounded-full flex items-center justify-center text-9px font-700 text-white'
                  style={{ background: 'var(--danger)', border: '1.5px solid var(--bg-base)' }}
                >
                  !
                </span>
              ) : (
                <AgentStatusBadge status={status} testId={`team-tab-status-${slot_id}`} />
              )
            }
          />
        </div>
      )}
    </div>
  );
};

type TeamTabsProps = {
  onTabClick?: (slot_id: string) => void;
  /** Pending permission confirmation counts per assistant slot ID */
  pendingCounts?: Map<string, number>;
  /** Jump to this member's single chat from a pending-permission badge (#4357). */
  onPendingClick?: (slot_id: string) => void;
  /** 团队 warmup 进行中：禁用改成员（添加/移除/重命名）——PRD 第 7 节要求。 */
  warmingUp?: boolean;
  /** warmup 失败的成员 slot：胶囊头像标红提示，引导用户移除/换模型自救。 */
  failedSlotIds?: Set<string>;
  /** REQ-025: assistant-rules update state per slot (pending/applied/failed). */
  rulesStatusBySlot?: Map<string, AssistantRulesStatus>;
  /** REQ-036: member skills per slot (absent slot → no indicators). */
  skillsBySlot?: Map<string, TeamMemberSkill[]>;
  /** REQ-036: pending skill request count for the panel header badge. */
  pendingSkillRequests?: number;
  /** REQ-036: false when the backend lacks skill-request endpoints (hide the panel entry). */
  skillRequestsSupported?: boolean;
  /** REQ-036: open the skill requests panel anchored to the panel-header button. */
  onOpenSkillRequests?: (anchor: HTMLButtonElement | null) => void;
  /** fork.80: align the inner row to the team content measure; absent keeps full width. */
  contentWidth?: ContentWidth;
  /** P5-1572: open the member-rules editor for a slot. */
  onEditRules?: (slot_id: string) => void;
};

type MenuState = { slot_id: string; x: number; y: number };

/**
 * Tab bar for team mode showing assistant tabs with status badges.
 * BUG-170 / P5-901: zero-width-change pills (actions live in the context menu
 * and the "All members" panel), two fixed icon-only buttons on the right,
 * and vertical-wheel-to-horizontal scrolling on the member list.
 */
const TeamTabs: React.FC<TeamTabsProps> = ({
  onTabClick,
  pendingCounts,
  onPendingClick,
  warmingUp = false,
  failedSlotIds,
  rulesStatusBySlot,
  skillsBySlot,
  pendingSkillRequests = 0,
  skillRequestsSupported,
  onOpenSkillRequests,
  contentWidth,
  onEditRules,
}) => {
  const { t } = useTranslation();
  const {
    assistants,
    activeSlotId,
    statusMap,
    switchTab,
    renameAssistant,
    removeAssistant,
    setLeader,
    membershipMutationBusy,
    reorderAssistants,
    addAssistant,
    colorOf,
  } = useTeamTabs();
  // 胶囊操作（增/删/改名）只在「warmup 进行中」禁用。warmup 一旦结束——无论成功还是失败——
  // 就全部放开。后端对增删改成员本身有并发锁保证串行，前端不需要再叠一层忙碌禁用
  // （否则删完一个成员，后端重建剩余成员时又会把胶囊锁住，出现「删一个卡一下」的怪体验）。
  const memberOpsDisabled = warmingUp;
  // 活动 run 期间后端拒绝换 Leader（409），前端先禁用并解释原因。
  // An active run makes the backend reject the swap (409); disable with a reason first.
  const anyMemberWorking = useMemo(
    () => assistants.some((assistant) => (statusMap.get(assistant.slot_id)?.status ?? assistant.status) === 'active'),
    [assistants, statusMap]
  );
  const [leaderSwapPending, setLeaderSwapPending] = useState(false);
  const leaderSwapPendingRef = useRef(false);
  const setLeaderDisabled = memberOpsDisabled || anyMemberWorking || membershipMutationBusy || leaderSwapPending;
  const handleSetLeader = useCallback(
    async (slot_id: string) => {
      if (!setLeader || leaderSwapPendingRef.current) return;
      if (memberOpsDisabled || anyMemberWorking || membershipMutationBusy) return;
      leaderSwapPendingRef.current = true;
      setLeaderSwapPending(true);
      try {
        await setLeader(slot_id);
      } catch {
        // Caller owns the error toast; only release the in-flight guard here.
      } finally {
        leaderSwapPendingRef.current = false;
        setLeaderSwapPending(false);
      }
    },
    [setLeader, memberOpsDisabled, anyMemberWorking, membershipMutationBusy]
  );

  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const rightCellRef = useRef<HTMLDivElement>(null);
  const [showStartFade, setShowStartFade] = useState(false);
  const [showEndFade, setShowEndFade] = useState(false);
  const [isRtl, setIsRtl] = useState(false);
  const [rightCellWidth, setRightCellWidth] = useState(77);
  const [editingSlot, setEditingSlot] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editWidth, setEditWidth] = useState<number | undefined>(undefined);
  const [menuState, setMenuState] = useState<MenuState | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);

  const hasAssistants = assistants.length > 0;

  const queryPill = useCallback((slot_id: string): HTMLElement | null => {
    return tabsContainerRef.current?.querySelector<HTMLElement>(`[data-testid="team-tab-${slot_id}"]`) ?? null;
  }, []);

  const focusPill = useCallback(
    (slot_id: string) => {
      requestAnimationFrame(() => queryPill(slot_id)?.focus());
    },
    [queryPill]
  );

  const updateTabOverflow = useCallback(() => {
    const container = tabsContainerRef.current;
    if (!container) return;
    const hasOverflow = container.scrollWidth > container.clientWidth + 1;
    const rtl = getComputedStyle(container).direction === 'rtl';
    const max = Math.max(0, container.scrollWidth - container.clientWidth);
    const atStart = rtl
      ? container.scrollLeft >= -TAB_OVERFLOW_THRESHOLD
      : container.scrollLeft <= TAB_OVERFLOW_THRESHOLD;
    const atEnd = rtl
      ? container.scrollLeft <= -max + TAB_OVERFLOW_THRESHOLD
      : container.scrollLeft >= max - TAB_OVERFLOW_THRESHOLD;
    setShowStartFade(hasOverflow && !atStart);
    setShowEndFade(hasOverflow && !atEnd);
    setIsRtl(rtl);
  }, []);

  useEffect(() => {
    const container = tabsContainerRef.current;
    if (!container) return;
    const handleWheel = (event: WheelEvent) => {
      const max = container.scrollWidth - container.clientWidth;
      const rtl = getComputedStyle(container).direction === 'rtl';
      const next = nextHorizontalScroll({
        scrollLeft: container.scrollLeft,
        max,
        deltaY: event.deltaY,
        deltaX: event.deltaX,
        deltaMode: event.deltaMode,
        clientHeight: container.clientHeight,
        rtl,
      });
      if (next === null) return;
      event.preventDefault();
      container.scrollLeft = next;
      updateTabOverflow();
    };
    container.addEventListener('wheel', handleWheel, { passive: false });
    container.addEventListener('scroll', updateTabOverflow, { passive: true });
    window.addEventListener('resize', updateTabOverflow);
    const observer = new ResizeObserver(updateTabOverflow);
    observer.observe(container);
    updateTabOverflow();
    return () => {
      container.removeEventListener('wheel', handleWheel);
      container.removeEventListener('scroll', updateTabOverflow);
      window.removeEventListener('resize', updateTabOverflow);
      observer.disconnect();
    };
  }, [hasAssistants, updateTabOverflow]);

  useEffect(() => {
    const cell = rightCellRef.current;
    if (!cell) return;
    const measure = () => {
      const width = cell.getBoundingClientRect().width;
      if (width > 0) setRightCellWidth(width);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(cell);
    return () => observer.disconnect();
  }, [hasAssistants]);

  const ensureSlotVisible = useCallback(
    (slot_id: string) => {
      const container = tabsContainerRef.current;
      const pill = queryPill(slot_id);
      if (!container || !pill) return;
      const c = container.getBoundingClientRect();
      const r = pill.getBoundingClientRect();
      const rtl = getComputedStyle(container).direction === 'rtl';
      const pad = 10;
      if (r.left < c.left + pad) {
        const delta = c.left + pad - r.left;
        container.scrollLeft += rtl ? delta : -delta;
      } else if (r.right > c.right - pad) {
        const delta = r.right - (c.right - pad);
        container.scrollLeft += rtl ? -delta : delta;
      }
      updateTabOverflow();
    },
    [queryPill, updateTabOverflow]
  );

  const startEditing = useCallback(
    (slot_id: string) => {
      if (!renameAssistant || memberOpsDisabled) return;
      const assistant = assistants.find((item) => item.slot_id === slot_id);
      const pill = queryPill(slot_id);
      setEditWidth(pill?.getBoundingClientRect().width || undefined);
      setEditValue(assistant?.assistant_name ?? '');
      setEditingSlot(slot_id);
      setMenuState(null);
    },
    [renameAssistant, memberOpsDisabled, assistants, queryPill]
  );

  const cancelEditing = useCallback(() => {
    setEditingSlot(null);
    setEditValue('');
    setEditWidth(undefined);
  }, []);

  const commitEditing = useCallback(
    (slot_id: string) => {
      const assistant = assistants.find((item) => item.slot_id === slot_id);
      const trimmed = editValue.trim();
      if (trimmed && trimmed !== assistant?.assistant_name && renameAssistant && !memberOpsDisabled) {
        setEditValue(trimmed);
        void renameAssistant(slot_id, trimmed);
      }
      cancelEditing();
    },
    [assistants, editValue, renameAssistant, memberOpsDisabled, cancelEditing]
  );

  const openMenuFor = useCallback(
    (slot_id: string, x: number, y: number) => {
      if (editingSlot) {
        commitEditing(editingSlot);
      }
      setPanelOpen(false);
      setMenuState({ slot_id, x, y });
    },
    [editingSlot, commitEditing]
  );

  const handleMenuClose = useCallback(
    (restoreFocus: boolean) => {
      const slot = menuState?.slot_id;
      setMenuState(null);
      if (restoreFocus && slot) focusPill(slot);
    },
    [menuState, focusPill]
  );

  const handlePanelClose = useCallback((restoreFocus: boolean) => {
    setPanelOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => launcherRef.current?.focus());
    }
  }, []);

  const handleLauncherToggle = useCallback(() => {
    if (panelOpen) {
      handlePanelClose(true);
    } else {
      if (editingSlot) commitEditing(editingSlot);
      setMenuState(null);
      setPanelOpen(true);
    }
  }, [panelOpen, handlePanelClose, editingSlot, commitEditing]);

  const handlePanelSelect = useCallback(
    (slot_id: string) => {
      switchTab(slot_id);
      onTabClick?.(slot_id);
      setPanelOpen(false);
      requestAnimationFrame(() => {
        ensureSlotVisible(slot_id);
        focusPill(slot_id);
      });
    },
    [switchTab, onTabClick, ensureSlotVisible, focusPill]
  );

  const handleTablistKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (editingSlot) return;
    const target = event.target as Element | null;
    if (!target?.closest('[data-team-tab-role]')) return;
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    if (assistants.length === 0) return;
    event.preventDefault();
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const currentIndex = Math.max(
      0,
      assistants.findIndex((assistant) => assistant.slot_id === activeSlotId)
    );
    let nextIndex = currentIndex;
    if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = assistants.length - 1;
    } else {
      const step = (event.key === 'ArrowRight') !== rtl ? 1 : -1;
      nextIndex = (currentIndex + step + assistants.length) % assistants.length;
    }
    const nextSlot = assistants[nextIndex]?.slot_id;
    if (!nextSlot) return;
    switchTab(nextSlot);
    onTabClick?.(nextSlot);
    ensureSlotVisible(nextSlot);
    focusPill(nextSlot);
  };

  if (assistants.length === 0) return null;

  const warmupReason = t('team.setLeaderWarmingUp', { defaultValue: 'Wait for the team to finish starting' });
  const setLeaderDisabledReason = warmingUp
    ? warmupReason
    : setLeaderDisabled
      ? t('team.setLeaderBusy', { defaultValue: 'Team is running; try again when it is idle' })
      : undefined;
  const menuAssistant = menuState ? assistants.find((assistant) => assistant.slot_id === menuState.slot_id) : undefined;
  const startFadeGradient = isRtl
    ? 'linear-gradient(270deg, var(--color-bg-1), transparent)'
    : 'linear-gradient(90deg, var(--color-bg-1), transparent)';
  const endFadeGradient = isRtl
    ? 'linear-gradient(90deg, var(--color-bg-1), transparent)'
    : 'linear-gradient(270deg, var(--color-bg-1), transparent)';
  const renameEnabled = Boolean(renameAssistant) && !memberOpsDisabled;
  const removeEnabled = Boolean(removeAssistant) && !memberOpsDisabled;

  return (
    <div
      data-testid='team-tab-bar'
      className='relative shrink-0 bg-1 border-t border-x border-b border-solid border-[color:var(--border-base)]'
    >
      <div
        className='relative flex items-stretch min-h-48px'
        style={
          contentWidth
            ? { maxWidth: contentWidthMaxWidth(contentWidth) ?? undefined, marginInline: 'auto', width: '100%' }
            : undefined
        }
      >
        {/* 可横向滚动的成员胶囊列表（滚轮纵向→横向；两端交还页面） */}
        <div
          ref={tabsContainerRef}
          role='tablist'
          aria-orientation='horizontal'
          className='flex items-center gap-6px flex-1 min-w-0 overflow-x-auto overflow-y-hidden py-8px px-12px [scrollbar-width:none] [scroll-behavior:auto]'
          onKeyDown={handleTablistKeyDown}
        >
          {assistants.map((assistant) => {
            const statusInfo = statusMap.get(assistant.slot_id);
            return (
              <TeamTabView
                key={assistant.slot_id}
                slot_id={assistant.slot_id}
                assistant_name={assistant.assistant_name}
                assistant_backend={assistant.assistant_backend}
                icon={assistant.icon}
                conversation_id={assistant.conversation_id}
                isActive={assistant.slot_id === activeSlotId}
                status={statusInfo?.status ?? assistant.status}
                isLeader={assistant.role === 'leader'}
                warmupFailed={failedSlotIds?.has(assistant.slot_id) ?? false}
                color={colorOf(assistant.slot_id)}
                pendingCount={pendingCounts?.get(assistant.slot_id) ?? 0}
                rulesStatus={rulesStatusBySlot?.get(assistant.slot_id)}
                teamSkillCount={countTeamSkills(skillsBySlot?.get(assistant.slot_id))}
                editing={editingSlot === assistant.slot_id}
                editValue={editValue}
                editWidth={editWidth}
                onSwitch={(slot_id) => {
                  switchTab(slot_id);
                  onTabClick?.(slot_id);
                }}
                onStartEdit={renameEnabled ? startEditing : undefined}
                onEditValueChange={setEditValue}
                onEditCommit={() => commitEditing(assistant.slot_id)}
                onEditCancel={cancelEditing}
                onMenuRequest={openMenuFor}
                onPendingClick={onPendingClick}
              />
            );
          })}
        </div>
        {/* 两侧渐隐提示「还有更多」，只覆盖滚动区、不盖固定的操作按钮 */}
        {showStartFade && (
          <div
            aria-hidden='true'
            className='pointer-events-none absolute top-0 bottom-0 w-28px z-10'
            style={{ insetInlineStart: 0, background: startFadeGradient }}
          />
        )}
        {showEndFade && (
          <div
            aria-hidden='true'
            className='pointer-events-none absolute top-0 bottom-0 w-28px z-10'
            style={{ insetInlineEnd: rightCellWidth, background: endFadeGradient }}
          />
        )}
        {/* 固定右侧区：管理成员 + 添加成员（两枚 icon-only 28×28；LTR 加号在最右，RTL 镜像） */}
        <div
          ref={rightCellRef}
          className='flex items-center gap-4px shrink-0 border-s border-solid border-[color:var(--border-base)] px-8px'
        >
          {addAssistant ? (
            <>
              <TeamMembersLauncher open={panelOpen} onToggle={handleLauncherToggle} buttonRef={launcherRef} />
              <TeamAddMemberPopover disabled={memberOpsDisabled}>
                <button
                  type='button'
                  disabled={memberOpsDisabled}
                  data-testid='team-tab-add-member'
                  aria-label={t('team.addMember.title', { defaultValue: 'Add member' })}
                  title={memberOpsDisabled ? warmupReason : t('team.addMember.title', { defaultValue: 'Add member' })}
                  // 原生 <button>:disabled 会叠加浏览器默认灰底 + 收缩高度；这里用内联 style 强制关掉原生外观。
                  style={{
                    appearance: 'none',
                    WebkitAppearance: 'none',
                    background: 'transparent',
                    border: 'none',
                    lineHeight: 'normal',
                  }}
                  className={styles.iconButton}
                >
                  <Plus theme='outline' size='15' fill='currentColor' className='leading-none' />
                </button>
              </TeamAddMemberPopover>
            </>
          ) : (
            <TeamMembersLauncher open={panelOpen} onToggle={handleLauncherToggle} buttonRef={launcherRef} />
          )}
        </div>
      </div>
      {menuState && menuAssistant && (
        <TeamMemberContextMenu
          slotId={menuState.slot_id}
          x={menuState.x}
          y={menuState.y}
          hasRename={Boolean(renameAssistant)}
          renameDisabled={!renameEnabled}
          renameDisabledReason={warmupReason}
          // P5-1609: persisted "rules set" badge comes from the roster, not live rules status.
          editRulesConfigured={hasMemberRules(menuAssistant.member_rules)}
          editRulesDisabled={!menuAssistant.assistant_id}
          editRulesDisabledReason={t('team.memberRules.noAssistant', {
            defaultValue: 'This member has no assistant bound, so its rules cannot be edited.',
          })}
          onEditRules={() => {
            const slot = menuState.slot_id;
            setMenuState(null);
            onEditRules?.(slot);
          }}
          hasSetLeader={menuAssistant.role !== 'leader' && Boolean(setLeader)}
          setLeaderDisabled={setLeaderDisabled}
          setLeaderDisabledReason={setLeaderDisabledReason}
          hasRemove={menuAssistant.role !== 'leader' && Boolean(removeAssistant)}
          removeDisabled={!removeEnabled}
          removeDisabledReason={warmupReason}
          onClose={handleMenuClose}
          onOpenMembersPanel={() => {
            setMenuState(null);
            setPanelOpen(true);
          }}
          onRename={() => startEditing(menuState.slot_id)}
          onSetLeader={() => {
            setMenuState(null);
            void handleSetLeader(menuState.slot_id);
          }}
          onRemove={() => {
            const slot = menuState.slot_id;
            setMenuState(null);
            removeAssistant?.(slot);
          }}
        />
      )}
      {panelOpen && (
        <TeamMembersPanel
          anchorRef={launcherRef}
          assistants={assistants}
          activeSlotId={activeSlotId}
          statusMap={statusMap}
          colorOf={colorOf}
          pendingCounts={pendingCounts}
          rulesStatusBySlot={rulesStatusBySlot}
          failedSlotIds={failedSlotIds}
          skillsBySlot={skillsBySlot}
          pendingSkillRequests={pendingSkillRequests}
          skillRequestsSupported={skillRequestsSupported}
          onOpenSkillRequests={
            onOpenSkillRequests
              ? (anchor) => {
                  setPanelOpen(false);
                  onOpenSkillRequests(anchor);
                }
              : undefined
          }
          warmingUp={warmingUp}
          setLeaderDisabled={setLeaderDisabled}
          setLeaderDisabledReason={setLeaderDisabledReason}
          onSelectSlot={handlePanelSelect}
          onRename={renameEnabled ? (slot, name) => void renameAssistant?.(slot, name) : undefined}
          onRemove={removeEnabled ? (slot) => removeAssistant?.(slot) : undefined}
          onSetLeader={setLeader ? (slot) => void handleSetLeader(slot) : undefined}
          onEditRules={onEditRules}
          onReorder={reorderAssistants}
          onClose={handlePanelClose}
        />
      )}
    </div>
  );
};

export default TeamTabs;
