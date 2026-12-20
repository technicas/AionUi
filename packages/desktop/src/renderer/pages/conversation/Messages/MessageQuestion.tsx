/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { conversation } from '@/common/adapter/ipcBridge';
import type { IAskQuestion, IMessageAsk } from '@/common/chat/chatLib';
import { Button, Card, Checkbox, Input, Radio } from '@arco-design/web-react';
import { Caution, CheckOne } from '@icon-park/react';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
// The permission panel's stylesheet supplies the shared card chrome; own.* adds
// the question-specific pieces (option rows with secondary description lines),
// built on the same tokens so the two cards read as siblings (user feedback,
// 2026-08-04: same style family, and long text must wrap instead of clipping).
import styles from './components/MessagePermission/PermissionRequestPanel.module.css';
import own from './MessageQuestion.module.css';

const OTHER_VALUE = '__aionui_other__';

type MessageQuestionProps = {
  message: IMessageAsk;
};

type Draft = {
  /** selected option labels (multiSelect keeps several; single keeps one) */
  labels: string[];
  /** free text when the Other row is selected (or the free-text fallback) */
  other: string;
  otherSelected: boolean;
};

type PendingAction = 'submit' | 'decline';

const emptyDraft = (): Draft => ({ labels: [], other: '', otherSelected: false });

const optionsOfQuestion = (question: IAskQuestion): IAskQuestion['options'] =>
  Array.isArray(question.options) ? question.options : [];

/**
 * Structured question card (`ask` frame — claude AskUserQuestion and, from
 * REQ-045 stage B, aionrs AskUserQuestion).
 *
 * One submit answers EVERY question at once: claude silently DROPS unanswered
 * questions on an allow (it does not re-ask — live 2.1.178), so per-question
 * submission would be silent data loss. Submit stays disabled until every
 * question has an answer; dismiss sends an explicit decline (a deny on the
 * wire), never an empty allow.
 */
