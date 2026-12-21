/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Task skill chips (REQ-036, P5-1063 §1): source-grouped "ticket" chips
 * (solid brand = team-assigned, dashed neutral = assistant baseline), per-group
 * fold `+N`, and permission-gated removal via Popconfirm. Empty skills render
 * nothing so an ordinary task card is pixel-identical to before.
 */

import { Message, Popconfirm } from '@arco-design/web-react';
import { Caution, CloseSmall, Lightning } from '@icon-park/react';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { TeamMemberSkill, TeamSkillCatalogEntry, TeamTaskSkill } from '@/common/types/team/teamTypes';
import {
  classifySkillMutationError,
  findSkillDescription,
  groupTaskSkills,
  normalizeTaskSkills,
  sliceVisible,
} from './skillModel';
import styles from './skills.module.css';

const SKILLS = 'team.skills.';

export type SkillChipKind = 'team' | 'assistant';

export type SkillChipRemoveProps = {
  testId?: string;
  ariaLabel: string;
  confirmTitle: string;
  confirmContent: string;
  confirmOk: string;
  onConfirm: () => Promise<void> | void;
  disabled?: boolean;
  busy?: boolean;
};

export type SkillChipProps = {
  name: string;
  kind: SkillChipKind;
  sourceLabel: string;
  description?: string;
  /** Appended to `title` for assistant-baseline chips (why it cannot be removed). */
  assistantHint?: string;
  testId?: string;
  remove?: SkillChipRemoveProps;
};

export const SkillChip: React.FC<SkillChipProps> = ({
  name,
  kind,
  sourceLabel,
  description,
  assistantHint,
  testId,
  remove,
}) => {
  const { t } = useTranslation();
  const ariaLabel = t(`${SKILLS}chipAria`, { skill: name, source: sourceLabel });
  const baseTitle = description
    ? t(`${SKILLS}chipTitleDesc`, { skill: name, source: sourceLabel, description })
    : t(`${SKILLS}chipTitle`, { skill: name, source: sourceLabel });
  const title = kind === 'assistant' && assistantHint ? `${baseTitle} · ${assistantHint}` : baseTitle;
  const chip = (
    <span
      className={`${styles.chip} ${kind === 'team' ? styles.chipTeam : styles.chipAssistant}`}
      data-testid={testId}
      data-skill-source={kind}
      aria-label={ariaLabel}
      title={title}
    >
      <span className={styles.chipIcon} aria-hidden='true'>
        <Lightning theme='outline' size='11' fill='currentColor' />
      </span>
      <span className={styles.chipName}>
        <bdi dir='ltr'>{name}</bdi>
      </span>
      {remove &&
        (remove.busy ? (
          <span className={styles.spinDot} role='status' aria-label={t(`${SKILLS}removing`)} />
        ) : (
          <Popconfirm
            title={remove.confirmTitle}
            content={remove.confirmContent}
            okText={remove.confirmOk}
            cancelText={t('common.cancel', { defaultValue: 'Cancel' })}
            okButtonProps={{ status: 'danger' }}
            trigger='click'
            position='top'
            onOk={() => remove.onConfirm()}
          >
            <button
              type='button'
              className={styles.removeChip}
              data-testid={remove.testId}
              aria-label={remove.ariaLabel}
              aria-disabled={remove.disabled ? 'true' : undefined}
              disabled={remove.disabled}
              onClick={(event) => {
                event.stopPropagation();
              }}
            >
              <CloseSmall theme='outline' size='10' fill='currentColor' aria-hidden='true' />
            </button>
          </Popconfirm>
        ))}
    </span>
  );
  return chip;
};

type SkillGroupProps = {
  label: string;
  kind: SkillChipKind;
  skills: TeamTaskSkill[];
  catalog?: TeamSkillCatalogEntry[];
  testIdPrefix: string;
  assistantHint?: string;
  canRemove?: boolean;
  busySkill?: string | null;
  onRemove?: (skill: string) => Promise<void>;
  removeAria: (skill: string) => string;
  confirmTitle: (skill: string) => string;
  confirmContent: string;
  confirmOk: string;
};

