/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { conversation } from '@/common/adapter/ipcBridge';
import type { IMessagePlanApproval } from '@/common/chat/chatLib';
import MarkdownView from '@renderer/components/Markdown';
import { useConversationContextSafe } from '@/renderer/hooks/context/ConversationContext';
import { useOptionalLocalFilePreview } from '@/renderer/pages/conversation/Preview/hooks/useLocalFilePreview';
import { Button, Card, Input } from '@arco-design/web-react';
import { Caution, CheckOne } from '@icon-park/react';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './components/MessagePermission/PermissionRequestPanel.module.css';
import own from './MessagePlanApproval.module.css';

type PendingDecision = 'approve' | 'reject';
type SubmittedDecision = 'approved' | 'rejected';

type FailedDecision = {
  approved: boolean;
  feedback?: string;
};

type MessagePlanApprovalProps = {
  message: IMessagePlanApproval;
};

/** Long plans start collapsed (max height + fade) with an explicit expand toggle. */
const PLAN_COLLAPSE_LINE_THRESHOLD = 16;
const PLAN_COLLAPSE_CHAR_THRESHOLD = 1200;
const FEEDBACK_MAX_LENGTH = 2000;

const isLongPlan = (plan: string): boolean =>
  plan.split('\n').length > PLAN_COLLAPSE_LINE_THRESHOLD || plan.length > PLAN_COLLAPSE_CHAR_THRESHOLD;

/**
 * Plan approval card (REQ-048: aionrs ExitPlanMode, wire tag `plan_approval`).
 *
 * Renders the submitted Markdown plan plus approve / reject (optional feedback).
 * Approve exits Plan Mode; reject keeps the model in Plan Mode so it can revise
 * and submit a new ExitPlanMode card. Answered through the dedicated
 * plan-approvals decision route, never the permission confirm endpoint.
 */
