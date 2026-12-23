/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { DEFAULT_GOAL_BUDGET } from '@/common/types/conversation/goalTypes';
import type { TeamAutonomyBudget } from '@/common/types/team/teamTypes';
import { formatAutonomyHours, type TeamAutonomyTimeUnits } from '@/common/utils/autonomyTime';
import { Button, Input, Modal } from '@arco-design/web-react';
import type { RefTextAreaType } from '@arco-design/web-react/es/Input/textarea';
import { Caution } from '@icon-park/react';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { goalErrorKey, type GoalErrorKind } from './conversationGoalView';
import styles from './ConversationGoalModal.module.css';

export type ConversationGoalModalMode = 'create' | 'edit';

export type ConversationGoalModalProps = {
  visible: boolean;
  mode: ConversationGoalModalMode;
  initial?: { text: string; done_criteria?: string };
  budget?: TeamAutonomyBudget;
  submitting: boolean;
  error?: GoalErrorKind | null;
  onSubmit: (payload: { text: string; done_criteria?: string }) => void;
  onRetry: () => void;
  onClose: () => void;
  onAfterClose?: () => void;
};

const MAX_TEXT_LENGTH = 2000;
const MAX_CRITERIA_LENGTH = 1000;

/**
 * REQ-055 Phase 2 solo Goal create/edit dialog (P5-1215 §6). Arco Modal handles
 * the focus trap; validation is local (required / length) and server failures
 * render either as a field error (GOAL_INVALID_INPUT) or an inline alert with a
 * retry action. Closing is locked while a submit is in flight.
 */
