/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CheckOne, CloseSmall, Drag, Edit, FileText, Lightning } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { TeamAssistant, TeamMemberSkill, TeammateStatus } from '@/common/types/team/teamTypes';
import { restrictToVerticalAxis } from '@/renderer/utils/ui/dndModifiers';
import AgentStatusBadge from './AgentStatusBadge';
import TeamAgentIdentity from './TeamAgentIdentity';
import styles from './TeamMembersPanel.module.css';
import type { AssistantRulesStatus } from '../hooks/useTeamAssistantRulesStatus';
import { hasMemberRules } from '../utils/memberRules';
import { assistantSkillCount, teamSkillCount as countTeamSkills } from '../skills/skillModel';
import skillsStyles from '../skills/skills.module.css';

type StatusLookup = {
  get(key: string): { status: TeammateStatus } | undefined;
};

type PanelRowProps = {
  assistant: TeamAssistant;
  isActive: boolean;
  isLeader: boolean;
  status: TeammateStatus;
  warmupFailed: boolean;
  color: string;
  pendingCount: number;
  rulesStatus?: AssistantRulesStatus;
  teamSkillCount: number;
  baseSkillCount: number;
  managing: boolean;
  renameDisabled: boolean;
  renameDisabledReason?: string;
  setLeaderDisabled: boolean;
  setLeaderDisabledReason?: string;
  removeDisabled: boolean;
  removeDisabledReason?: string;
  editing: boolean;
  editValue: string;
  focused: boolean;
  onEditValueChange: (value: string) => void;
  onStartEdit: () => void;
  onEditCommit: () => void;
  onEditCancel: () => void;
  onFocusRow: () => void;
  onSelect: () => void;
  onRowKeyDown: (event: React.KeyboardEvent<HTMLElement>) => void;
  onSetLeader?: () => void;
  onEditRules?: () => void;
  onRemove?: () => void;
  onReorderStep: (direction: -1 | 1) => void;
  rowRef?: (node: HTMLElement | null) => void;
};

