/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Assign team skills to one member (REQ-036 Phase 2, P5-1761).
 *
 * A multi-select modal opened from the member skills chip popover. Offers the
 * catalog minus the skills the member already owns (any source) and minus
 * auto-injected entries; a single confirm sends `add` only through the parent's
 * `onAssigned` (which calls `setAgentSkills` and writes the response back).
 * The backend stays the authority: its error codes map to inline states, a stale
 * member closes the modal with a refresh, and a changed catalog re-fetches.
 */

import { Button, Checkbox, Input, Message, Modal } from '@arco-design/web-react';
import { Caution } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { TeamMemberSkill } from '@/common/types/team/teamTypes';
import {
  availableSkillsForMember,
  classifySkillAssignError,
  MAX_SKILLS_PER_ASSIGN,
  type SkillAssignErrorInfo,
} from './skillModel';
import { useTeamSkillCatalogState } from './useTeamSkills';
import styles from './skills.module.css';

const SKILLS = 'team.skills.';

export type MemberSkillAssignModalProps = {
  teamId: string;
  member: { slot_id: string; assistant_name: string };
  /** The member's current skills (all sources); undefined = unknown (nothing filtered out). */
  memberSkills: TeamMemberSkill[] | undefined;
  /** Calls `setAgentSkills` with `add` only; rejects with the backend error on failure. */
  onAssigned: (names: string[]) => Promise<void>;
  onClose: () => void;
  /** Refresh the team/member list after a stale (404/409) response. */
  onListUpdated?: () => void;
};

type SubmitError = { kind: SkillAssignErrorInfo['kind'] };