const SkillGroup: React.FC<SkillGroupProps> = ({
  label,
  kind,
  skills,
  catalog,
  testIdPrefix,
  assistantHint,
  canRemove,
  busySkill,
  onRemove,
  removeAria,
  confirmTitle,
  confirmContent,
  confirmOk,
}) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const groupId = useId();
  const { visible, hidden } = sliceVisible(skills);
  const shown = expanded ? skills : visible;
  const sourceLabel = label;
  return (
    <div className={styles.group} role='group' aria-label={label} data-testid={`${testIdPrefix}-group-${kind}`}>
      <span className={styles.groupLabel}>{label}</span>
      <div id={groupId} className={styles.group} role='presentation'>
        {shown.map((skill) => (
          <SkillChip
            key={`${skill.name}\0${skill.source}`}
            name={skill.name}
            kind={kind}
            sourceLabel={sourceLabel}
            description={findSkillDescription(catalog, skill.name)}
            assistantHint={assistantHint}
            testId={`${testIdPrefix}-chip-${skill.name}`}
            remove={
              kind === 'team' && canRemove && onRemove
                ? {
                    testId: `${testIdPrefix}-remove-${skill.name}`,
                    ariaLabel: removeAria(skill.name),
                    confirmTitle: confirmTitle(skill.name),
                    confirmContent,
                    confirmOk,
                    busy: busySkill === skill.name,
                    disabled: Boolean(busySkill) && busySkill !== skill.name,
                    onConfirm: () => onRemove(skill.name),
                  }
                : undefined
            }
          />
        ))}
      </div>
      {hidden > 0 && !expanded && (
        <button
          type='button'
          className={styles.moreChip}
          data-testid={`${testIdPrefix}-more`}
          aria-expanded={false}
          aria-controls={groupId}
          aria-label={t(`${SKILLS}moreAria`, { count: hidden })}
          onClick={() => setExpanded(true)}
        >
          {t(`${SKILLS}more`, { count: hidden })}
        </button>
      )}
      {expanded && skills.length > 3 && (
        <button
          type='button'
          className={styles.moreChip}
          data-testid={`${testIdPrefix}-less`}
          aria-expanded={true}
          aria-controls={groupId}
          aria-label={t(`${SKILLS}lessAria`)}
          onClick={() => setExpanded(false)}
        >
          {t(`${SKILLS}less`)}
        </button>
      )}
    </div>
  );
};

export type TaskSkillsRowProps = {
  taskId: string;
  skills?: Array<string | TeamTaskSkill>;
  canManageSkills?: boolean;
  onRemoveTaskSkill?: (taskId: string, skill: string) => Promise<void>;
  onTaskUpdated?: () => void;
  catalog?: TeamSkillCatalogEntry[];
};

type RowError = { kind: 'retryable' | 'forbidden'; skill: string };

