/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Button, Input, Modal } from '@arco-design/web-react';
import type { RefTextAreaType } from '@arco-design/web-react/es/Input/textarea';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MEMBER_RULES_MAX_LENGTH, countMemberRulesChars, isMemberRulesOverLimit } from '../utils/memberRules';
import styles from './MemberRulesModal.module.css';

type MemberRulesModalProps = {
  open: boolean;
  /** Latest saved member rules for the selected member (used as prefill when opening). */
  initialRules?: string;
  /** P5-1609: member display name shown in the title and the textarea label (omitted when blank). */
  memberName?: string;
  onCancel: () => void;
  /** Receives the raw textarea value; an empty string clears the member rules. */
  onSave: (rules: string) => void;
  disabledReason?: string;
  /** P5-1586: a save is in flight; every dismiss/input path is locked until it settles. */
  submitting?: boolean;
};

/**
 * P5-1572: edit a team member's own rules. Appended after the assistant rules
 * on the shared injection channel; effective from the member's next turn.
 */
const MemberRulesModal: React.FC<MemberRulesModalProps> = ({
  open,
  initialRules,
  memberName,
  onCancel,
  onSave,
  disabledReason,
  submitting = false,
}) => {
  const { t } = useTranslation();
  const [value, setValue] = useState(initialRules ?? '');
  const wasOpenRef = useRef(false);
  const textareaRef = useRef<RefTextAreaType | null>(null);
  const trimmedName = memberName?.trim();
  const modalTitle = trimmedName
    ? t('team.memberRules.titleWithName', { name: trimmedName, defaultValue: `Member rules · ${trimmedName}` })
    : t('team.memberRules.title', { defaultValue: 'Member rules' });
  const disabled = Boolean(disabledReason);
  const charCount = countMemberRulesChars(value);
  const overLimit = isMemberRulesOverLimit(value);
  const inputsDisabled = disabled || submitting;
  const saveDisabled = inputsDisabled || overLimit;

  // Prefill with the latest roster text on every open, without overwriting
  // what the user is typing when the roster refreshes while the modal is open.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setValue(initialRules ?? '');
    }
    wasOpenRef.current = open;
  }, [open, initialRules]);

  // P5-1609: move focus into the textarea on every open (after the modal's own focus pass).
  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => textareaRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [open]);

  const handleCancel = () => {
    if (submitting) return;
    onCancel();
  };

  const handleSave = () => {
    if (saveDisabled) return;
    // P5-1609: nothing changed after trimming (the same normalization the backend uses)
    // → close without sending a PATCH. Clearing a non-empty draft still counts as a change.
    if (value.trim() === (initialRules ?? '').trim()) {
      onCancel();
      return;
    }
    onSave(value);
  };

  return (
    <Modal
      visible={open}
      onCancel={handleCancel}
      closable={!submitting}
      maskClosable={!submitting}
      escToExit={!submitting}
      className={styles.modal}
      style={{ maxWidth: 'calc(100vw - 32px)' }}
      title={
        // P5-1613: a long member name ellipsizes on one line; the full title stays in the tooltip.
        <span data-testid='member-rules-title' className={styles.title} title={modalTitle}>
          {modalTitle}
        </span>
      }
      footer={
        <div className='flex justify-end gap-8px'>
          <Button data-testid='member-rules-cancel' disabled={submitting} onClick={handleCancel}>
            {t('team.memberRules.cancel', { defaultValue: 'Cancel' })}
          </Button>
          <Button
            type='primary'
            data-testid='member-rules-save'
            loading={submitting}
            disabled={saveDisabled}
            onClick={handleSave}
          >
            {t('team.memberRules.save', { defaultValue: 'Save' })}
          </Button>
        </div>
      }
    >
      <div data-testid='member-rules-modal' className='flex flex-col gap-8px'>
        <div className='text-13px leading-20px text-t-secondary'>
          {t('team.memberRules.description', {
            defaultValue:
              "Appended after this member's assistant rules and applied from its next turn. Member rules use the same injection channel as assistant rules.",
          })}
        </div>
        {disabledReason && (
          <div data-testid='member-rules-disabled-reason' className='text-12px leading-18px text-[color:var(--danger)]'>
            {disabledReason}
          </div>
        )}
        <Input.TextArea
          ref={textareaRef}
          value={value}
          onChange={setValue}
          disabled={inputsDisabled}
          autoSize={{ minRows: 6, maxRows: 14 }}
          placeholder={t('team.memberRules.placeholder', {
            defaultValue: 'Rules specific to this member',
          })}
          aria-label={modalTitle}
          aria-invalid={overLimit ? true : undefined}
          data-testid='member-rules-input'
        />
        <div className='flex items-center justify-between gap-8px'>
          <div className='text-12px leading-18px text-t-tertiary'>
            {t('team.memberRules.clearHint', { defaultValue: 'Save an empty field to clear the member rules.' })}
          </div>
          <span
            data-testid='member-rules-count'
            aria-live='polite'
            className={`shrink-0 text-12px leading-18px ${
              overLimit ? 'text-[color:var(--danger)]' : 'text-t-tertiary'
            }`}
          >
            {charCount} / {MEMBER_RULES_MAX_LENGTH}
          </span>
        </div>
        {overLimit && (
          <div
            role='alert'
            data-testid='member-rules-too-long'
            className='text-12px leading-18px text-[color:var(--danger)]'
          >
            {t('team.memberRules.tooLong', {
              max: MEMBER_RULES_MAX_LENGTH,
              defaultValue: 'Member rules cannot exceed 32000 characters.',
            })}
          </div>
        )}
      </div>
    </Modal>
  );
};

export default MemberRulesModal;