const MessagePlanApproval: React.FC<MessagePlanApprovalProps> = React.memo(({ message }) => {
  const { t } = useTranslation();
  const idPrefix = useId();
  const conversationContext = useConversationContextSafe();
  const handleLocalFileLink = useOptionalLocalFilePreview(conversationContext?.workspace);
  const content = message.content || ({} as IMessagePlanApproval['content']);
  const plan = typeof content.plan === 'string' ? content.plan : '';
  const planPath = typeof content.plan_path === 'string' && content.plan_path.trim() ? content.plan_path : undefined;
  const requestId = content.request_id || message.id;
  const collapsible = useMemo(() => isLongPlan(plan), [plan]);
  const titleId = `${idPrefix}-title`;
  const feedbackId = `${idPrefix}-feedback`;

  const [submitting, setSubmitting] = useState<PendingDecision | null>(null);
  const [submitted, setSubmitted] = useState<SubmittedDecision | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedDecision, setFailedDecision] = useState<FailedDecision | null>(null);
  const [planExpanded, setPlanExpanded] = useState(false);
  const inFlightRef = useRef(false);
  const statusRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  const runDecision = useCallback(
    async (approved: boolean, rawFeedback?: string) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setSubmitting(approved ? 'approve' : 'reject');
      setErrorMessage(null);
      const feedbackText = typeof rawFeedback === 'string' ? rawFeedback.trim() : '';
      const decisionFeedback = !approved && feedbackText ? feedbackText : undefined;
      try {
        await conversation.answerPlanApproval.invoke({
          conversation_id: message.conversation_id,
          request_id: requestId,
          approved,
          ...(decisionFeedback ? { feedback: decisionFeedback } : {}),
        });
        setFailedDecision(null);
        setSubmitted(approved ? 'approved' : 'rejected');
      } catch {
        setFailedDecision({ approved, ...(decisionFeedback ? { feedback: decisionFeedback } : {}) });
        setErrorMessage(t('messages.askSubmitError'));
      } finally {
        inFlightRef.current = false;
        setSubmitting(null);
      }
    },
    [message.conversation_id, requestId, t]
  );

  useEffect(() => {
    if (submitted !== null) statusRef.current?.focus();
  }, [submitted]);

  useEffect(() => {
    if (errorMessage) errorRef.current?.focus();
  }, [errorMessage]);

  useEffect(() => {
    if (rejecting) document.getElementById(feedbackId)?.focus();
  }, [feedbackId, rejecting]);

  if (!plan.trim()) return null;

  const locked = submitting !== null;
  const collapsed = collapsible && !planExpanded;

  return (
    <Card className={styles.card} bordered={false} data-testid='plan-approval'>
      <div
        className={`${styles.panel} ${own.panel}`}
        role='region'
        aria-labelledby={titleId}
        aria-busy={locked}
        data-testid='plan-approval-region'
      >
        <div className={own.titleRow}>
          <span className={own.title} id={titleId} data-testid='plan-approval-title'>
            {t('messages.planApprovalTitle')}
          </span>
          {planPath ? (
            <span className={own.planPath} title={planPath} data-testid='plan-approval-path'>
              {planPath}
            </span>
          ) : null}
        </div>

        <div
          className={`${own.planBody}${collapsed ? ` ${own.planCollapsed}` : ''}`}
          data-testid='plan-approval-body'
          data-collapsed={collapsed ? 'true' : 'false'}
        >
          <MarkdownView workspace={conversationContext?.workspace} onLocalFileLink={handleLocalFileLink}>
            {plan}
          </MarkdownView>
        </div>
        {collapsible ? (
          <Button
            size='small'
            type='text'
            className={own.toggle}
            aria-expanded={planExpanded}
            onClick={() => setPlanExpanded((value) => !value)}
            data-testid='plan-approval-toggle'
          >
            {planExpanded ? t('messages.planCollapse') : t('messages.planExpand')}
          </Button>
        ) : null}

        {submitted === null ? (
          <>
            {errorMessage ? (
              <div
                ref={errorRef}
                className={`${styles.feedback} ${styles.error} ${own.errorBox}`}
                role='alert'
                aria-live='assertive'
                tabIndex={-1}
                data-testid='plan-approval-error'
              >
                <Caution theme='outline' size={16} aria-hidden='true' />
                <span className={own.errorText}>{errorMessage}</span>
                {failedDecision ? (
                  <Button
                    size='mini'
                    type='text'
                    disabled={locked}
                    onClick={() => void runDecision(failedDecision.approved, failedDecision.feedback)}
                    data-testid='plan-approval-retry'
                  >
                    {t('messages.askRetry')}
                  </Button>
                ) : null}
              </div>
            ) : null}

            {rejecting ? (
              <div className={own.feedbackBlock}>
                <Input.TextArea
                  id={feedbackId}
                  className={own.feedbackInput}
                  placeholder={t('messages.planFeedbackPlaceholder')}
                  aria-label={t('messages.planFeedbackPlaceholder')}
                  maxLength={FEEDBACK_MAX_LENGTH}
                  autoSize={{ minRows: 2, maxRows: 5 }}
                  value={feedback}
                  onChange={(value) => setFeedback(value)}
                  disabled={locked}
                  data-testid='plan-approval-feedback'
                />
                <div className={own.actions}>
                  <Button
                    type='primary'
                    size='small'
                    disabled={locked}
                    onClick={() => void runDecision(false, feedback)}
                    data-testid='plan-approval-reject-confirm'
                  >
                    {submitting === 'reject' ? t('messages.askSubmitting') : t('messages.planRejectConfirm')}
                  </Button>
                  <Button
                    size='small'
                    disabled={locked}
                    onClick={() => setRejecting(false)}
                    data-testid='plan-approval-reject-cancel'
                  >
                    {t('common.cancel')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className={own.actions}>
                <Button
                  type='primary'
                  size='small'
                  disabled={locked}
                  onClick={() => void runDecision(true)}
                  data-testid='plan-approval-approve'
                >
                  {submitting === 'approve' ? t('messages.askSubmitting') : t('messages.planApprove')}
                </Button>
                <Button
                  size='small'
                  disabled={locked}
                  onClick={() => {
                    setErrorMessage(null);
                    setRejecting(true);
                  }}
                  data-testid='plan-approval-reject'
                >
                  {t('messages.planReject')}
                </Button>
              </div>
            )}
          </>
        ) : (
          <div
            ref={statusRef}
            className={`${styles.feedback} ${submitted === 'approved' ? styles.success : own.rejectedFeedback}`}
            role='status'
            aria-live='polite'
            tabIndex={-1}
            data-testid='plan-approval-status'
          >
            <CheckOne theme='outline' size={16} aria-hidden='true' />
            <span>{submitted === 'approved' ? t('messages.planApproved') : t('messages.planRejected')}</span>
          </div>
        )}
      </div>
    </Card>
  );
});

export default MessagePlanApproval;
