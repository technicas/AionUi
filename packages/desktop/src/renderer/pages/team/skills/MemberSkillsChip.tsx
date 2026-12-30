/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Member skills chip + popover (REQ-036, P5-1063 §2). Renders nothing when the
 * member's skills field is absent (old backend / not loaded) — degrade by
 * hiding. Empty array still renders `技能 0` so the empty state is reachable.
 */

import { Button, Message, Tooltip } from '@arco-design/web-react';
import { Caution, CloseSmall, Lightning } from '@icon-park/react';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import type { TeamMemberSkill, TeamSkillCatalogEntry } from '@/common/types/team/teamTypes';
import { MemberSkillChip } from './TeamSkillChips';
import { computePanelPosition } from './panelAnchor';
import {
  assistantSkillCount,
  classifySkillMutationError,
  findSkillDescription,
  groupMemberSkills,
  teamSkillCount,
} from './skillModel';
import styles from './skills.module.css';

const SKILLS = 'team.skills.';

export type MemberSkillsChipProps = {
  memberName: string;
  /** Undefined = unknown (hide the whole chip); [] = known empty (show `技能 0`). */
  skills: TeamMemberSkill[] | undefined;
  canManage: boolean;
  onRemoveSkill?: (skill: string) => Promise<void>;
  onListUpdated?: () => void;
  catalog?: TeamSkillCatalogEntry[];
  loading?: boolean;
  loadFailed?: boolean;
  onRetry?: () => void;
  /** Opens the skill-assignment picker for this member (shown only with canManage). */
  onAddSkill?: () => void;
};

type RemoveError = { kind: 'retryable' | 'forbidden'; skill: string };

const PANEL_SIZE = { width: 320, height: 420 };

