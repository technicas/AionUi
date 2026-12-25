/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { isBackendHttpError } from '@/common/adapter/httpBridge';
import type { TeamAssistant } from '@/common/types/team/teamTypes';
import { Message } from '@arco-design/web-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * P5-1586: member rules limits shared by the modal and its host hook.
 *
 * The backend trims the rules and rejects anything over 32,000 Unicode scalar
 * values. The frontend trims the same way but counts UTF-16 code units via
 * `String#length`; that count is never smaller than the scalar count, so the
 * local gate is conservative: it may reject a borderline astral-plane draft the
 * backend would accept, but never lets an over-limit draft reach the backend.
 */
export const MEMBER_RULES_MAX_LENGTH = 32000;

/** Trimmed character count (UTF-16 code units; conservative vs. the backend's scalar count). */
export function countMemberRulesChars(rules: string): number {
  return rules.trim().length;
}

export function isMemberRulesOverLimit(rules: string): boolean {
  return countMemberRulesChars(rules) > MEMBER_RULES_MAX_LENGTH;
}

/** P5-1609: a member counts as having saved rules only when the stored text is non-blank. */
export function hasMemberRules(rules: string | null | undefined): boolean {
  return typeof rules === 'string' && rules.trim().length > 0;
}

/**
 * Best-effort human-readable detail for a failed save. Prefers the backend's
 * structured `error` message (e.g. the 32,000-character rejection) so the toast
 * explains why the save failed instead of only showing the generic fallback.
 */
export function getMemberRulesSaveErrorDetail(error: unknown): string | undefined {
  if (isBackendHttpError(error) && error.backendMessage.trim()) return error.backendMessage.trim();
  if (error instanceof Error && error.message.trim()) return error.message.trim();
  if (typeof error === 'string' && error.trim()) return error.trim();
  return undefined;
}

type UseMemberRulesModalParams = {
  assistants: TeamAssistant[];
  updateAssistantRules: (slot_id: string, rules: string) => Promise<void>;
};

export type MemberRulesModalState = {
  /** Open only while the requested slot still exists in the roster. */
  open: boolean;
  initialRules: string;
  /** P5-1609: display name of the open member (undefined when blank/closed). */
  memberName?: string;
  disabledReason?: string;
  /** A save PATCH is in flight; the modal locks every dismiss/input path. */
  saving: boolean;
  openForSlot: (slot_id: string) => void;
  cancel: () => void;
  save: (rules: string) => Promise<void>;
};

/**
 * P5-1586: host state for the member-rules modal.
 *
 * - A slot missing from the roster never opens (and closes itself if the roster
 *   drops it while open), instead of showing the misleading "no assistant" note.
 * - Saves are single-flight: a second trigger while the first PATCH is pending is
 *   ignored, so a double click cannot send two PATCH requests.
 * - A failed save surfaces the backend message next to the localized fallback.
 */
export function useMemberRulesModal({
  assistants,
  updateAssistantRules,
}: UseMemberRulesModalParams): MemberRulesModalState {
  const { t } = useTranslation();
  const [slot_id, setSlotId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const assistant = slot_id ? assistants.find((item) => item.slot_id === slot_id) : undefined;
  const open = slot_id !== null && assistant !== undefined;

  // Drop a slot that vanished from the roster (member removed while open or team switched).
  useEffect(() => {
    if (slot_id !== null && !assistant) setSlotId(null);
  }, [slot_id, assistant]);

  const openForSlot = useCallback(
    (nextSlotId: string) => {
      if (!assistants.some((item) => item.slot_id === nextSlotId)) return;
      setSlotId(nextSlotId);
    },
    [assistants]
  );

  const cancel = useCallback(() => {
    if (savingRef.current) return;
    setSlotId(null);
  }, []);

  const noAssistantReason = t('team.memberRules.noAssistant', {
    defaultValue: 'This member has no assistant bound, so its rules cannot be edited.',
  });
  const disabledReason = assistant && !assistant.assistant_id ? noAssistantReason : undefined;

  const save = useCallback(
    async (rules: string) => {
      if (savingRef.current) return;
      if (!slot_id || !assistant) return;
      // P5-1609: unchanged after trimming → close without a PATCH (clearing still saves).
      if (rules.trim() === (assistant.member_rules ?? '').trim()) {
        setSlotId(null);
        return;
      }
      if (isMemberRulesOverLimit(rules)) return;
      savingRef.current = true;
      setSaving(true);
      try {
        await updateAssistantRules(slot_id, rules);
        Message.success(t('team.memberRules.saved', { defaultValue: 'Member rules saved' }));
        setSlotId(null);
      } catch (error) {
        const fallback = t('team.memberRules.saveFailed', { defaultValue: 'Failed to save member rules' });
        const detail = getMemberRulesSaveErrorDetail(error);
        Message.error(detail ? `${fallback}: ${detail}` : fallback);
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [slot_id, assistant, updateAssistantRules, t]
  );

  return {
    open,
    initialRules: assistant?.member_rules ?? '',
    memberName: assistant?.assistant_name?.trim() || undefined,
    disabledReason,
    saving,
    openForSlot,
    cancel,
    save,
  };
}