export const TaskSkillsRow: React.FC<TaskSkillsRowProps> = ({
  taskId,
  skills,
  canManageSkills = false,
  onRemoveTaskSkill,
  onTaskUpdated,
  catalog,
}) => {
  const { t } = useTranslation();
  const normalized = useMemo(() => normalizeTaskSkills(skills), [skills]);
  const signature = useMemo(() => normalized.map((skill) => `${skill.source}:${skill.name}`).join('|'), [normalized]);
  const [removed, setRemoved] = useState<Set<string>>(() => new Set());
  const [busySkill, setBusySkill] = useState<string | null>(null);
  const [error, setError] = useState<RowError | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);

  // New server data resets optimistic removals (a later re-add shows again).
  useEffect(() => {
    setRemoved(new Set());
  }, [signature]);

  const visibleSkills = useMemo(
    () => normalized.filter((skill) => !(skill.source === 'team' && removed.has(skill.name))),
    [normalized, removed]
  );
  const groups = useMemo(() => groupTaskSkills(visibleSkills), [visibleSkills]);

  useEffect(() => {
    if (error) errorRef.current?.focus?.();
  }, [error]);

  const removeSkill = useCallback(
    async (skill: string) => {
      if (!onRemoveTaskSkill || busyRef.current) return;
      busyRef.current = true;
      setBusySkill(skill);
      setError(null);
      try {
        await onRemoveTaskSkill(taskId, skill);
        setRemoved((current) => new Set(current).add(skill));
        Message.success(t(`${SKILLS}removeSuccess`, { skill }));
      } catch (e) {
        const info = classifySkillMutationError(e);
        if (info.kind === 'stale') {
          setRemoved((current) => new Set(current).add(skill));
          Message.info(t(`${SKILLS}taskUpdated`));
          onTaskUpdated?.();
        } else if (info.kind === 'forbidden') {
          setError({ kind: 'forbidden', skill });
          Message.error(t(`${SKILLS}removeNoPermission`));
        } else {
          setError({ kind: 'retryable', skill });
          Message.error(t(`${SKILLS}removeFailed`));
        }
      } finally {
        busyRef.current = false;
        setBusySkill(null);
      }
    },
    [onRemoveTaskSkill, onTaskUpdated, t, taskId]
  );

  if (visibleSkills.length === 0) return null;

  const labels = {
    team: t(`${SKILLS}group.team`),
    assistant: t(`${SKILLS}group.assistant`),
  };
  const removeAria = (skill: string) => t(`${SKILLS}removeAria`, { skill });
  const confirmTitle = (skill: string) => t(`${SKILLS}removeConfirmTitle`, { skill });
  const confirmContent = t(`${SKILLS}removeConfirmContent`);
  const confirmOk = t(`${SKILLS}removeConfirmOk`);
  const assistantHint = t(`${SKILLS}chipAssistantHint`);

  return (
    <div
      className={styles.skillsRow}
      role='group'
      aria-label={t(`${SKILLS}taskSkillsAria`)}
      aria-busy={busySkill ? 'true' : undefined}
      data-testid='task-skills-row'
      data-task-skill-owner={taskId}
    >
      {groups.team.length > 0 && (
        <SkillGroup
          label={labels.team}
          kind='team'
          skills={groups.team}
          catalog={catalog}
          testIdPrefix='task-skill'
          canRemove={canManageSkills && Boolean(onRemoveTaskSkill)}
          busySkill={busySkill}
          onRemove={removeSkill}
          removeAria={removeAria}
          confirmTitle={confirmTitle}
          confirmContent={confirmContent}
          confirmOk={confirmOk}
        />
      )}
      {groups.assistant.length > 0 && (
        <SkillGroup
          label={labels.assistant}
          kind='assistant'
          skills={groups.assistant}
          catalog={catalog}
          testIdPrefix='task-skill'
          assistantHint={assistantHint}
          removeAria={removeAria}
          confirmTitle={confirmTitle}
          confirmContent={confirmContent}
          confirmOk={confirmOk}
        />
      )}
      {error && (
        <div
          ref={errorRef}
          tabIndex={-1}
          role='alert'
          aria-live='assertive'
          className={styles.rowError}
          data-testid='task-skill-error'
        >
          <Caution theme='outline' size='12' aria-hidden='true' />
          <span>{error.kind === 'forbidden' ? t(`${SKILLS}removeNoPermission`) : t(`${SKILLS}removeFailed`)}</span>
          {error.kind === 'retryable' && (
            <button
              type='button'
              className={styles.retryLink}
              data-testid='task-skill-retry'
              onClick={() => void removeSkill(error.skill)}
            >
              {t('common.retry', { defaultValue: 'Retry' })}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/** Member skill chip wrapper used by the member popover (same visual family). */
export type MemberSkillChipProps = {
  skill: TeamMemberSkill;
  sourceLabel: string;
  description?: string;
  testId?: string;
  remove?: SkillChipRemoveProps;
};

export const MemberSkillChip: React.FC<MemberSkillChipProps> = ({
  skill,
  sourceLabel,
  description,
  testId,
  remove,
}) => (
  <SkillChip
    name={skill.name}
    kind={skill.source === 'team' ? 'team' : 'assistant'}
    sourceLabel={sourceLabel}
    description={description}
    testId={testId}
    remove={remove}
  />
);
