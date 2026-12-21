/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * REQ-052 Phase B: MCP elicitation card (`elicitation` frame — aionrs
 * ProtocolEvent::ElicitationRequest). Renders a flat-object schema as a form
 * (string / enum / number / integer / boolean + formats), an empty-schema
 * confirmation, or a read-only JSON preview when the schema is unsupported.
 * Server-provided text is always rendered as plain React text nodes.
 *
 * Shares the permission panel card chrome (same family as MessageQuestion /
 * MessagePlanApproval) and reuses the answer route `conversation.answerElicitation`.
 */

import { conversation } from '@/common/adapter/ipcBridge';
import { isBackendHttpError } from '@/common/adapter/httpBridge';
import type { IMessageElicitation } from '@/common/chat/chatLib';
import {
  buildElicitationAnswer,
  buildElicitationContent,
  getInitialElicitationValues,
  isElicitationExpiredStatus,
  isLongMessage,
  isLongSchemaJson,
  normalizeElicitationContent,
  parseElicitationSchema,
  stringifySchema,
  type ElicitationAction,
  type ElicitationField,
  type ElicitationTouched,
  type ElicitationValues,
} from '@/common/chat/elicitation';
import { Button, Card, Input, InputNumber, Select, Switch } from '@arco-design/web-react';
import { Caution, CheckOne, Copy, Info } from '@icon-park/react';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './components/MessagePermission/PermissionRequestPanel.module.css';
import own from './MessageElicitation.module.css';

type MessageElicitationProps = {
  message: IMessageElicitation;
};

type TerminalResult = 'accepted' | 'declined' | 'cancelled';
type FailedAction = { action: ElicitationAction; content?: Record<string, unknown> };
type ExpiredState = { bySubmit: boolean };

const TITLE_SERVER_SENTINEL = '';

const getErrorStatus = (error: unknown): unknown => {
  if (isBackendHttpError(error)) return error.status;
  if (error && typeof error === 'object' && 'status' in error) {
    return (error as { status?: unknown }).status;
  }
  return undefined;
};

