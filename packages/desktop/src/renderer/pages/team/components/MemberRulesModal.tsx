/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Button, Input, Modal } from '@arco-design/web-react';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MEMBER_RULES_MAX_LENGTH, countMemberRulesChars, isMemberRulesOverLimit } from '../utils/memberRules';

type MemberRulesModalProps = {
  open: boolean;
  /** Latest saved member rules for the selected member (used as prefill when opening). */
  initialRules?: string;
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
  onCancel,
  onSave,
  disabledReason,
  submitting = false,
}) => {
  const { t } = useTranslation();
  const [value, setValue] = useState(initialRules ?? '');
  const wasOpenRef = useRef(false);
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

  const handleCancel = () => {
    if (submitting) return;
    onCancel();
  };

  return (
    <Modal
      visible={open}
      onCancel={handleCancel}
      closable={!submitting}
      maskClosable={!submitting}
      escToExit={!submitting}
      style={{ maxWidth: 'calc(100vw - 32px)' }}
      title={t('team.memberRules.title', { defaultValue: 'Member rules' })}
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
            onClick={() => {
              if (saveDisabled) return;
              onSave(value);
            }}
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
          value={value}
          onChange={setValue}
          disabled={inputsDisabled}
          autoSize={{ minRows: 6, maxRows: 14 }}
          placeholder={t('team.memberRules.placeholder', {
            defaultValue: 'Rules specific to this member (leave empty to clear)',
          })}
          aria-label={t('team.memberRules.title', { defaultValue: 'Member rules' })}
          aria-invalid={overLimit ? true : undefined}
          data-testid='member-rules-input'
        />
        <div className='flex items-center justify-between gap-8px'>
          <div className='text-12px leading-18px text-t-tertiary'>
            {t('team.memberRules.clearHint', { defaultValue: 'Save an empty text to clear the member rules.' })}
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
