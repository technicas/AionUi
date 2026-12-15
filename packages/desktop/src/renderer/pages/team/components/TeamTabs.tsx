import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CloseSmall, Drag, Edit, Plus } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AssistantRulesStatus } from '../hooks/useTeamAssistantRulesStatus';
import type { TeammateStatus } from '@/common/types/team/teamTypes';
import { restrictToHorizontalAxis } from '@/renderer/utils/ui/dndModifiers';
import AgentStatusBadge from './AgentStatusBadge';
import TeamAgentIdentity from './TeamAgentIdentity';
import { useTeamTabs } from '../hooks/TeamTabsContext';
import TeamAddMemberPopover from './memberPicker/TeamAddMemberPopover';

const TAB_OVERFLOW_THRESHOLD = 10;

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
  /** A drag is in progress somewhere in the bar: freeze hover affordances so pills don't reflow mid-drag. */
  dragActive: boolean;
  onSwitch: (slot_id: string) => void;
  onRename?: (slot_id: string, new_name: string) => void;
  onRemove?: (slot_id: string) => void;
  /** Promote this member to leader (#4269); never passed for the leader itself. */
  onSetLeader?: (slot_id: string) => void;
  /** Warmup or an active run blocks the swap; the button stays visible but inert. */
  setLeaderDisabled?: boolean;
  setLeaderDisabledReason?: string;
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
  dragActive,
  onSwitch,
  onRename,
  onRemove,
  onSetLeader,
  setLeaderDisabled = false,
  setLeaderDisabledReason,
  onPendingClick,
}) => {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState(assistant_name);
  const [hovered, setHovered] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // Leader stays fixed at index 0 and never takes part in sorting.
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: slot_id,
    disabled: isLeader,
  });

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const commitRename = useCallback(() => {
    const nextValue = inputRef.current?.value ?? editValue;
    const trimmed = nextValue.trim();
    setEditing(false);
    if (trimmed && trimmed !== assistant_name && onRename) {
      setEditValue(trimmed);
      onRename(slot_id, trimmed);
    } else {
      setEditValue(assistant_name);
    }
  }, [editValue, assistant_name, slot_id, onRename]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        commitRename();
      } else if (e.key === 'Escape') {
        setEditValue(assistant_name);
        setEditing(false);
      }
    },
    [commitRename, assistant_name]
  );

  const startEditing = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setEditValue(assistant_name);
      setEditing(true);
    },
    [assistant_name]
  );

  // 胶囊底色恒定浅灰（hover / 选中都不改底色，避免压低彩色名字可读性）；
  // 选中态用一圈成员自己的身份色边框表示（与彩色名字呼应，明显但不脏）。身份色只落在名字与边框上。
  // 拖拽走 dnd-kit sortable：hover 时手柄内联出现在头像前（同改名/移除按钮的「hover 增宽」语言，
  // 不遮头像和状态点），拖动时兄弟胶囊实时让位（transform 平移），松手原位落地。
  // dragActive 期间冻结其他胶囊的 hover 增宽（拖动经过时布局不能跳）；正被拖动的胶囊则保持
  // 手柄和按钮可见，宽度全程恒定。
  const showDragHandle = !isLeader && !editing && ((hovered && !dragActive) || isDragging);
  const showHoverActions = !editing && ((hovered && !dragActive) || isDragging);
  return (
    <div
      ref={setNodeRef}
      data-testid={`team-tab-${slot_id}`}
      data-team-tab-role={isLeader ? 'leader' : 'teammate'}
      data-active={isActive ? 'true' : 'false'}
      title={isLeader ? t('team.currentLeader', { defaultValue: 'Current leader' }) : undefined}
      className='relative flex items-center gap-6px ps-6px pe-10px h-34px max-w-220px cursor-pointer rounded-999px border border-solid transition-colors duration-150 shrink-0 bg-[color:var(--bg-2)]'
      style={{
        ['--mc' as string]: color,
        borderColor: isActive ? color : 'transparent',
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.72 : undefined,
        zIndex: isDragging ? 1 : undefined,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => !editing && onSwitch(slot_id)}
      onDoubleClick={onRename ? startEditing : undefined}
    >
      {showDragHandle && (
        <span
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          role='button'
          aria-label={t('team.reorderMember', { defaultValue: 'Drag to reorder member' })}
          data-testid={`team-tab-drag-${slot_id}`}
          className={`shrink-0 flex items-center justify-center w-14px h-20px text-[color:var(--text-tertiary)] hover:text-[color:var(--text-primary)] ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{ touchAction: 'none' }}
          onClick={(e) => e.stopPropagation()}
        >
          <Drag theme='outline' size='13' fill='currentColor' />
        </span>
      )}
      {editing ? (
        <input
          ref={inputRef}
          className='text-15px flex-1 min-w-0 bg-transparent border-none outline-none text-[color:var(--color-text-1)] p-0'
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={commitRename}
          onKeyDown={handleKeyDown}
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
          {pendingCount > 0 && (
            <span
              role='button'
              tabIndex={0}
              data-testid={`team-tab-pending-${slot_id}`}
              className='shrink-0 text-14px leading-none animate-wiggle cursor-pointer'
              title={`${pendingCount} · ${t('team.pendingPermissionJump', {
                defaultValue: 'Pending permission request — click to open this chat',
              })}`}
              onClick={(e) => {
                if (!onPendingClick) return;
                e.stopPropagation();
                onPendingClick(slot_id);
              }}
              onKeyDown={(e) => {
                if (!onPendingClick) return;
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                e.stopPropagation();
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
      {/* hover 时胶囊变宽、露出操作按钮；失焦则收起（胶囊变窄，只剩头像+文字）。拖拽期间冻结，避免布局跳动。 */}
      {showHoverActions && onRename && (
        <span
          data-testid={`team-tab-edit-${slot_id}`}
          className='shrink-0 flex items-center justify-center w-20px h-20px rounded-6px text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-3)] hover:text-[color:var(--text-primary)] transition-colors duration-150'
          onClick={startEditing}
        >
          <Edit theme='outline' size='13' fill='currentColor' />
        </span>
      )}
      {showHoverActions && !isLeader && onSetLeader && (
        <span
          data-testid={`team-tab-set-leader-${slot_id}`}
          role='button'
          tabIndex={setLeaderDisabled ? -1 : 0}
          aria-label={t('team.setLeader', { defaultValue: 'Make leader' })}
          aria-disabled={setLeaderDisabled || undefined}
          title={setLeaderDisabled ? setLeaderDisabledReason : t('team.setLeader', { defaultValue: 'Make leader' })}
          className={`shrink-0 flex items-center justify-center w-20px h-20px rounded-6px transition-colors duration-150 ${
            setLeaderDisabled
              ? 'opacity-40 cursor-not-allowed text-[color:var(--text-secondary)]'
              : 'text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-3)] hover:text-[color:var(--warning)]'
          }`}
          onClick={(e) => {
            e.stopPropagation();
            if (!setLeaderDisabled) onSetLeader(slot_id);
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            e.stopPropagation();
            if (!setLeaderDisabled) onSetLeader(slot_id);
          }}
        >
          {/* 与 TeamAgentIdentity 的 crown 同形，缩小到操作按钮尺寸。 */}
          <svg width='13' height='13' viewBox='0 0 16 16' fill='none' aria-hidden='true' className='block'>
            <path
              d='M2.3 13L1.2 4.7L4.8 6.5L8 2.1L11.2 6.5L14.8 4.7L13.7 13H2.3Z'
              strokeWidth='1.25'
              strokeLinejoin='round'
              style={{ fill: 'var(--warning)', stroke: 'currentColor' }}
            />
          </svg>
        </span>
      )}
      {showHoverActions && !isLeader && onRemove && (
        <span
          data-testid={`team-tab-remove-${slot_id}`}
          className='shrink-0 flex items-center justify-center w-20px h-20px rounded-6px text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-3)] hover:text-[color:var(--color-danger-6)] transition-colors duration-150'
          onClick={(e) => {
            e.stopPropagation();
            onRemove(slot_id);
          }}
        >
          <CloseSmall theme='outline' size='14' fill='currentColor' />
        </span>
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
};

/**
 * Tab bar for team mode showing assistant tabs with status badges.
 * Supports scroll overflow with fade indicators.
 */
const TeamTabs: React.FC<TeamTabsProps> = ({
  onTabClick,
  pendingCounts,
  onPendingClick,
  warmingUp = false,
  failedSlotIds,
  rulesStatusBySlot,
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
  const [showLeftFade, setShowLeftFade] = useState(false);
  const [showRightFade, setShowRightFade] = useState(false);
  // 拖拽进行中：冻结所有胶囊的 hover 增宽（改名/移除按钮），否则拖动经过时
  // 目标胶囊变宽→布局跳→hover 丢失→又变窄，形成闪烁循环。
  const [dragActive, setDragActive] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  // Only teammates are sortable; the leader pill is rendered outside the sortable id list.
  const sortableIds = useMemo(
    () => assistants.filter((assistant) => assistant.role !== 'leader').map((assistant) => assistant.slot_id),
    [assistants]
  );

  const updateTabOverflow = useCallback(() => {
    const container = tabsContainerRef.current;
    if (!container) return;
    const hasOverflow = container.scrollWidth > container.clientWidth + 1;
    setShowLeftFade(hasOverflow && container.scrollLeft > TAB_OVERFLOW_THRESHOLD);
    setShowRightFade(
      hasOverflow && container.scrollLeft + container.clientWidth < container.scrollWidth - TAB_OVERFLOW_THRESHOLD
    );
  }, []);

  useEffect(() => {
    const container = tabsContainerRef.current;
    if (!container) return;
    container.addEventListener('scroll', updateTabOverflow, { passive: true });
    window.addEventListener('resize', updateTabOverflow);
    const observer = new ResizeObserver(updateTabOverflow);
    observer.observe(container);
    updateTabOverflow();
    return () => {
      container.removeEventListener('scroll', updateTabOverflow);
      window.removeEventListener('resize', updateTabOverflow);
      observer.disconnect();
    };
  }, [updateTabOverflow]);

  const handleDragStart = useCallback(() => setDragActive(true), []);

  const handleDragEnd = useCallback(
    ({ active, over }: DragEndEvent) => {
      setDragActive(false);
      if (!over || active.id === over.id) return;
      reorderAssistants(String(active.id), String(over.id));
    },
    [reorderAssistants]
  );

  const handleDragCancel = useCallback(() => setDragActive(false), []);

  if (assistants.length === 0) return null;

  return (
    <div
      data-testid='team-tab-bar'
      className='relative shrink-0 bg-1 border-t border-x border-b border-solid border-[color:var(--border-base)]'
    >
      <div className='relative flex items-stretch min-h-48px'>
        {/* 可横向滚动的成员胶囊列表 */}
        <div
          ref={tabsContainerRef}
          className='flex items-center gap-6px flex-1 min-w-0 overflow-x-auto overflow-y-hidden py-8px px-12px [scrollbar-width:none]'
        >
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToHorizontalAxis]}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            <SortableContext items={sortableIds} strategy={horizontalListSortingStrategy}>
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
                    dragActive={dragActive}
                    onSwitch={(slot_id) => {
                      switchTab(slot_id);
                      onTabClick?.(slot_id);
                    }}
                    onRename={
                      renameAssistant && !memberOpsDisabled ? (sid, name) => void renameAssistant(sid, name) : undefined
                    }
                    onRemove={removeAssistant && !memberOpsDisabled ? (sid) => void removeAssistant(sid) : undefined}
                    onSetLeader={setLeader ? (sid) => void handleSetLeader(sid) : undefined}
                    setLeaderDisabled={setLeaderDisabled}
                    onPendingClick={onPendingClick}
                    setLeaderDisabledReason={
                      warmingUp
                        ? t('team.setLeaderWarmingUp', {
                            defaultValue: 'Wait for the team to finish starting',
                          })
                        : setLeaderDisabled
                          ? t('team.setLeaderBusy', { defaultValue: 'Team is running; try again when it is idle' })
                          : undefined
                    }
                  />
                );
              })}
            </SortableContext>
          </DndContext>
        </div>
        {/* 两侧渐隐提示「还有更多」，只覆盖滚动区、不盖固定的添加入口 */}
        {showLeftFade && (
          <div
            className='pointer-events-none absolute start-0 top-0 bottom-0 w-28px z-10'
            style={{ background: 'linear-gradient(90deg, var(--color-bg-1), transparent)' }}
          />
        )}
        {showRightFade && (
          <div
            className='pointer-events-none absolute top-0 bottom-0 w-28px z-10'
            style={{
              right: 'var(--team-add-w, 132px)',
              background: 'linear-gradient(270deg, var(--color-bg-1), transparent)',
            }}
          />
        )}
        {/* 固定在最右、不随列表滚动的「添加成员」；左侧一根分隔线与成员列表隔开，按钮本身无边框。 */}
        {addAssistant ? (
          <div className='flex items-center shrink-0 border-s border-solid border-[color:var(--border-base)] px-8px'>
            <TeamAddMemberPopover disabled={memberOpsDisabled}>
              <button
                type='button'
                disabled={memberOpsDisabled}
                data-testid='team-tab-add-member'
                // 禁用态：只把文字调浅，位置/尺寸/背景/边框都不变。
                // 原生 <button>:disabled 会叠加浏览器默认灰底 + 收缩高度，className 的 appearance/bg
                // 在禁用态下可能被 UA 样式盖过；这里用内联 style 强制关掉原生外观并锁定盒模型，保证两态一致。
                style={{
                  appearance: 'none',
                  WebkitAppearance: 'none',
                  background: 'transparent',
                  border: 'none',
                  height: 32,
                  lineHeight: 'normal',
                }}
                className={`flex items-center gap-6px px-10px rounded-8px text-13px font-500 whitespace-nowrap transition-colors duration-150 ${
                  memberOpsDisabled
                    ? 'text-[color:var(--text-disabled)] cursor-not-allowed'
                    : 'text-[color:var(--text-secondary)] hover:text-[color:var(--brand)] hover:bg-[color:var(--bg-2)] cursor-pointer'
                }`}
              >
                <Plus theme='outline' size='15' fill='currentColor' className='leading-none' />
                {t('team.addMember.title', { defaultValue: 'Add member' })}
              </button>
            </TeamAddMemberPopover>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default TeamTabs;
