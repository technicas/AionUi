/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Create-worktree modal (REQ-053, P5-1060 §2, P5-1084 contract).
 *
 * Two intents share one form: "create and open session" (primary; closes and
 * hands off to /guid) and "create only" (stays open with a done state). The
 * modal never touches the current conversation or workspace — it only issues
 * `scm/createWorktree` and reports the result to its parent.
 */

import { Button, Input, Modal, Tooltip } from '@arco-design/web-react';
import type { RefInputType } from '@arco-design/web-react/es/Input';
import { Caution, CheckOne, Copy, RightBranchOne } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ScmCreateWorktreeParams, ScmCreateWorktreeResult, ScmRepository } from '../scmModel';
import type { ScmWorktreeOutcome } from '../scmStore';
import style from './worktree.module.css';
import {
  classifyWorktreeError,
  createWorktreeErrorKey,
  existingWorktreeNames,
  normalizeWorktreeName,
  previewWorktreePath,
  validateWorktreeName,
  worktreeDisplayName,
} from './worktreeModel';

export type CreateWorktreeIntent = 'create' | 'create-and-open';

export type CreateWorktreeModalProps = {
  visible: boolean;
  projectId: string;
  /** Primary repository (must not be a linked worktree). */
  primary: ScmRepository;
  /** All repositories of the project, for the duplicate-name pre-check. */
  existingWorktrees: ScmRepository[];
  /** Display path of the primary repo; undefined when unknown. */
  primaryDisplayPath?: string;
  onCancel: () => void;
  /** Called after a successful create. Parent refreshes the repo list and, for `create-and-open`, navigates. */
  onCreated: (result: ScmCreateWorktreeResult, intent: CreateWorktreeIntent) => void;
  createWorktree: (params: ScmCreateWorktreeParams) => Promise<ScmWorktreeOutcome<ScmCreateWorktreeResult>>;
  /** Re-list repositories (used by the "refresh and close" path after an unknown outcome). */
  onRefreshList?: () => void;
};

type SubmitError = {
  tone: 'error' | 'warning';
  message: string;
  detail?: string;
  retryable: boolean;
  refreshOnly?: boolean;
};

type Phase = 'form' | 'done';