export const MemberSkillAssignModal: React.FC<MemberSkillAssignModalProps> = ({
  teamId,
  member,
  memberSkills,
  onAssigned,
  onClose,
  onListUpdated,
}) => {
  const { t } = useTranslation();
  const catalog = useTeamSkillCatalogState(teamId);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<SubmitError | null>(null);
  const inFlightRef = useRef(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;

  const available = useMemo(
    () => availableSkillsForMember(catalog.skills, memberSkills),
    [catalog.skills, memberSkills]
  );
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return available;
    return available.filter(
      (entry) => entry.name.toLowerCase().includes(needle) || (entry.description ?? '').toLowerCase().includes(needle)
    );
  }, [available, query]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const atLimit = selected.length >= MAX_SKILLS_PER_ASSIGN;

  useEffect(() => {
    if (submitError) errorRef.current?.focus?.();
  }, [submitError]);

  const toggle = useCallback((name: string, checked: boolean) => {
    setSelected((previous) => {
      if (checked) {
        if (previous.includes(name) || previous.length >= MAX_SKILLS_PER_ASSIGN) return previous;
        return [...previous, name];
      }
      return previous.filter((item) => item !== name);
    });
  }, []);

  const handleCancel = useCallback(() => {
    if (inFlightRef.current || submitting) return;
    onClose();
  }, [onClose, submitting]);

  const submitSelected = useCallback(async () => {
    if (inFlightRef.current || submitting || selected.length === 0) return;
    inFlightRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onAssigned(selected);
      inFlightRef.current = false;
      setSubmitting(false);
      Message.success(t(`${SKILLS}memberAssignSuccess`, { count: selected.length }));
      onClose();
    } catch (error) {
      inFlightRef.current = false;
      setSubmitting(false);
      const info = classifySkillAssignError(error);
      if (info.kind === 'stale') {
        // The member or team changed underneath: close and let the list refresh.
        Message.info(t(`${SKILLS}memberUpdated`));
        onListUpdated?.();
        onClose();
        return;
      }
      setSubmitError({ kind: info.kind });
      if (info.kind === 'unknown-skill') void catalogRef.current.retry();
    }
  }, [onAssigned, onClose, onListUpdated, selected, submitting, t]);

  const errorText = (kind: SkillAssignErrorInfo['kind']): string => {
    switch (kind) {
      case 'forbidden':
        return t(`${SKILLS}memberAssignNoPermission`);
      case 'limit':
        return t(`${SKILLS}memberAssignLimit`, { max: MAX_SKILLS_PER_ASSIGN });
      case 'unknown-skill':
        return t(`${SKILLS}memberAssignUnknownSkill`);
      default:
        return t(`${SKILLS}memberAssignFailed`);
    }
  };
  const canRetry = submitError?.kind === 'failed' || submitError?.kind === 'retryable';

  let listBody: React.ReactNode;
  if (catalog.loading) {
    listBody = (
      <div className={styles.loadingState} role='status' data-testid='member-skill-assign-loading'>
        <span className={styles.spinDot} aria-hidden='true' />
        <span>{t(`${SKILLS}memberSkillsLoading`)}</span>
      </div>
    );
  } else if (catalog.failed) {
    listBody = (
      <div className={styles.rowError} role='alert' data-testid='member-skill-assign-load-error'>
        <Caution theme='outline' size='12' aria-hidden='true' />
        <span>{t(`${SKILLS}memberSkillsLoadFailed`)}</span>
        <button
          type='button'
          className={styles.retryLink}
          data-testid='member-skill-assign-load-retry'
          onClick={() => void catalog.retry()}
        >
          {t('common.retry', { defaultValue: 'Retry' })}
        </button>
      </div>
    );
  } else if (available.length === 0) {
    listBody = (
      <div className={styles.popEmpty} data-testid='member-skill-assign-empty'>
        {catalog.skills.length === 0
          ? t(`${SKILLS}memberAssignEmptyCatalog`)
          : t(`${SKILLS}memberAssignEmptyAvailable`)}
      </div>
    );
  } else if (filtered.length === 0) {
    listBody = (
      <div className={styles.popEmpty} data-testid='member-skill-assign-search-empty'>
        {t(`${SKILLS}memberAssignSearchEmpty`)}
      </div>
    );
  } else {
    listBody = (
      <div
        className={styles.assignList}
        role='group'
        aria-label={t(`${SKILLS}memberAssignTitle`, { name: member.assistant_name })}
        data-testid='member-skill-assign-list'
      >
        {filtered.map((entry) => {
          const checked = selectedSet.has(entry.name);
          return (
            <div
              key={entry.name}
              className={styles.assignOption}
              data-testid={`member-skill-assign-option-${entry.name}`}
            >
              <Checkbox
                checked={checked}
                disabled={submitting || (atLimit && !checked)}
                onChange={(isChecked: boolean) => toggle(entry.name, isChecked)}
              >
                <span className={styles.assignOptionText}>
                  <span className={styles.assignOptionName}>{entry.name}</span>
                  {entry.description ? <span className={styles.assignOptionDesc}>{entry.description}</span> : null}
                </span>
              </Checkbox>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <Modal
      visible
      title={
        <span id='member-skill-assign-title'>{t(`${SKILLS}memberAssignTitle`, { name: member.assistant_name })}</span>
      }
      footer={null}
      closable={!submitting}
      maskClosable={false}
      escToExit={!submitting}
      onCancel={handleCancel}
      unmountOnExit
      style={{ width: 'min(460px, calc(100vw - 24px))' }}
      data-testid='member-skill-assign-modal-root'
    >
      <div
        className={styles.assignBody}
        data-testid='member-skill-assign-modal'
        role='document'
        aria-labelledby='member-skill-assign-title'
        aria-busy={submitting}
      >
        <Input
          allowClear
          value={query}
          onChange={(value) => setQuery(value)}
          placeholder={t(`${SKILLS}memberAssignSearchPlaceholder`)}
          aria-label={t(`${SKILLS}memberAssignSearchPlaceholder`)}
          disabled={submitting}
        />
        <div className={styles.assignSummary}>
          <span aria-live='polite' data-testid='member-skill-assign-selected'>
            {t(`${SKILLS}memberAssignSelected`, { count: selected.length })}
          </span>
          {atLimit ? (
            <span className={styles.assignLimit} role='status' data-testid='member-skill-assign-limit'>
              {t(`${SKILLS}memberAssignLimit`, { max: MAX_SKILLS_PER_ASSIGN })}
            </span>
          ) : null}
        </div>
        {listBody}
        {submitError ? (
          <div
            ref={errorRef}
            tabIndex={-1}
            role='alert'
            aria-live='assertive'
            className={styles.rowError}
            data-testid='member-skill-assign-error'
          >
            <Caution theme='outline' size='12' aria-hidden='true' />
            <span>{errorText(submitError.kind)}</span>
            {canRetry ? (
              <button
                type='button'
                className={styles.retryLink}
                data-testid='member-skill-assign-retry'
                disabled={submitting}
                onClick={() => void submitSelected()}
              >
                {t('common.retry', { defaultValue: 'Retry' })}
              </button>
            ) : null}
          </div>
        ) : null}
        <div className={styles.assignFooter}>
          <Button data-testid='member-skill-assign-cancel' disabled={submitting} onClick={handleCancel}>
            {t('common.cancel', { defaultValue: 'Cancel' })}
          </Button>
          <Button
            type='primary'
            data-testid='member-skill-assign-confirm'
            loading={submitting}
            disabled={selected.length === 0 || submitting}
            onClick={() => void submitSelected()}
          >
            {t(`${SKILLS}memberAssignConfirm`)}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default MemberSkillAssignModal;