export const MemberSkillsChip: React.FC<MemberSkillsChipProps> = ({
  memberName,
  skills,
  canManage,
  onRemoveSkill,
  onListUpdated,
  catalog,
  loading = false,
  loadFailed = false,
  onRetry,
  onAddSkill,
}) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number }>({ left: 8, top: 60 });
  const [busySkill, setBusySkill] = useState<string | null>(null);
  const [error, setError] = useState<RemoveError | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const popoverId = useId();

  const total = skills?.length ?? 0;
  const teamCount = teamSkillCount(skills);
  const baseCount = assistantSkillCount(skills);
  const groups = useMemo(() => groupMemberSkills(skills ?? []), [skills]);

  const updatePosition = useCallback(() => {
    const anchor = triggerRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const rtl = getComputedStyle(anchor).direction === 'rtl';
    setPosition(
      computePanelPosition(
        rect,
        PANEL_SIZE,
        { width: window.innerWidth || 1024, height: window.innerHeight || 768 },
        rtl
      )
    );
  }, []);

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    setError(null);
    if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  // Reposition on open/resize; focus the popover container on open.
  useEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    const raf = requestAnimationFrame(() => popRef.current?.focus());
    return () => {
      window.removeEventListener('resize', updatePosition);
      cancelAnimationFrame(raf);
    };
  }, [open, updatePosition]);

  // Outside click closes the popover.
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (popRef.current?.contains(event.target)) return;
      if (triggerRef.current?.contains(event.target)) return;
      close(true);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [close, open]);

  useEffect(() => {
    if (error) errorRef.current?.focus?.();
  }, [error]);

  const removeSkill = useCallback(
    async (skill: string) => {
      if (!onRemoveSkill || busyRef.current) return;
      busyRef.current = true;
      setBusySkill(skill);
      setError(null);
      try {
        await onRemoveSkill(skill);
        Message.success(t(`${SKILLS}memberRemoveSuccess`, { skill }));
      } catch (e) {
        const info = classifySkillMutationError(e);
        if (info.kind === 'stale') {
          Message.info(t(`${SKILLS}memberUpdated`));
          onListUpdated?.();
        } else if (info.kind === 'forbidden') {
          setError({ kind: 'forbidden', skill });
          Message.error(t(`${SKILLS}memberRemoveNoPermission`));
        } else {
          setError({ kind: 'retryable', skill });
          Message.error(t(`${SKILLS}memberRemoveFailed`));
        }
      } finally {
        busyRef.current = false;
        setBusySkill(null);
      }
    },
    [onListUpdated, onRemoveSkill, t]
  );

  if (skills === undefined) return null;

  const ariaLabel =
    teamCount > 0
      ? t(`${SKILLS}memberChipAriaTeam`, { name: memberName, count: total, team: teamCount })
      : t(`${SKILLS}memberChipAria`, { name: memberName, count: total });
  const iconClass = teamCount > 0 ? styles.chipIconTeam : styles.chipIconAssistant;
  const removeAria = (skill: string) => t(`${SKILLS}memberRemoveAria`, { skill });
  const confirmTitle = (skill: string) => t(`${SKILLS}memberRemoveConfirmTitle`, { skill });
  const confirmContent = t(`${SKILLS}memberRemoveConfirmContent`);
  const confirmOk = t(`${SKILLS}memberRemoveConfirmOk`);

  const renderGroup = (kind: 'team' | 'assistant', list: TeamMemberSkill[], label: string) => {
    if (list.length === 0) return null;
    return (
      <div className={styles.popSection} role='group' aria-label={label} data-testid={`member-skills-group-${kind}`}>
        <span className={styles.groupLabel}>{label}</span>
        <div className={styles.skillsRow}>
          {list.map((skill) => (
            <MemberSkillChip
              key={`${skill.source}\0${skill.name}`}
              skill={skill}
              sourceLabel={label}
              description={findSkillDescription(catalog, skill.name)}
              testId={`member-skill-chip-${skill.name}`}
              remove={
                kind === 'team' && canManage && onRemoveSkill
                  ? {
                      testId: `member-skill-remove-${skill.name}`,
                      ariaLabel: removeAria(skill.name),
                      confirmTitle: confirmTitle(skill.name),
                      confirmContent,
                      confirmOk,
                      busy: busySkill === skill.name,
                      disabled: Boolean(busySkill) && busySkill !== skill.name,
                      onConfirm: () => removeSkill(skill.name),
                    }
                  : undefined
              }
            />
          ))}
        </div>
      </div>
    );
  };

  const popover = open
    ? createPortal(
        <div
          ref={popRef}
          id={popoverId}
          role='dialog'
          aria-modal='false'
          aria-labelledby={`${popoverId}-title`}
          data-testid='member-skills-popover'
          tabIndex={-1}
          className={styles.popover}
          style={{ left: position.left, top: position.top }}
          aria-busy={busySkill ? 'true' : undefined}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              close(true);
            }
          }}
        >
          <div className={styles.popHeader}>
            <span className={iconClass} aria-hidden='true'>
              <Lightning theme='outline' size='13' fill='currentColor' />
            </span>
            <span id={`${popoverId}-title`} className={styles.popTitle}>
              {t(`${SKILLS}memberPopoverTitle`, { name: memberName })}
            </span>
            <button
              type='button'
              className={styles.popClose}
              data-testid='member-skills-popover-close'
              aria-label={t('common.close', { defaultValue: 'Close' })}
              onClick={() => close(true)}
            >
              <CloseSmall theme='outline' size='13' fill='currentColor' aria-hidden='true' />
            </button>
          </div>

          {loading ? (
            <div className={styles.loadingState} role='status'>
              <span className={styles.spinDot} aria-hidden='true' />
              <span>{t(`${SKILLS}memberSkillsLoading`)}</span>
            </div>
          ) : loadFailed ? (
            <div className={styles.rowError} role='alert' data-testid='member-skills-error'>
              <Caution theme='outline' size='12' aria-hidden='true' />
              <span>{t(`${SKILLS}memberSkillsLoadFailed`)}</span>
              {onRetry && (
                <button type='button' className={styles.retryLink} onClick={onRetry}>
                  {t('common.retry', { defaultValue: 'Retry' })}
                </button>
              )}
            </div>
          ) : total === 0 ? (
            <div className={styles.popEmpty} data-testid='member-skills-empty'>
              {t(`${SKILLS}memberEmpty`)}
            </div>
          ) : (
            <>
              {renderGroup('team', groups.team, t(`${SKILLS}group.team`))}
              {renderGroup('assistant', groups.assistant, t(`${SKILLS}group.assistant`))}
              {groups.assistant.length > 0 && <p className={styles.popNote}>{t(`${SKILLS}assistantNote`)}</p>}
            </>
          )}

          {error && (
            <div
              ref={errorRef}
              tabIndex={-1}
              role='alert'
              aria-live='assertive'
              className={styles.rowError}
              data-testid='member-skills-error'
            >
              <Caution theme='outline' size='12' aria-hidden='true' />
              <span>
                {error.kind === 'forbidden' ? t(`${SKILLS}memberRemoveNoPermission`) : t(`${SKILLS}memberRemoveFailed`)}
              </span>
              {error.kind === 'retryable' && (
                <button
                  type='button'
                  className={styles.retryLink}
                  data-testid='member-skills-retry'
                  onClick={() => void removeSkill(error.skill)}
                >
                  {t('common.retry', { defaultValue: 'Retry' })}
                </button>
              )}
            </div>
          )}

          <div className={styles.popDivider} />
          {canManage && onAddSkill ? (
            <div className={styles.popActions}>
              <Button
                size='small'
                type='secondary'
                data-testid='member-skills-add'
                disabled={Boolean(busySkill)}
                onClick={() => {
                  close(true);
                  onAddSkill();
                }}
              >
                {t(`${SKILLS}memberAssignOpen`)}
              </Button>
            </div>
          ) : null}
          <p className={styles.popNote}>
            {canManage ? t(`${SKILLS}nextTurnHint`) : t(`${SKILLS}memberRemoveNoPermission`)}
          </p>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <Tooltip
        content={
          teamCount > 0
            ? t(`${SKILLS}memberBadgeTitle`, { team: teamCount, base: baseCount })
            : t(`${SKILLS}memberChipAria`, { name: memberName, count: total })
        }
        mini
      >
        <button
          ref={triggerRef}
          type='button'
          className={styles.chipTrigger}
          data-testid='member-skills-chip'
          aria-haspopup='dialog'
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          aria-label={ariaLabel}
          onClick={() => (open ? close(false) : setOpen(true))}
        >
          <span className={iconClass} aria-hidden='true'>
            <Lightning theme='outline' size='12' fill='currentColor' />
          </span>
          <span className={styles.chipTriggerLabel}>{t(`${SKILLS}memberChip`)}</span>
          <span className={styles.chipCount}>{total}</span>
        </button>
      </Tooltip>
      {popover}
    </>
  );
};

export default MemberSkillsChip;