export const CreateWorktreeModal: React.FC<CreateWorktreeModalProps> = ({
  visible,
  primary,
  existingWorktrees,
  primaryDisplayPath,
  onCancel,
  onCreated,
  createWorktree,
  onRefreshList,
}) => {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [fromRef, setFromRef] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [fromTouched, setFromTouched] = useState(false);
  const [serverNameError, setServerNameError] = useState<string | undefined>(undefined);
  const [serverFromError, setServerFromError] = useState<string | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>('form');
  const [submitting, setSubmitting] = useState(false);
  const [submittingIntent, setSubmittingIntent] = useState<CreateWorktreeIntent | null>(null);
  const [submitError, setSubmitError] = useState<SubmitError | null>(null);
  const [created, setCreated] = useState<ScmCreateWorktreeResult | null>(null);
  const [copied, setCopied] = useState(false);

  const inFlightRef = useRef(false);
  const lastIntentRef = useRef<CreateWorktreeIntent>('create-and-open');
  const nameRef = useRef<RefInputType | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const doneRef = useRef<HTMLButtonElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const primaryName = worktreeDisplayName(primary);
  const existingNames = useMemo(
    () => existingWorktreeNames(existingWorktrees, primary.repo_id),
    [existingWorktrees, primary.repo_id]
  );

  // Reset whenever the modal opens (or switches primary). Keeps a reopen clean.
  useEffect(() => {
    if (!visible) return;
    setName('');
    setFromRef(primary.head?.name && !primary.head.detached ? primary.head.name : '');
    setNameTouched(false);
    setFromTouched(false);
    setServerNameError(undefined);
    setServerFromError(undefined);
    setPhase('form');
    setSubmitting(false);
    setSubmittingIntent(null);
    setSubmitError(null);
    setCreated(null);
    setCopied(false);
    inFlightRef.current = false;
  }, [visible, primary.repo_id, primary.head?.name, primary.head?.detached]);

  // Initial focus on the name input when the form opens.
  useEffect(() => {
    if (!visible || phase !== 'form') return;
    const timer = setTimeout(() => nameRef.current?.focus?.(), 0);
    return () => clearTimeout(timer);
  }, [visible, phase]);

  // Move focus to the error bar when a submission fails.
  useEffect(() => {
    if (!submitError) return;
    errorRef.current?.focus?.();
  }, [submitError]);

  // Move focus to the primary done action when the completion state appears.
  useEffect(() => {
    if (!visible || phase !== 'done') return;
    const timer = setTimeout(() => doneRef.current?.focus?.(), 0);
    return () => clearTimeout(timer);
  }, [visible, phase]);

  useEffect(
    () => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    },
    []
  );

  const nameValidation = validateWorktreeName(name, existingNames);
  // Non-empty invalid names show inline immediately; "required" waits for blur/submit.
  let liveNameError: string | undefined;
  if (nameValidation.ok === false && name.trim().length > 0) {
    liveNameError = t(nameValidation.key);
  }
  const nameError =
    serverNameError ??
    liveNameError ??
    (nameTouched && name.trim().length === 0
      ? t('conversation.explorer.scm.worktrees.create.nameRequired')
      : undefined);

  const branch = primary.head?.name && !primary.head.detached ? primary.head.name : undefined;
  const preview = previewWorktreePath(primaryDisplayPath, name);
  const previewText =
    name.trim().length === 0
      ? t('conversation.explorer.scm.worktrees.create.pathPlaceholder', { repo: primaryName })
      : (preview ?? t('conversation.explorer.scm.worktrees.create.pathUnavailable'));
  const previewIsPlaceholder = name.trim().length === 0 || !preview;

  const submit = useCallback(
    async (intent: CreateWorktreeIntent) => {
      if (inFlightRef.current || submitting) return;
      lastIntentRef.current = intent;
      const validation = validateWorktreeName(name, existingNames);
      if (!validation.ok) {
        setNameTouched(true);
        setSubmitError(null);
        nameRef.current?.focus?.();
        return;
      }
      const params: ScmCreateWorktreeParams = {
        repository: primary.repo_id,
        name: normalizeWorktreeName(name),
      };
      const from = fromRef.trim();
      if (from) params.from_ref = from;

      inFlightRef.current = true;
      setSubmitting(true);
      setSubmittingIntent(intent);
      setSubmitError(null);
      setServerNameError(undefined);
      setServerFromError(undefined);

      let outcome: ScmWorktreeOutcome<ScmCreateWorktreeResult>;
      try {
        outcome = await createWorktree(params);
      } catch (e) {
        outcome = {
          kind: 'rejected',
          retryable: false,
          detail: e instanceof Error ? e.message : String(e),
        };
      }
      inFlightRef.current = false;
      setSubmitting(false);
      setSubmittingIntent(null);

      if (outcome.kind === 'ok') {
        setCreated(outcome.result);
        if (intent === 'create-and-open') {
          onCreated(outcome.result, intent);
        } else {
          setPhase('done');
          onCreated(outcome.result, intent);
        }
        return;
      }
      if (outcome.kind === 'unknown') {
        if (outcome.reason === 'not-sent') {
          setSubmitError({
            tone: 'error',
            message: t('conversation.explorer.scm.worktrees.create.errNotSent'),
            retryable: true,
          });
        } else {
          setSubmitError({
            tone: 'warning',
            message: t('conversation.explorer.scm.worktrees.create.errUnknown'),
            retryable: false,
            refreshOnly: true,
          });
        }
        return;
      }

      const { kind, retryable } = classifyWorktreeError(outcome.reason, outcome.code);
      const key = createWorktreeErrorKey(outcome.reason, outcome.code);
      const invalidNameDetail = outcome.detail ?? t('conversation.explorer.scm.worktrees.create.nameInvalid');
      if (kind === 'invalid-name') {
        setServerNameError(t('conversation.explorer.scm.worktrees.create.nameInvalid'));
        setSubmitError({
          tone: 'error',
          message: t(key, { detail: invalidNameDetail }),
          detail: outcome.detail,
          retryable: false,
        });
        return;
      }
      if (kind === 'exists') {
        setServerNameError(t('conversation.explorer.scm.worktrees.create.nameExists'));
        setSubmitError({ tone: 'error', message: t(key), detail: outcome.detail, retryable: false });
        return;
      }
      if (kind === 'invalid-ref') {
        const ref = from || fromRef.trim();
        setServerFromError(t(key, { ref }));
        setSubmitError({
          tone: 'error',
          message: t(key, { ref }),
          detail: outcome.detail,
          retryable: false,
        });
        return;
      }
      setSubmitError({
        tone: 'error',
        message: kind === 'retryable' ? t(key) : t(key),
        detail: outcome.detail,
        retryable: retryable || outcome.retryable,
      });
    },
    [createWorktree, existingNames, fromRef, name, onCreated, primary.repo_id, submitting, t]
  );

  const copyPath = useCallback(() => {
    const path = created?.path;
    if (!path) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(path).then(
        () => {
          setCopied(true);
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
          copyTimerRef.current = setTimeout(() => setCopied(false), 1600);
        },
        () => {}
      );
    }
  }, [created?.path]);

  const handleCancel = useCallback(() => {
    if (submitting) return;
    onCancel();
  }, [onCancel, submitting]);

  const handleRefreshClose = useCallback(() => {
    onRefreshList?.();
    onCancel();
  }, [onCancel, onRefreshList]);

  const title =
    phase === 'done'
      ? t('conversation.explorer.scm.worktrees.create.doneTitle')
      : t('conversation.explorer.scm.worktrees.create.title');

  return (
    <Modal
      visible={visible}
      title={<span id='worktree-create-title'>{title}</span>}
      footer={null}
      closable={!submitting}
      maskClosable={false}
      escToExit={!submitting}
      onCancel={handleCancel}
      unmountOnExit
      afterClose={() => {
        setPhase('form');
        setCreated(null);
        setSubmitError(null);
      }}
      style={{ width: 'min(460px, calc(100vw - 24px))' }}
      data-testid='worktree-create-modal-root'
    >
      <div
        className={style.modalBody}
        data-testid='worktree-create-modal'
        role='document'
        aria-labelledby='worktree-create-title'
        aria-busy={submitting}
      >
        {phase === 'done' && created ? (
          <CreateDone
            repoName={primaryName}
            result={created}
            copied={copied}
            onCopy={copyPath}
            doneRef={doneRef}
            onDone={handleCancel}
            onOpenSession={() => onCreated(created, 'create-and-open')}
          />
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void submit('create-and-open');
            }}
          >
            <div className={style.modalBody}>
              <div className={style.contextLine} data-testid='worktree-create-context'>
                <span>{t('conversation.explorer.scm.worktrees.create.repoLabel')}: </span>
                <bdi dir='ltr'>{primaryName}</bdi>
                <span> · </span>
                {branch ? (
                  <>
                    <span>{t('conversation.explorer.scm.worktrees.create.branchLabel')}: </span>
                    <bdi dir='ltr'>{branch}</bdi>
                  </>
                ) : (
                  <span>
                    {t('conversation.explorer.scm.worktrees.create.repoContextDetached', { repo: primaryName })}
                  </span>
                )}
              </div>

              <div className={style.field}>
                <label className={style.fieldLabel} htmlFor='worktree-create-name'>
                  {t('conversation.explorer.scm.worktrees.create.nameLabel')}
                  <span className={style.requiredMark} aria-hidden='true'>
                    *
                  </span>
                </label>
                <Input
                  id='worktree-create-name'
                  ref={nameRef}
                  data-testid='worktree-create-name'
                  value={name}
                  disabled={submitting}
                  placeholder={t('conversation.explorer.scm.worktrees.create.namePlaceholder')}
                  aria-required='true'
                  aria-invalid={nameError ? 'true' : undefined}
                  aria-describedby={
                    nameError ? 'worktree-create-name-help worktree-create-name-error' : 'worktree-create-name-help'
                  }
                  onChange={(value) => {
                    setName(value);
                    setServerNameError(undefined);
                    setSubmitError(null);
                  }}
                  onBlur={() => setNameTouched(true)}
                />
                <span id='worktree-create-name-help' className={style.helpText}>
                  {t('conversation.explorer.scm.worktrees.create.nameHelp')}
                </span>
                {nameError && (
                  <span
                    id='worktree-create-name-error'
                    data-testid='worktree-create-name-error'
                    className={style.fieldError}
                    role='alert'
                  >
                    {nameError}
                  </span>
                )}
              </div>

              <div className={style.field}>
                <label className={style.fieldLabel} htmlFor='worktree-create-from'>
                  {t('conversation.explorer.scm.worktrees.create.fromLabel')}
                </label>
                <Input
                  id='worktree-create-from'
                  data-testid='worktree-create-from'
                  value={fromRef}
                  disabled={submitting}
                  allowClear
                  prefix={<RightBranchOne theme='outline' size='14' aria-hidden='true' />}
                  placeholder={t('conversation.explorer.scm.worktrees.create.fromPlaceholder')}
                  aria-invalid={serverFromError ? 'true' : undefined}
                  aria-describedby={serverFromError ? 'worktree-create-from-error' : 'worktree-create-from-help'}
                  onChange={(value) => {
                    setFromRef(value);
                    setServerFromError(undefined);
                    setSubmitError(null);
                  }}
                  onBlur={() => setFromTouched(true)}
                />
                <span id='worktree-create-from-help' className={style.helpText}>
                  {fromTouched
                    ? t('conversation.explorer.scm.worktrees.create.fromHelp')
                    : branch
                      ? t('conversation.explorer.scm.worktrees.create.fromCurrentHelp', { branch })
                      : t('conversation.explorer.scm.worktrees.create.fromHelp')}
                </span>
                {serverFromError && (
                  <span
                    id='worktree-create-from-error'
                    data-testid='worktree-create-from-error'
                    className={style.fieldError}
                    role='alert'
                  >
                    {serverFromError}
                  </span>
                )}
              </div>

              <div className={style.detailBlock} data-testid='worktree-create-path'>
                <span className={style.detailLabel}>{t('conversation.explorer.scm.worktrees.create.pathLabel')}</span>
                <span className={previewIsPlaceholder ? style.detailPlaceholder : style.detailValue} dir='ltr'>
                  {previewText}
                </span>
              </div>
              <span className={style.helpText}>{t('conversation.explorer.scm.worktrees.create.pathNote')}</span>

              {submitError && (
                <div
                  ref={errorRef}
                  tabIndex={-1}
                  role='alert'
                  aria-live='assertive'
                  data-testid='worktree-create-error'
                  className={`${style.feedback} ${submitError.tone === 'warning' ? style.warning : style.error}`}
                >
                  <Caution theme='outline' size='14' aria-hidden='true' />
                  <div className={style.feedbackBody}>
                    <span>{submitError.message}</span>
                    {submitError.detail && <span className={style.feedbackDetail}>{submitError.detail}</span>}
                  </div>
                </div>
              )}

              {submitting && (
                <span role='status' aria-live='polite' className={style.hintLine}>
                  {t('conversation.explorer.scm.worktrees.create.submitting')}
                </span>
              )}

              <div className={style.footer}>
                <span className={style.footerNote}>
                  {t('conversation.explorer.scm.worktrees.create.currentSessionUntouched')}
                </span>
                {submitError?.refreshOnly ? (
                  <Button type='primary' data-testid='worktree-create-refresh-close' onClick={handleRefreshClose}>
                    {t('conversation.explorer.scm.worktrees.create.refreshAndClose')}
                  </Button>
                ) : (
                  <>
                    <Button data-testid='worktree-create-cancel' disabled={submitting} onClick={handleCancel}>
                      {t('common.cancel')}
                    </Button>
                    {submitError?.retryable && (
                      <Button
                        data-testid='worktree-create-retry'
                        disabled={submitting}
                        loading={submitting && submittingIntent === lastIntentRef.current}
                        onClick={() => void submit(lastIntentRef.current)}
                      >
                        {t('common.retry')}
                      </Button>
                    )}
                    <Button
                      data-testid='worktree-create-only'
                      htmlType='button'
                      disabled={submitting || !nameValidation.ok}
                      loading={submitting && submittingIntent === 'create'}
                      onClick={() => void submit('create')}
                    >
                      {t('conversation.explorer.scm.worktrees.create.only')}
                    </Button>
                    <Button
                      type='primary'
                      htmlType='submit'
                      data-testid='worktree-create-submit'
                      disabled={submitting || !nameValidation.ok}
                      loading={submitting && submittingIntent === 'create-and-open'}
                    >
                      {t('conversation.explorer.scm.worktrees.create.andSession')}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};

const CreateDone: React.FC<{
  repoName: string;
  result: ScmCreateWorktreeResult;
  copied: boolean;
  onCopy: () => void;
  doneRef: React.RefObject<HTMLButtonElement | null>;
  onDone: () => void;
  onOpenSession: () => void;
}> = ({ repoName, result, copied, onCopy, doneRef, onDone, onOpenSession }) => {
  const { t } = useTranslation();
  const branch = result.branch ?? result.name;
  return (
    <div className='flex flex-col gap-12px'>
      <div role='status' className={`${style.feedback} ${style.success}`}>
        <CheckOne theme='outline' size='14' aria-hidden='true' />
        <span>
          {t('conversation.explorer.scm.worktrees.create.successBody', {
            repo: repoName,
            name: result.name,
            branch,
          })}
        </span>
      </div>
      <div className={style.detailBlock}>
        <div className={style.detailGrid}>
          <span className={style.detailGridLabel}>{t('conversation.explorer.scm.worktrees.create.detailName')}</span>
          <span className={style.detailValue}>{result.name}</span>
          <span />
          <span className={style.detailGridLabel}>{t('conversation.explorer.scm.worktrees.create.detailBranch')}</span>
          <span className={style.detailValue}>{branch}</span>
          <span />
          <span className={style.detailGridLabel}>{t('conversation.explorer.scm.worktrees.create.detailPath')}</span>
          <span className={style.detailValue} data-testid='worktree-create-done-path'>
            {result.path}
          </span>
          <Tooltip
            content={copied ? t('common.copySuccess') : t('conversation.explorer.scm.worktrees.create.copyPath')}
            mini
          >
            <Button
              className={style.copyButton}
              type='text'
              size='mini'
              data-testid='worktree-create-copy'
              aria-label={t('conversation.explorer.scm.worktrees.create.copyPath')}
              icon={copied ? <CheckOne theme='outline' size='12' /> : <Copy theme='outline' size='12' />}
              onClick={onCopy}
            />
          </Tooltip>
        </div>
      </div>
      <span className={style.footerNote}>
        {t('conversation.explorer.scm.worktrees.create.currentSessionUntouched')}
      </span>
      <div className={style.footer}>
        <Button ref={doneRef} data-testid='worktree-create-done' onClick={onDone}>
          {t('conversation.explorer.scm.worktrees.create.done')}
        </Button>
        <Button type='primary' data-testid='worktree-create-open-session' onClick={onOpenSession}>
          {t('conversation.explorer.scm.worktrees.create.openSession')}
        </Button>
      </div>
    </div>
  );
};

export default CreateWorktreeModal;