const MessageQuestion: React.FC<MessageQuestionProps> = React.memo(({ message }) => {
  const { t } = useTranslation();
  const idPrefix = useId();
  const content = message.content || ({} as IMessageAsk['content']);
  const questions = useMemo<IAskQuestion[]>(
    () => (Array.isArray(content.questions) ? content.questions : []),
    [content.questions]
  );
  const questionOptions = useMemo(() => questions.map(optionsOfQuestion), [questions]);
  // Empty options is the schema's free-text fallback (REQ-045): one plain input,
  // single- and multi-select alike, and only a non-empty answer counts.
  const freeText = useMemo(() => questionOptions.map((options) => options.length === 0), [questionOptions]);
  const [drafts, setDrafts] = useState<Draft[]>(() => questions.map(emptyDraft));
  const [submitted, setSubmitted] = useState<'answered' | 'declined' | null>(null);
  const [submitting, setSubmitting] = useState<PendingAction | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedAction, setFailedAction] = useState<PendingAction | null>(null);
  const inFlightRef = useRef(false);
  const statusRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  const updateDraft = useCallback((index: number, patch: Partial<Draft>) => {
    setDrafts((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  }, []);

  const answered = (index: number, draft: Draft) => {
    if (freeText[index]) return draft.other.trim().length > 0;
    return draft.labels.length > 0 || (draft.otherSelected && draft.other.trim().length > 0);
  };
  const allAnswered =
    questions.length > 0 && questions.every((_, index) => answered(index, drafts[index] ?? emptyDraft()));

  const requestId = content.request_id || message.id;

  const runAction = useCallback(
    async (action: PendingAction) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setSubmitting(action);
      setErrorMessage(null);
      try {
        if (action === 'submit') {
          // claude keys its answers map by the question TEXT; a multi-select answer
          // is an array of labels (claude joins with ", "). Other-text rides as a
          // plain label — claude accepts arbitrary answer strings. Sent over the
          // DEDICATED ask channel, not the permission confirm endpoint.
          const answers = questions.map((q, i) => {
            const d = drafts[i] ?? emptyDraft();
            const labels = freeText[i] ? [] : [...d.labels];
            if (freeText[i] || (d.otherSelected && d.other.trim())) {
              const text = d.other.trim();
              if (text) labels.push(text);
            }
            return { question: q.question, labels };
          });
          await conversation.answerAsk.invoke({
            conversation_id: message.conversation_id,
            request_id: requestId,
            answers,
          });
          setFailedAction(null);
          setSubmitted('answered');
        } else {
          await conversation.answerAsk.invoke({
            conversation_id: message.conversation_id,
            request_id: requestId,
            decline: true,
          });
          setFailedAction(null);
          setSubmitted('declined');
        }
      } catch {
        setFailedAction(action);
        setErrorMessage(t('messages.askSubmitError'));
      } finally {
        inFlightRef.current = false;
        setSubmitting(null);
      }
    },
    [drafts, freeText, message.conversation_id, questions, requestId, t]
  );

  useEffect(() => {
    if (submitted !== null) statusRef.current?.focus();
  }, [submitted]);

  useEffect(() => {
    if (errorMessage) errorRef.current?.focus();
  }, [errorMessage]);

  if (!questions.length) return null;

  const locked = submitted !== null || submitting !== null;

  return (
    <Card className={styles.card} bordered={false} data-testid='message-question'>
      <div className={styles.panel} aria-busy={submitting !== null}>
        {questions.map((q, qi) => {
          const d = drafts[qi] ?? emptyDraft();
          const options = questionOptions[qi] ?? [];
          // Wire spelling is multi_select (the ws relay snake_cases all keys).
          const multi = q.multiSelect === true || q.multi_select === true;
          const questionLabelId = `${idPrefix}-question-${qi}`;
          const otherInputTestId = `message-question-other-input-${qi}`;
          const renderOtherInput = (ariaLabel: string, freeTextInput: boolean) => (
            <Input
              className={`${own.otherInput}${freeTextInput ? ` ${own.freeTextInput}` : ''}`}
              placeholder={t('messages.askOtherPlaceholder')}
              aria-label={ariaLabel}
              value={d.other}
              onChange={(v) => updateDraft(qi, { other: v })}
              disabled={locked}
              data-testid={otherInputTestId}
            />
          );
          return (
            <div
              key={qi}
              className={own.questionBlock}
              role='group'
              aria-labelledby={questionLabelId}
              data-testid={`message-question-item-${qi}`}
            >
              {q.header ? <div className={own.header}>{q.header}</div> : null}
              <div className={own.question} id={questionLabelId}>
                {q.question}
              </div>
              {freeText[qi] ? (
                renderOtherInput(t('messages.askOtherPlaceholder'), true)
              ) : multi ? (
                <Checkbox.Group
                  className={own.optionList}
                  value={d.otherSelected ? [...d.labels, OTHER_VALUE] : d.labels}
                  onChange={(values) => {
                    const next = (values as string[]).map(String);
                    updateDraft(qi, {
                      labels: next.filter((value) => value !== OTHER_VALUE),
                      otherSelected: next.includes(OTHER_VALUE),
                    });
                  }}
                  disabled={locked}
                >
                  {options.map((opt) => (
                    <Checkbox
                      key={opt.label}
                      className={own.optionRow}
                      value={opt.label}
                      data-testid={`message-question-option-${qi}-${opt.label}`}
                    >
                      <span className={own.optionText}>
                        <span className={own.optionLabel}>{opt.label}</span>
                        {opt.description ? <span className={own.optionDesc}>{opt.description}</span> : null}
                      </span>
                    </Checkbox>
                  ))}
                  <Checkbox
                    className={own.optionRow}
                    value={OTHER_VALUE}
                    data-testid={`message-question-option-${qi}-other`}
                  >
                    <span className={own.optionText}>
                      <span className={own.optionLabel}>{t('messages.askOther')}</span>
                    </span>
                  </Checkbox>
                  {d.otherSelected ? renderOtherInput(t('messages.askOther'), false) : null}
                </Checkbox.Group>
              ) : (
                <Radio.Group
                  className={own.optionList}
                  value={d.otherSelected ? OTHER_VALUE : d.labels[0]}
                  onChange={(value) =>
                    value === OTHER_VALUE
                      ? updateDraft(qi, { labels: [], otherSelected: true })
                      : updateDraft(qi, { labels: [value as string], otherSelected: false })
                  }
                  disabled={locked}
                >
                  {options.map((opt) => (
                    <Radio
                      key={opt.label}
                      className={own.optionRow}
                      value={opt.label}
                      data-testid={`message-question-option-${qi}-${opt.label}`}
                    >
                      <span className={own.optionText}>
                        <span className={own.optionLabel}>{opt.label}</span>
                        {opt.description ? <span className={own.optionDesc}>{opt.description}</span> : null}
                      </span>
                    </Radio>
                  ))}
                  <Radio
                    className={own.optionRow}
                    value={OTHER_VALUE}
                    data-testid={`message-question-option-${qi}-other`}
                  >
                    <span className={own.optionText}>
                      <span className={own.optionLabel}>{t('messages.askOther')}</span>
                    </span>
                  </Radio>
                  {d.otherSelected ? renderOtherInput(t('messages.askOther'), false) : null}
                </Radio.Group>
              )}
            </div>
          );
        })}
        {submitted === null ? (
          <>
            {errorMessage ? (
              <div
                ref={errorRef}
                className={`${styles.feedback} ${styles.error} ${own.errorBox}`}
                role='alert'
                aria-live='assertive'
                tabIndex={-1}
                data-testid='message-question-error'
              >
                <Caution theme='outline' size={16} aria-hidden='true' />
                <span className={own.errorText}>{errorMessage}</span>
                {failedAction ? (
                  <Button
                    size='mini'
                    type='text'
                    disabled={locked}
                    onClick={() => void runAction(failedAction)}
                    data-testid='message-question-retry'
                  >
                    {t('messages.askRetry')}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {/* Plain Arco buttons on purpose: styles.optionButton resets the button
                chrome to a transparent full-width list row (for permission option
                lists), which turned the primary submit into white-on-white. */}
            <div className={own.actions}>
              <Button
                type='primary'
                size='small'
                disabled={!allAnswered || locked}
                onClick={() => void runAction('submit')}
                data-testid='message-question-submit'
              >
                {submitting === 'submit' ? t('messages.askSubmitting') : t('messages.askSubmit')}
              </Button>
              <Button
                size='small'
                disabled={locked}
                onClick={() => void runAction('decline')}
                data-testid='message-question-decline'
              >
                {submitting === 'decline' ? t('messages.askSubmitting') : t('messages.askDecline')}
              </Button>
            </div>
          </>
        ) : (
          <div
            ref={statusRef}
            className={`${styles.feedback} ${styles.success}`}
            role='status'
            aria-live='polite'
            tabIndex={-1}
            data-testid='message-question-status'
          >
            <CheckOne theme='outline' size={16} aria-hidden='true' />
            <span>{submitted === 'answered' ? t('messages.askAnswered') : t('messages.askDeclined')}</span>
          </div>
        )}
      </div>
    </Card>
  );
});

export default MessageQuestion;