const PanelRow: React.FC<PanelRowProps> = ({
  assistant,
  isActive,
  isLeader,
  status,
  warmupFailed,
  color,
  pendingCount,
  rulesStatus,
  teamSkillCount,
  baseSkillCount,
  managing,
  renameDisabled,
  renameDisabledReason,
  setLeaderDisabled,
  setLeaderDisabledReason,
  removeDisabled,
  removeDisabledReason,
  editing,
  editValue,
  focused,
  onEditValueChange,
  onStartEdit,
  onEditCommit,
  onEditCancel,
  onFocusRow,
  onSelect,
  onRowKeyDown,
  onSetLeader,
  onEditRules,
  onRemove,
  onReorderStep,
}) => {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const configuredRulesLabel = t('team.memberRules.configured', { defaultValue: 'Member rules set' });
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: assistant.slot_id,
    // P5-1802: a boolean `disabled` only disables dragging — dnd-kit keeps the droppable enabled,
    // so dropping onto the Leader row used to resolve to over=leader and reorderAssistants ignored it
    // (toIndex=-1). The object form turns the Leader row off as a drop target: dragging onto it then
    // snaps to the nearest teammate (the first one) with a real preview.
    disabled: isLeader ? { draggable: true, droppable: true } : !managing,
  });

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const rowMain = (
    <TeamAgentIdentity
      assistant_name={assistant.assistant_name}
      assistant_backend={assistant.assistant_backend}
      icon={assistant.icon}
      conversation_id={assistant.conversation_id}
      isLeader={isLeader}
      className='min-w-0 flex-1 !gap-6px'
      logoClassName={`w-22px h-22px object-cover rounded-full ${warmupFailed ? 'grayscale' : ''}`}
      avatarClassName={`w-22px h-22px rounded-full flex items-center justify-center text-12px leading-none bg-fill-2 shrink-0 ${warmupFailed ? 'grayscale' : ''}`}
      nameClassName={editing ? 'min-w-0 flex-1' : 'min-w-0 flex-1 text-13px font-500'}
      nameStyle={editing ? undefined : { color }}
      nameNode={
        editing ? (
          <input
            ref={inputRef}
            data-testid={`team-panel-rename-input-${assistant.slot_id}`}
            className={styles.rowInput}
            value={editValue}
            onChange={(event) => onEditValueChange(event.target.value)}
            onBlur={onEditCommit}
            onClick={(event) => event.stopPropagation()}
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
        ) : undefined
      }
      avatarOverlay={
        warmupFailed ? (
          <span
            data-testid={`team-panel-failed-${assistant.slot_id}`}
            className='absolute -end-2px -bottom-2px w-12px h-12px rounded-full flex items-center justify-center text-9px font-700 text-white'
            style={{ background: 'var(--danger)', border: '1.5px solid var(--bg-base)' }}
          >
            !
          </span>
        ) : (
          <AgentStatusBadge status={status} testId={`team-panel-status-${assistant.slot_id}`} />
        )
      }
    />
  );

  const rowBody = (
    <>
      {rulesStatus && (
        <span
          data-testid={`team-panel-rules-${assistant.slot_id}`}
          className={styles.rowRules}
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
      {rowMain}
      {hasMemberRules(assistant.member_rules) && (
        <span
          data-testid={`team-panel-rules-configured-${assistant.slot_id}`}
          className={styles.rowRulesConfigured}
          role='img'
          aria-label={configuredRulesLabel}
          title={configuredRulesLabel}
        >
          <FileText theme='outline' size={12} fill='currentColor' aria-hidden='true' />
        </span>
      )}
      {teamSkillCount > 0 && (
        <span
          className={skillsStyles.rowSkills}
          data-testid={`team-panel-skills-${assistant.slot_id}`}
          aria-hidden='true'
          title={t('team.skills.memberBadgeTitle', { team: teamSkillCount, base: baseSkillCount })}
        >
          <Lightning theme='outline' size='10' fill='currentColor' aria-hidden='true' />
          {teamSkillCount}
        </span>
      )}
      {pendingCount > 0 && (
        <span className={styles.rowPending} title={`${pendingCount}`} aria-label={`${pendingCount}`}>
          ‼️
        </span>
      )}
      {isActive && (
        <span className={styles.rowCheck} aria-hidden='true'>
          <CheckOne theme='outline' size={14} fill='currentColor' />
        </span>
      )}
    </>
  );

  return (
    <div
      ref={setNodeRef}
      className={styles.row}
      data-active={isActive ? 'true' : 'false'}
      data-testid={`team-panel-row-wrap-${assistant.slot_id}`}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.72 : undefined,
        zIndex: isDragging ? 1 : undefined,
      }}
    >
      {managing && !isLeader && (
        <button
          ref={setActivatorNodeRef}
          type='button'
          data-testid={`team-tab-drag-${assistant.slot_id}`}
          className={styles.grip}
          aria-label={t('team.reorderMember', { defaultValue: 'Drag to reorder member' })}
          title={t('team.reorderMember', { defaultValue: 'Drag to reorder member' })}
          {...attributes}
          {...listeners}
          onKeyDown={(event) => {
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              event.stopPropagation();
              onReorderStep(-1);
            } else if (event.key === 'ArrowDown') {
              event.preventDefault();
              event.stopPropagation();
              onReorderStep(1);
            }
          }}
        >
          <Drag theme='outline' size={14} fill='currentColor' />
        </button>
      )}
      {editing ? (
        <div
          className={styles.rowMain}
          data-testid={`team-panel-row-${assistant.slot_id}`}
          data-row-focused={focused ? 'true' : 'false'}
          tabIndex={-1}
          onClick={(event) => event.stopPropagation()}
        >
          {rowBody}
        </div>
      ) : (
        <button
          type='button'
          className={styles.rowMain}
          data-testid={`team-panel-row-${assistant.slot_id}`}
          data-row-focused={focused ? 'true' : 'false'}
          aria-current={isActive ? 'true' : undefined}
          tabIndex={focused ? 0 : -1}
          onFocus={onFocusRow}
          onClick={onSelect}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
              onRowKeyDown(event);
            }
          }}
        >
          {rowBody}
        </button>
      )}
      {managing && (
        <span className={styles.rowActions}>
          {onEditRules && (
            <button
              type='button'
              data-testid={`team-panel-edit-rules-${assistant.slot_id}`}
              className={styles.rowAction}
              aria-label={t('team.memberRules.edit', { defaultValue: 'Edit rules' })}
              title={
                assistant.assistant_id
                  ? t('team.memberRules.edit', { defaultValue: 'Edit rules' })
                  : t('team.memberRules.noAssistant', {
                      defaultValue: 'This member has no assistant bound, so its rules cannot be edited.',
                    })
              }
              disabled={!assistant.assistant_id}
              onClick={(event) => {
                event.stopPropagation();
                if (assistant.assistant_id) onEditRules();
              }}
            >
              <FileText theme='outline' size={14} fill='currentColor' />
            </button>
          )}
          <button
            type='button'
            data-testid={`team-tab-edit-${assistant.slot_id}`}
            className={styles.rowAction}
            aria-label={t('team.sider.rename', { defaultValue: 'Rename' })}
            title={renameDisabled ? renameDisabledReason : t('team.sider.rename', { defaultValue: 'Rename' })}
            disabled={renameDisabled}
            onClick={(event) => {
              event.stopPropagation();
              if (!renameDisabled) onStartEdit();
            }}
          >
            <Edit theme='outline' size={14} fill='currentColor' />
          </button>
          {!isLeader && onSetLeader && (
            <button
              type='button'
              data-testid={`team-tab-set-leader-${assistant.slot_id}`}
              className={styles.rowAction}
              aria-label={t('team.setLeader', { defaultValue: 'Make leader' })}
              aria-disabled={setLeaderDisabled ? 'true' : undefined}
              title={setLeaderDisabled ? setLeaderDisabledReason : t('team.setLeader', { defaultValue: 'Make leader' })}
              onClick={(event) => {
                event.stopPropagation();
                if (!setLeaderDisabled) onSetLeader();
              }}
            >
              <svg width='14' height='14' viewBox='0 0 16 16' fill='none' aria-hidden='true' className='block'>
                <path
                  d='M2.3 13L1.2 4.7L4.8 6.5L8 2.1L11.2 6.5L14.8 4.7L13.7 13H2.3Z'
                  strokeWidth='1.25'
                  strokeLinejoin='round'
                  style={{ fill: 'var(--warning)', stroke: 'currentColor' }}
                />
              </svg>
            </button>
          )}
          {!isLeader && onRemove && (
            <button
              type='button'
              data-testid={`team-tab-remove-${assistant.slot_id}`}
              className={`${styles.rowAction} ${styles.rowActionDanger}`}
              aria-label={t('common.remove', { defaultValue: 'Remove' })}
              title={removeDisabled ? removeDisabledReason : t('common.remove', { defaultValue: 'Remove' })}
              disabled={removeDisabled}
              onClick={(event) => {
                event.stopPropagation();
                if (!removeDisabled) onRemove();
              }}
            >
              <CloseSmall theme='outline' size={15} fill='currentColor' />
            </button>
          )}
        </span>
      )}
      {/* Keep the arrow-key handler wired on the row for non-button focus contexts. */}
      <span className='sr-only' onKeyDown={(event) => onRowKeyDown(event)} aria-hidden='true' />
    </div>
  );
};