const MessageElicitation: React.FC<MessageElicitationProps> = React.memo(({ message }) => {
  const { t } = useTranslation();
  const idPrefix = useId();
  const titleId = `${idPrefix}-title`;
  const messageId = `${idPrefix}-message`;
  const jsonId = `${idPrefix}-schema`;

  const content = useMemo(() => normalizeElicitationContent(message.content), [message.content]);
  const requestId = content.request_id;
  const server = content.server;
  const serverMessage = content.message;

  const parsed = useMemo(() => parseElicitationSchema(content.requested_schema), [content.requested_schema]);
  const { fields, supported } = parsed;
  const initialValues = useMemo(() => getInitialElicitationValues(fields), [fields]);
  const jsonText = useMemo(
    () => (supported ? '' : stringifySchema(content.requested_schema ?? {})),
    [supported, content.requested_schema]
  );

  const [values, setValues] = useState<ElicitationValues>(initialValues);
  const [touched, setTouched] = useState<ElicitationTouched>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitting, setSubmitting] = useState<ElicitationAction | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedAction, setFailedAction] = useState<FailedAction | null>(null);
  const [result, setResult] = useState<TerminalResult | null>(null);
  const [expired, setExpired] = useState<ExpiredState | null>(() =>
    content.expired === true ? { bySubmit: false } : null
  );
  const [messageExpanded, setMessageExpanded] = useState(false);
  const [jsonExpanded, setJsonExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const inFlightRef = useRef(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const prevRequestIdRef = useRef(requestId);

  const answerable = requestId.length > 0;
  const terminalKind: TerminalResult | 'expired' | null = result ?? (expired || !answerable ? 'expired' : null);
  const locked = submitting !== null || terminalKind !== null;

  const liveErrors = useMemo(
    () => (supported ? buildElicitationContent(fields, values, touched).errors : {}),
    [fields, supported, touched, values]
  );
  const valid = supported ? Object.keys(liveErrors).length === 0 : true;

  // Reset all draft/terminal state when the card is reused for another request.
  useEffect(() => {
    if (prevRequestIdRef.current === requestId) return;
    prevRequestIdRef.current = requestId;
    inFlightRef.current = false;
    setValues(initialValues);
    setTouched({});
    setSubmitAttempted(false);
    setSubmitting(null);
    setErrorMessage(null);
    setFailedAction(null);
    setResult(null);
    setExpired(content.expired === true ? { bySubmit: false } : null);
    setMessageExpanded(false);
    setJsonExpanded(false);
    setCopied(false);
  }, [content.expired, initialValues, requestId]);

  // Server-side cancel/remove marks the message expired without stealing focus.
  useEffect(() => {
    if (content.expired !== true) return;
    setExpired((prev) => prev ?? { bySubmit: false });
  }, [content.expired]);

  useEffect(() => {
    if (result !== null || expired !== null || !answerable) statusRef.current?.focus();
  }, [answerable, expired, result]);

  useEffect(() => {
    if (errorMessage) errorRef.current?.focus();
  }, [errorMessage]);

  useEffect(
    () => () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    },
    []
  );

  const focusField = useCallback((key: string) => {
    const blocks = cardRef.current?.querySelectorAll<HTMLElement>('[data-field-key]');
    if (!blocks) return;
    for (const block of Array.from(blocks)) {
      if (block.dataset.fieldKey !== key) continue;
      const target = block.querySelector<HTMLElement>('input, button, [role="switch"], textarea');
      target?.focus();
      return;
    }
  }, []);

  const runAction = useCallback(
    async (action: ElicitationAction, answerContent?: Record<string, unknown>) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setSubmitting(action);
      setErrorMessage(null);
      const payload = buildElicitationAnswer(action, answerContent);
      try {
        await conversation.answerElicitation.invoke({
          conversation_id: message.conversation_id,
          request_id: requestId,
          action: payload.action,
          ...(payload.action === 'accept' ? { content: payload.content } : {}),
        });
        setFailedAction(null);
        setResult(action === 'accept' ? 'accepted' : action === 'decline' ? 'declined' : 'cancelled');
      } catch (error) {
        if (isElicitationExpiredStatus(getErrorStatus(error))) {
          setFailedAction(null);
          setExpired({ bySubmit: true });
        } else {
          setFailedAction({ action, content: answerContent });
          setErrorMessage(t('messages.elicitation.submitError'));
        }
      } finally {
        inFlightRef.current = false;
        setSubmitting(null);
      }
    },
    [message.conversation_id, requestId, t]
  );

  const updateValue = useCallback((key: string, value: ElicitationValues[string]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const touchField = useCallback((key: string) => {
    setTouched((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const handleAccept = useCallback(() => {
    if (inFlightRef.current || locked) return;
    const built = supported ? buildElicitationContent(fields, values, touched) : { content: {}, errors: {} };
    if (Object.keys(built.errors).length > 0) {
      setSubmitAttempted(true);
      setTouched(Object.fromEntries(fields.map((field) => [field.key, true])));
      const firstInvalid = fields.find((field) => built.errors[field.key]);
      if (firstInvalid) focusField(firstInvalid.key);
      return;
    }
    void runAction('accept', built.content);
  }, [fields, focusField, locked, runAction, supported, touched, values]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable — ignore */
    }
  }, [jsonText]);

  const titleNode = (() => {
    if (!server) {
      return (
        <span id={titleId} className={own.title} data-testid='message-elicitation-title'>
          {t('messages.elicitation.titleGeneric')}
        </span>
      );
    }
    const template = t('messages.elicitation.title', { server: TITLE_SERVER_SENTINEL });
    if (!template.includes(TITLE_SERVER_SENTINEL)) {
      return (
        <span id={titleId} className={own.title} data-testid='message-elicitation-title'>
          {t('messages.elicitation.title', { server })}
        </span>
      );
    }
    const [before, ...rest] = template.split(TITLE_SERVER_SENTINEL);
    return (
      <span id={titleId} className={own.title} data-testid='message-elicitation-title'>
        {before}
        <bdi className={own.serverName} dir='ltr'>
          {server}
        </bdi>
        {rest.join(TITLE_SERVER_SENTINEL)}
      </span>
    );
  })();

  const hasMessage = serverMessage.trim().length > 0;
  const longMessage = hasMessage && isLongMessage(serverMessage);
  const longJson = !supported && isLongSchemaJson(jsonText);

  const terminalStatus = (() => {
    if (terminalKind === null) return null;
    if (terminalKind === 'accepted') {
      return {
        className: `${styles.feedback} ${styles.success}`,
        role: 'status' as const,
        text: t('messages.elicitation.accepted'),
        icon: <CheckOne theme='outline' size={16} aria-hidden='true' />,
      };
    }
    if (terminalKind === 'declined' || terminalKind === 'cancelled') {
      return {
        className: `${styles.feedback} ${own.neutralFeedback}`,
        role: 'status' as const,
        text: t(terminalKind === 'declined' ? 'messages.elicitation.declined' : 'messages.elicitation.cancelled'),
        icon: <CheckOne theme='outline' size={16} aria-hidden='true' />,
      };
    }
    const bySubmit = expired?.bySubmit === true;
    return {
      className: `${styles.feedback} ${bySubmit ? own.warning : own.neutralFeedback}`,
      role: bySubmit ? ('alert' as const) : ('status' as const),
      text: t('messages.elicitation.expired'),
      icon: <Caution theme='outline' size={16} aria-hidden='true' />,
    };
  })();

  const renderField = (field: ElicitationField, index: number): React.ReactNode => {
    const labelId = `${idPrefix}-field-${index}-label`;
    const controlId = `${idPrefix}-field-${index}-control`;
    const helpId = `${idPrefix}-field-${index}-help`;
    const errorId = `${idPrefix}-field-${index}-error`;
    const raw = values[field.key];
    const showError = touched[field.key] === true || submitAttempted;
    const errorKey = showError ? liveErrors[field.key] : undefined;
    const errorText = errorKey
      ? t(errorKey, { min: field.minimum ?? field.minLength, max: field.maximum ?? field.maxLength })
      : undefined;
    const describedBy =
      [field.description ? helpId : '', errorText ? errorId : ''].filter((value) => value.length > 0).join(' ') ||
      undefined;
    const hasError = Boolean(errorText);

    let control: React.ReactNode;
    if (field.type === 'boolean') {
      control = (
        <div className={own.switchRow}>
          <Switch
            checked={raw === true}
            onChange={(checked) => {
              updateValue(field.key, checked);
              touchField(field.key);
            }}
            disabled={locked}
            aria-labelledby={labelId}
            aria-describedby={describedBy}
            data-testid={`message-elicitation-switch-${field.key}`}
          />
          <span className={own.switchState} data-testid={`message-elicitation-switch-state-${field.key}`}>
            {raw === true ? t('messages.elicitation.yes') : t('messages.elicitation.no')}
          </span>
        </div>
      );
    } else if (field.type === 'string' && field.enumValues) {
      control = (
        <Select
          id={controlId}
          className={own.control}
          value={typeof raw === 'string' && raw.length > 0 ? raw : undefined}
          onChange={(value) => {
            updateValue(field.key, typeof value === 'string' ? value : '');
            touchField(field.key);
          }}
          disabled={locked}
          allowClear={!field.required}
          placeholder={t('messages.elicitation.selectPlaceholder')}
          aria-label={field.label}
          aria-describedby={describedBy}
          aria-invalid={hasError}
          data-testid={`message-elicitation-select-${field.key}`}
        >
          {field.enumValues.map((option) => (
            <Select.Option key={option} value={option}>
              {option}
            </Select.Option>
          ))}
        </Select>
      );
    } else if (field.type === 'number' || field.type === 'integer') {
      control = (
        <InputNumber
          id={controlId}
          className={own.control}
          style={{ width: '100%' }}
          value={typeof raw === 'number' ? raw : undefined}
          onChange={(value) => {
            const next =
              typeof value === 'number'
                ? value
                : value === undefined || value === null || value === ''
                  ? undefined
                  : Number(value);
            updateValue(field.key, next !== undefined && Number.isFinite(next) ? next : undefined);
          }}
          onBlur={() => touchField(field.key)}
          min={field.minimum}
          max={field.maximum}
          step={field.type === 'integer' ? 1 : undefined}
          precision={field.type === 'integer' ? 0 : undefined}
          disabled={locked}
          aria-label={field.label}
          aria-describedby={describedBy}
          aria-invalid={hasError}
          data-testid={`message-elicitation-number-${field.key}`}
        />
      );
    } else {
      control = (
        <Input
          id={controlId}
          className={own.control}
          value={typeof raw === 'string' ? raw : ''}
          onChange={(value) => updateValue(field.key, value)}
          onBlur={() => touchField(field.key)}
          disabled={locked}
          maxLength={field.maxLength}
          aria-label={field.label}
          aria-describedby={describedBy}
          aria-invalid={hasError}
          aria-required={field.required || undefined}
          data-testid={`message-elicitation-input-${field.key}`}
        />
      );
    }

    return (
      <div
        key={field.key}
        className={own.fieldBlock}
        role='group'
        aria-labelledby={labelId}
        data-field-key={field.key}
        data-testid={`message-elicitation-field-${field.key}`}
      >
        <label id={labelId} className={own.fieldLabel} htmlFor={field.type === 'boolean' ? undefined : controlId}>
          {field.label}
          {field.required ? (
            <>
              <span aria-hidden='true' className={own.requiredMark}>
                {' '}
                *
              </span>
              <span className={own.srOnly}>{t('messages.elicitation.required')}</span>
            </>
          ) : null}
        </label>
        {field.description ? (
          <p id={helpId} className={own.fieldHelp}>
            {field.description}
          </p>
        ) : null}
        <div className={own.fieldControl}>{control}</div>
        {errorText ? (
          <div
            id={errorId}
            className={own.fieldError}
            role='alert'
            data-testid={`message-elicitation-error-${field.key}`}
          >
            {errorText}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <Card className={styles.card} bordered={false} data-testid='message-elicitation'>
      <div
        ref={cardRef}
        className={styles.panel}
        aria-busy={submitting !== null}
        data-testid='message-elicitation-panel'
      >
        <div className={own.region} role='region' aria-labelledby={titleId}>
          <div className={styles.titleRow}>
            <Info theme='outline' size={16} className={own.titleIcon} fill='currentColor' aria-hidden='true' />
            {titleNode}
            <span className={styles.operationBadge}>MCP</span>
          </div>
          {hasMessage ? (
            <>
              <p
                id={messageId}
                className={`${own.message}${longMessage && !messageExpanded ? ` ${own.messageCollapsed}` : ''}`}
                dir='auto'
                data-testid='message-elicitation-message'
              >
                {serverMessage}
              </p>
              {longMessage ? (
                <button
                  type='button'
                  className={own.textButton}
                  aria-expanded={messageExpanded}
                  aria-controls={messageId}
                  onClick={() => setMessageExpanded((value) => !value)}
                  data-testid='message-elicitation-message-toggle'
                >
                  {messageExpanded ? t('common.collapse') : t('common.expandMore')}
                </button>
              ) : null}
            </>
          ) : null}
          {terminalStatus ? (
            <div
              ref={statusRef}
              className={terminalStatus.className}
              role={terminalStatus.role}
              aria-live={terminalStatus.role === 'alert' ? 'assertive' : 'polite'}
              tabIndex={-1}
              data-testid='message-elicitation-status'
              data-state={terminalKind ?? undefined}
            >
              {terminalStatus.icon}
              <span>{terminalStatus.text}</span>
            </div>
          ) : (
            <form
              className={own.form}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                handleAccept();
              }}
            >
              {!supported ? (
                <>
                  <div
                    className={`${styles.feedback} ${own.warning}`}
                    role='note'
                    data-testid='message-elicitation-degraded-note'
                  >
                    <Caution theme='outline' size={14} aria-hidden='true' />
                    <span className={own.bannerText}>{t('messages.elicitation.schemaReadOnlyNote')}</span>
                  </div>
                  <div className={`${styles.detailBlock} ${own.schemaBlock}`}>
                    <div className={own.schemaHeader}>
                      <span className={`${styles.detailLabel} ${own.schemaLabel}`}>
                        {t('messages.elicitation.schemaLabel')}
                      </span>
                      <button
                        type='button'
                        className={`${own.textButton} ${own.iconTextButton}`}
                        onClick={() => void handleCopy()}
                        aria-label={t('messages.elicitation.copySchema')}
                        data-testid='message-elicitation-copy-schema'
                      >
                        {copied ? (
                          <CheckOne theme='outline' size={14} aria-hidden='true' />
                        ) : (
                          <Copy theme='outline' size={14} aria-hidden='true' />
                        )}
                        <span>{copied ? t('common.copySuccess') : t('common.copy')}</span>
                      </button>
                      {longJson ? (
                        <button
                          type='button'
                          className={own.textButton}
                          aria-expanded={jsonExpanded}
                          aria-controls={jsonId}
                          onClick={() => setJsonExpanded((value) => !value)}
                          data-testid='message-elicitation-schema-toggle'
                        >
                          {jsonExpanded ? t('common.collapse') : t('common.expandMore')}
                        </button>
                      ) : null}
                    </div>
                    <pre
                      id={jsonId}
                      className={`${own.jsonBody}${longJson && !jsonExpanded ? ` ${own.jsonCollapsed}` : ''}`}
                      dir='ltr'
                      tabIndex={0}
                      aria-label={t('messages.elicitation.schemaLabel')}
                      data-testid='message-elicitation-schema-json'
                    >
                      {jsonText}
                    </pre>
                  </div>
                </>
              ) : null}
              {supported && fields.length === 0 ? (
                <p className={own.noFields} data-testid='message-elicitation-no-fields'>
                  {t('messages.elicitation.noFields')}
                </p>
              ) : null}
              {supported && fields.length > 0 ? fields.map(renderField) : null}
              {errorMessage ? (
                <div
                  ref={errorRef}
                  className={`${styles.feedback} ${styles.error} ${own.errorBox}`}
                  role='alert'
                  aria-live='assertive'
                  tabIndex={-1}
                  data-testid='message-elicitation-error'
                >
                  <Caution theme='outline' size={16} aria-hidden='true' />
                  <span className={own.errorText}>{errorMessage}</span>
                  {failedAction ? (
                    <Button
                      size='mini'
                      type='text'
                      disabled={locked}
                      onClick={() => void runAction(failedAction.action, failedAction.content)}
                      data-testid='message-elicitation-retry'
                    >
                      {t('common.retry')}
                    </Button>
                  ) : null}
                </div>
              ) : null}
              <div className={own.actions}>
                <Button
                  type='primary'
                  size='small'
                  htmlType='submit'
                  loading={submitting === 'accept'}
                  disabled={submitting !== null}
                  aria-disabled={!valid || locked}
                  className={!valid && !locked ? own.disabledButton : undefined}
                  data-testid='message-elicitation-accept'
                >
                  {submitting === 'accept' ? t('messages.elicitation.submitting') : t('messages.elicitation.accept')}
                </Button>
                <Button
                  size='small'
                  htmlType='button'
                  loading={submitting === 'decline'}
                  disabled={locked}
                  onClick={() => void runAction('decline')}
                  data-testid='message-elicitation-decline'
                >
                  {submitting === 'decline' ? t('messages.elicitation.submitting') : t('messages.elicitation.decline')}
                </Button>
                <Button
                  type='text'
                  size='small'
                  htmlType='button'
                  className={own.cancelButton}
                  loading={submitting === 'cancel'}
                  disabled={locked}
                  onClick={() => void runAction('cancel')}
                  data-testid='message-elicitation-cancel'
                >
                  {submitting === 'cancel' ? t('messages.elicitation.submitting') : t('messages.elicitation.cancel')}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </Card>
  );
});

export default MessageElicitation;