const ConversationGoalModal: React.FC<ConversationGoalModalProps> = ({
  visible,
  mode,
  initial,
  budget,
  submitting,
  error,
  onSubmit,
  onRetry,
  onClose,
  onAfterClose,
}) => {
  const { t } = useTranslation();
  const idPrefix = useId();
  const textErrorId = `${idPrefix}-text-error`;
  const criteriaErrorId = `${idPrefix}-criteria-error`;
  const criteriaHelpId = `${idPrefix}-criteria-help`;
  const textRef = useRef<RefTextAreaType | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const [text, setText] = useState('');
  const [doneCriteria, setDoneCriteria] = useState('');
  const [fieldError, setFieldError] = useState<'required' | 'invalid' | null>(null);
  const [criteriaError, setCriteriaError] = useState(false);

  const units: TeamAutonomyTimeUnits = useMemo(
    () => ({ hour: t('conversation.goal.unitHour'), minute: t('conversation.goal.unitMinute') }),
    [t]
  );

  const initialText = initial?.text;
  const initialCriteria = initial?.done_criteria;
  useEffect(() => {
    if (!visible) return;
    setText(initialText ?? '');
    setDoneCriteria(initialCriteria ?? '');
    setFieldError(null);
    setCriteriaError(false);
    const raf = requestAnimationFrame(() => textRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [initialCriteria, initialText, mode, visible]);

  // Focus the server error: the text field for invalid input, the alert otherwise.
  useEffect(() => {
    if (!visible || !error) return;
    if (error === 'invalid-input') {
      textRef.current?.focus();
      return;
    }
    const raf = requestAnimationFrame(() => errorRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [error, visible]);

  const handleCancel = useCallback(() => {
    if (submitting) return;
    onClose();
  }, [onClose, submitting]);

  const handleSubmit = useCallback(() => {
    if (submitting) return;
    const trimmedText = text.trim();
    const trimmedCriteria = doneCriteria.trim();
    if (trimmedText.length === 0) {
      setFieldError('required');
      textRef.current?.focus();
      return;
    }
    if (trimmedText.length > MAX_TEXT_LENGTH) {
      setFieldError('invalid');
      textRef.current?.focus();
      return;
    }
    if (trimmedCriteria.length > MAX_CRITERIA_LENGTH) {
      setCriteriaError(true);
      return;
    }
    setFieldError(null);
    setCriteriaError(false);
    onSubmit({ text: trimmedText, ...(trimmedCriteria ? { done_criteria: trimmedCriteria } : {}) });
  }, [doneCriteria, onSubmit, submitting, text]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit]
  );

  const textError =
    fieldError === 'required'
      ? t('conversation.goal.errorTextRequired')
      : fieldError === 'invalid' || error === 'invalid-input'
        ? t('conversation.goal.errorInvalidInput')
        : null;
  const showErrorBar = Boolean(error && error !== 'invalid-input');
  const budgetValue = budget ?? DEFAULT_GOAL_BUDGET;
  const duration = formatAutonomyHours(budgetValue.max_wall_clock_hours, units) ?? '';
  const title = mode === 'create' ? t('conversation.goal.entry') : t('conversation.goal.modalEditTitle');
  const note =
    mode === 'create'
      ? t('conversation.goal.createNote', {
          maxTurns: budgetValue.max_turns,
          duration,
          maxNoProgress: budgetValue.max_no_progress,
        })
      : t('conversation.goal.editNote');

  const footer = (
    <div className={styles.footer}>
      <Button disabled={submitting} onClick={handleCancel} data-testid='goal-cancel'>
        {t('common.cancel')}
      </Button>
      <Button
        type='primary'
        loading={submitting}
        disabled={submitting}
        onClick={handleSubmit}
        data-testid='goal-submit'
      >
        {submitting
          ? t('messages.askSubmitting')
          : mode === 'create'
            ? t('conversation.goal.submitCreate')
            : t('conversation.goal.submitEdit')}
      </Button>
    </div>
  );

  return (
    <Modal
      visible={visible}
      alignCenter
      title={title}
      style={{ width: 'min(520px, calc(100vw - 24px))' }}
      closable={!submitting}
      maskClosable={!submitting}
      escToExit={!submitting}
      onCancel={handleCancel}
      afterClose={onAfterClose}
      footer={footer}
      unmountOnExit
    >
      <div className={styles.body} data-testid='goal-modal' onKeyDown={handleKeyDown}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${idPrefix}-text`}>
            {t('conversation.goal.textLabel')}
            <span className={styles.required} aria-hidden='true'>
              *
            </span>
          </label>
          <Input.TextArea
            ref={textRef}
            id={`${idPrefix}-text`}
            value={text}
            onChange={(value) => {
              setText(value);
              if (fieldError) setFieldError(null);
            }}
            autoSize={{ minRows: 3, maxRows: 8 }}
            maxLength={MAX_TEXT_LENGTH}
            showWordLimit
            placeholder={t('conversation.goal.textPlaceholder')}
            disabled={submitting}
            aria-invalid={textError ? true : undefined}
            aria-describedby={textError ? textErrorId : undefined}
            data-testid='goal-text-input'
          />
          {textError ? (
            <span className={styles.fieldError} id={textErrorId} role='alert' data-testid='goal-text-error'>
              {textError}
            </span>
          ) : null}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${idPrefix}-criteria`}>
            {t('conversation.goal.criteriaLabel')}
          </label>
          <Input.TextArea
            id={`${idPrefix}-criteria`}
            value={doneCriteria}
            onChange={(value) => {
              setDoneCriteria(value);
              if (criteriaError) setCriteriaError(false);
            }}
            autoSize={{ minRows: 2, maxRows: 6 }}
            maxLength={MAX_CRITERIA_LENGTH}
            showWordLimit
            placeholder={t('conversation.goal.criteriaPlaceholder')}
            disabled={submitting}
            aria-invalid={criteriaError ? true : undefined}
            aria-describedby={criteriaError ? criteriaErrorId : criteriaHelpId}
            data-testid='goal-criteria-input'
          />
          {criteriaError ? (
            <span className={styles.fieldError} id={criteriaErrorId}>
              {t('conversation.goal.errorInvalidInput')}
            </span>
          ) : (
            <span className={styles.helper} id={criteriaHelpId}>
              {t('conversation.goal.criteriaHelp')}
            </span>
          )}
        </div>

        <div className={styles.note}>{note}</div>

        {showErrorBar && error ? (
          <div
            ref={errorRef}
            className={styles.errorBar}
            role='alert'
            aria-live='assertive'
            tabIndex={-1}
            data-testid='goal-modal-error'
          >
            <Caution theme='outline' size={14} fill='currentColor' aria-hidden='true' />
            <span className={styles.errorText}>{t(goalErrorKey(error))}</span>
            <Button size='mini' type='text' disabled={submitting} onClick={onRetry} data-testid='goal-modal-retry'>
              {t('messages.askRetry')}
            </Button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
};

export default ConversationGoalModal;