type TeamMembersPanelProps = {
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  assistants: TeamAssistant[];
  activeSlotId: string;
  statusMap: StatusLookup;
  colorOf: (slot_id: string | undefined) => string;
  pendingCounts?: Map<string, number>;
  rulesStatusBySlot?: Map<string, AssistantRulesStatus>;
  failedSlotIds?: Set<string>;
  skillsBySlot?: Map<string, TeamMemberSkill[]>;
  pendingSkillRequests?: number;
  skillRequestsSupported?: boolean;
  onOpenSkillRequests?: (anchor: HTMLButtonElement | null) => void;
  warmingUp: boolean;
  setLeaderDisabled: boolean;
  setLeaderDisabledReason?: string;
  onSelectSlot: (slot_id: string) => void;
  onRename?: (slot_id: string, new_name: string) => void;
  onRemove?: (slot_id: string) => void;
  onSetLeader?: (slot_id: string) => void;
  onEditRules?: (slot_id: string) => void;
  onReorder: (fromSlotId: string, toSlotId: string) => void;
  onClose: (restoreFocus: boolean) => void;
};

/** "All members" panel (portal, non-modal dialog) anchored to the manage-members launcher. */
const TeamMembersPanel: React.FC<TeamMembersPanelProps> = ({
  anchorRef,
  assistants,
  activeSlotId,
  statusMap,
  colorOf,
  pendingCounts,
  rulesStatusBySlot,
  failedSlotIds,
  skillsBySlot,
  pendingSkillRequests = 0,
  skillRequestsSupported,
  onOpenSkillRequests,
  warmingUp,
  setLeaderDisabled,
  setLeaderDisabledReason,
  onSelectSlot,
  onRename,
  onRemove,
  onSetLeader,
  onEditRules,
  onReorder,
  onClose,
}) => {
  const { t } = useTranslation();
  const panelRef = useRef<HTMLDivElement>(null);
  const manageBtnRef = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number }>({ left: 8, top: 60 });
  const [managing, setManaging] = useState(false);
  const [editingSlot, setEditingSlot] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [focusedSlot, setFocusedSlot] = useState(activeSlotId);

  const renameDisabled = warmingUp || !onRename;
  const renameDisabledReason = warmingUp
    ? t('team.setLeaderWarmingUp', { defaultValue: 'Wait for the team to finish starting' })
    : undefined;
  const removeDisabled = warmingUp || !onRemove;
  const removeDisabledReason = renameDisabledReason;
  const manageDisabled = warmingUp;
  const teammateSlots = useMemo(
    () => assistants.filter((assistant) => assistant.role !== 'leader').map((assistant) => assistant.slot_id),
    [assistants]
  );
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    const viewportWidth = window.innerWidth || 1024;
    const viewportHeight = window.innerHeight || 768;
    const width = Math.min(360, viewportWidth - 16);
    const height = Math.min(viewportHeight * 0.58, 430);
    if (!anchor) {
      setPosition({ left: 8, top: 60 });
      return;
    }
    const rect = anchor.getBoundingClientRect();
    const rtl = getComputedStyle(anchor).direction === 'rtl';
    const preferredLeft = rtl ? rect.right - width : rect.left;
    const left = Math.min(Math.max(8, preferredLeft), Math.max(8, viewportWidth - width - 8));
    let top = rect.bottom + 6;
    if (top + height > viewportHeight - 8) top = Math.max(8, rect.top - 6 - height);
    setPosition({ left, top });
  }, [anchorRef]);

  useEffect(() => {
    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [updatePosition]);

  // Focus the active row when the panel opens.
  useEffect(() => {
    const target = activeSlotId || assistants[0]?.slot_id;
    if (!target) return;
    setFocusedSlot(target);
    const frame = requestAnimationFrame(() => {
      const el = panelRef.current?.querySelector<HTMLElement>(`[data-testid="team-panel-row-${target}"]`);
      el?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [activeSlotId, assistants]);

  // Outside click closes the panel and returns focus to the launcher.
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (panelRef.current?.contains(event.target)) return;
      if (anchorRef.current?.contains(event.target)) return;
      onClose(true);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [anchorRef, onClose]);

  const focusRow = useCallback((slot_id: string) => {
    requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLElement>(`[data-testid="team-panel-row-${slot_id}"]`)?.focus();
    });
  }, []);
  const focusRowNow = useCallback((slot_id: string) => {
    panelRef.current?.querySelector<HTMLElement>(`[data-testid="team-panel-row-${slot_id}"]`)?.focus();
  }, []);

  const cancelEditing = useCallback(() => {
    setEditingSlot(null);
    setEditValue('');
  }, []);

  const commitEditing = useCallback(
    (slot_id: string) => {
      const assistant = assistants.find((item) => item.slot_id === slot_id);
      const trimmed = editValue.trim();
      if (trimmed && trimmed !== assistant?.assistant_name) {
        onRename?.(slot_id, trimmed);
      }
      cancelEditing();
    },
    [assistants, editValue, onRename, cancelEditing]
  );

  const moveRowFocus = useCallback(
    (fromSlot: string, direction: -1 | 1 | 'home' | 'end') => {
      const ordered = assistants.map((assistant) => assistant.slot_id);
      if (ordered.length === 0) return;
      const currentIndex = Math.max(0, ordered.indexOf(fromSlot));
      const nextIndex =
        direction === 'home'
          ? 0
          : direction === 'end'
            ? ordered.length - 1
            : (currentIndex + direction + ordered.length) % ordered.length;
      const nextSlot = ordered[nextIndex];
      setFocusedSlot(nextSlot);
      focusRowNow(nextSlot);
    },
    [assistants, focusRowNow]
  );

  const handleDragEnd = useCallback(
    ({ active, over }: DragEndEvent) => {
      if (!over) return;
      const overId = String(over.id);
      // P5-1802: only teammates are valid drop targets (the Leader row stays pinned first).
      if (!teammateSlots.includes(overId)) return;
      if (String(active.id) === overId) return;
      onReorder(String(active.id), overId);
    },
    [onReorder, teammateSlots]
  );

  const closeOrStepBack = useCallback(() => {
    if (editingSlot) {
      cancelEditing();
      focusRow(editingSlot);
      return;
    }
    if (managing) {
      setManaging(false);
      requestAnimationFrame(() => manageBtnRef.current?.focus());
      return;
    }
    onClose(true);
  }, [editingSlot, managing, cancelEditing, focusRow, onClose]);

  const reorderStep = useCallback(
    (slot_id: string, direction: -1 | 1) => {
      const index = teammateSlots.indexOf(slot_id);
      if (index === -1) return;
      const neighborIndex = index + direction;
      if (neighborIndex < 0 || neighborIndex >= teammateSlots.length) return;
      onReorder(slot_id, teammateSlots[neighborIndex]);
      requestAnimationFrame(() => {
        panelRef.current?.querySelector<HTMLElement>(`[data-testid="team-tab-drag-${slot_id}"]`)?.focus();
      });
      panelRef.current?.querySelector<HTMLElement>(`[data-testid="team-tab-drag-${slot_id}"]`)?.focus();
    },
    [teammateSlots, onReorder]
  );

  const title = t('team.activity.control.allMembers', { defaultValue: 'All members' });

  return createPortal(
    <div
      ref={panelRef}
      id='members-panel'
      role='dialog'
      aria-modal='false'
      aria-label={title}
      data-testid='team-members-panel'
      tabIndex={-1}
      className={styles.panel}
      style={{ left: position.left, top: position.top }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          closeOrStepBack();
        }
      }}
    >
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <span className={styles.title}>{title}</span>
          <span className={styles.countBadge}>{assistants.length}</span>
        </div>
        {onOpenSkillRequests && skillRequestsSupported !== false && (
          <button
            type='button'
            data-testid='team-panel-skill-requests'
            className={skillsStyles.headerRequestButton}
            aria-label={
              pendingSkillRequests > 0
                ? t('team.skillRequests.entryAria', { count: pendingSkillRequests })
                : t('team.skillRequests.entryAriaNone')
            }
            title={
              pendingSkillRequests > 0
                ? t('team.skillRequests.entryAria', { count: pendingSkillRequests })
                : t('team.skillRequests.entryAriaNone')
            }
            onClick={(event) => {
              const anchor = event.currentTarget;
              onClose(false);
              onOpenSkillRequests(anchor);
            }}
          >
            <Lightning theme='outline' size='14' fill='currentColor' aria-hidden='true' />
            {pendingSkillRequests > 0 && (
              <span className={skillsStyles.headerRequestDot} aria-hidden='true'>
                {pendingSkillRequests > 9 ? '9+' : pendingSkillRequests}
              </span>
            )}
          </button>
        )}
        <button
          ref={manageBtnRef}
          type='button'
          data-testid='team-panel-manage'
          className={styles.ghostButton}
          aria-pressed={managing}
          disabled={manageDisabled}
          title={
            manageDisabled
              ? t('team.setLeaderWarmingUp', { defaultValue: 'Wait for the team to finish starting' })
              : managing
                ? t('team.panelDone', { defaultValue: 'Done' })
                : t('team.panelManage', { defaultValue: 'Manage' })
          }
          onClick={() => {
            if (manageDisabled) return;
            setManaging((value) => !value);
          }}
        >
          {managing ? t('team.panelDone', { defaultValue: 'Done' }) : t('team.panelManage', { defaultValue: 'Manage' })}
        </button>
        <button
          type='button'
          data-testid='team-panel-close'
          className={styles.iconButton}
          aria-label={t('common.close', { defaultValue: 'Close' })}
          title={t('common.close', { defaultValue: 'Close' })}
          onClick={() => onClose(true)}
        >
          <CloseSmall theme='outline' size={15} fill='currentColor' />
        </button>
      </div>
      <div className={styles.list}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis]}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={teammateSlots} strategy={verticalListSortingStrategy}>
            {assistants.map((assistant) => {
              const isLeader = assistant.role === 'leader';
              const status = statusMap.get(assistant.slot_id)?.status ?? assistant.status;
              return (
                <PanelRow
                  key={assistant.slot_id}
                  assistant={assistant}
                  isActive={assistant.slot_id === activeSlotId}
                  isLeader={isLeader}
                  status={status}
                  warmupFailed={failedSlotIds?.has(assistant.slot_id) ?? false}
                  color={colorOf(assistant.slot_id)}
                  pendingCount={pendingCounts?.get(assistant.slot_id) ?? 0}
                  rulesStatus={rulesStatusBySlot?.get(assistant.slot_id)}
                  teamSkillCount={countTeamSkills(skillsBySlot?.get(assistant.slot_id))}
                  baseSkillCount={assistantSkillCount(skillsBySlot?.get(assistant.slot_id))}
                  managing={managing}
                  renameDisabled={renameDisabled}
                  renameDisabledReason={renameDisabledReason}
                  setLeaderDisabled={setLeaderDisabled}
                  setLeaderDisabledReason={setLeaderDisabledReason}
                  removeDisabled={removeDisabled}
                  removeDisabledReason={removeDisabledReason}
                  editing={editingSlot === assistant.slot_id}
                  editValue={editValue}
                  focused={focusedSlot === assistant.slot_id}
                  onEditValueChange={setEditValue}
                  onStartEdit={() => {
                    if (renameDisabled) return;
                    setEditingSlot(assistant.slot_id);
                    setEditValue(assistant.assistant_name);
                  }}
                  onEditCommit={() => {
                    if (editingSlot === assistant.slot_id) commitEditing(assistant.slot_id);
                  }}
                  onEditCancel={() => {
                    if (editingSlot === assistant.slot_id) {
                      cancelEditing();
                      focusRow(assistant.slot_id);
                    }
                  }}
                  onFocusRow={() => setFocusedSlot(assistant.slot_id)}
                  onSelect={() => onSelectSlot(assistant.slot_id)}
                  onRowKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault();
                      moveRowFocus(assistant.slot_id, 1);
                    } else if (event.key === 'ArrowUp') {
                      event.preventDefault();
                      moveRowFocus(assistant.slot_id, -1);
                    } else if (event.key === 'Home') {
                      event.preventDefault();
                      moveRowFocus(assistant.slot_id, 'home');
                    } else if (event.key === 'End') {
                      event.preventDefault();
                      moveRowFocus(assistant.slot_id, 'end');
                    }
                  }}
                  onSetLeader={!isLeader && onSetLeader ? () => onSetLeader(assistant.slot_id) : undefined}
                  onEditRules={onEditRules ? () => onEditRules(assistant.slot_id) : undefined}
                  onRemove={!isLeader && onRemove ? () => onRemove(assistant.slot_id) : undefined}
                  onReorderStep={(direction) => reorderStep(assistant.slot_id, direction)}
                />
              );
            })}
          </SortableContext>
        </DndContext>
      </div>
    </div>,
    document.body
  );
};

export default TeamMembersPanel;
