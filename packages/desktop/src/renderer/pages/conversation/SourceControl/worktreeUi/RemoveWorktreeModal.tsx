/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Remove-worktree confirmation modal (REQ-053, P5-1060 §4, P5-1084 contract).
 *
 * Seven-step state machine: confirm → submitting → (force-confirm → submitting)
 * → done / error. The current conversation is never touched; only
 * `scm/removeWorktree { repository, force? }` is sent. The backend remains the
 * authority for in-use / primary / dirty refusals — the list's disabled button
 * is only an affordance, so every rejection maps to an explicit error state.
 */

import { Button, Modal, Tooltip } from '@arco-design/web-react';
import { Caution, CheckOne, Copy } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ScmRemoveWorktreeParams, ScmRemoveWorktreeResult, ScmRepository } from '../scmModel';
import type { ScmWorktreeOutcome } from '../scmStore';
import style from './worktree.module.css';
import { classifyWorktreeError, dirtyCountsFromData, dirtyVariantOf, worktreeDisplayName } from './worktreeModel';

export type RemoveWorktreeModalProps = {
  visible: boolean;
  worktree: ScmRepository;
  /** Display name of the linked primary repository (when known). */
  primaryName?: string;
  /** Display path of the worktree, when known. */
  path?: string;
  /** Whether the backend supports `force: true` (default true per contract). */
  supportsForce?: boolean;
  removeWorktree: (params: ScmRemoveWorktreeParams) => Promise<ScmWorktreeOutcome<ScmRemoveWorktreeResult>>;
  onRemoved: (worktree: ScmRepository) => void;
  onCancel: () => void;
  onRefreshList?: () => void;
};

type RemoveErrorKind =
  | 'dirty'
  | 'in-use'
  | 'primary'
  | 'not-found'
  | 'unsupported'
  | 'retryable'
  | 'unknown-not-sent'
  | 'unknown-no-answer'
  | 'failed';

type RemoveStep =
  | { kind: 'confirm' }
  | { kind: 'submitting'; force: boolean }
  | {
      kind: 'force-confirm';
      detail?: string;
      counts?: { modified?: number; untracked?: number };
    }
  | { kind: 'done' }
  | {
      kind: 'error';
      errorKind: RemoveErrorKind;
      detail?: string;
      counts?: { modified?: number; untracked?: number };
      retryable?: boolean;
    };

const REMOVE = 'conversation.explorer.scm.worktrees.remove.';

export const RemoveWorktreeModal: React.FC<RemoveWorktreeModalProps> = ({
  visible,
  worktree,
  primaryName,
  path,
  supportsForce = true,
  removeWorktree,
  onRemoved,
  onCancel,
  onRefreshList,
}) => {
  const { t } = useTranslation();
  const [step, setStep] = useState<RemoveStep>({ kind: 'confirm' });
  const [copied, setCopied] = useState(false);

  const inFlightRef = useRef(false);
  const lastForceRef = useRef(false);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const backRef = useRef<HTMLButtonElement | null>(null);
  const doneRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const name = worktreeDisplayName(worktree);
  const branch = worktree.head?.name && !worktree.head.detached ? worktree.head.name : undefined;

  // Reset to confirm each time the modal opens.
  useEffect(() => {
    if (!visible) return;
    setStep({ kind: 'confirm' });
    setCopied(false);
    inFlightRef.current = false;
    lastForceRef.current = false;
  }, [visible, worktree.repo_id]);

  const submitting = step.kind === 'submitting';

  const submit = useCallback(
    async (force: boolean) => {
      if (inFlightRef.current) return;
      lastForceRef.current = force;
      inFlightRef.current = true;
      setStep({ kind: 'submitting', force });
      const params: ScmRemoveWorktreeParams = { repository: worktree.repo_id };
      if (force) params.force = true;

      let outcome: ScmWorktreeOutcome<ScmRemoveWorktreeResult>;
      try {
        outcome = await removeWorktree(params);
      } catch (e) {
        outcome = {
          kind: 'rejected',
          retryable: false,
          detail: e instanceof Error ? e.message : String(e),
        };
      }
      inFlightRef.current = false;

      if (outcome.kind === 'ok') {
        setStep({ kind: 'done' });
        onRemoved(worktree);
        return;
      }
      if (outcome.kind === 'unknown') {
        if (outcome.reason === 'not-sent') {
          setStep({ kind: 'error', errorKind: 'unknown-not-sent', retryable: true });
        } else {
          setStep({ kind: 'error', errorKind: 'unknown-no-answer' });
        }
        return;
      }

      const { kind, retryable } = classifyWorktreeError(outcome.reason, outcome.code);
      switch (kind) {
        case 'dirty':
          setStep({
            kind: 'error',
            errorKind: 'dirty',
            detail: outcome.detail,
            counts: dirtyCountsFromData(outcome.data),
          });
          return;
        case 'in-use':
          setStep({ kind: 'error', errorKind: 'in-use', detail: outcome.detail });
          return;
        case 'primary':
          setStep({ kind: 'error', errorKind: 'primary', detail: outcome.detail });
          return;
        case 'not-found':
          setStep({ kind: 'error', errorKind: 'not-found', detail: outcome.detail });
          return;
        case 'unsupported':
          setStep({ kind: 'error', errorKind: 'unsupported', detail: outcome.detail });
          return;
        case 'retryable':
          setStep({ kind: 'error', errorKind: 'retryable', detail: outcome.detail, retryable: true });
          return;
        default:
          setStep({
            kind: 'error',
            errorKind: 'failed',
            detail: outcome.detail,
            retryable: retryable || outcome.retryable,
          });
      }
    },
    [onRemoved, removeWorktree, worktree]
  );

  // Initial focus per step (safe option first; alerts focused for announcement).
  useEffect(() => {
    if (!visible) return;
    let target: HTMLElement | null = null;
    if (step.kind === 'confirm') target = cancelRef.current;
    else if (step.kind === 'force-confirm') target = backRef.current;
    else if (step.kind === 'done') target = doneRef.current;
    else if (step.kind === 'error') {
      if (step.errorKind === 'dirty') {
        if (errorRef.current) errorRef.current.focus();
        else target = cancelRef.current;
      } else if (
        step.errorKind === 'not-found' ||
        step.errorKind === 'in-use' ||
        step.errorKind === 'primary' ||
        step.errorKind === 'unsupported' ||
        step.errorKind === 'failed'
      ) {
        if (errorRef.current) errorRef.current.focus();
        else target = closeRef.current;
      } else if (step.errorKind === 'retryable' || step.errorKind === 'unknown-not-sent') {
        if (errorRef.current) errorRef.current.focus();
        else target = cancelRef.current;
      }
    }
    if (!target) return;
    const timer = setTimeout(() => target?.focus?.(), 0);
    return () => clearTimeout(timer);
  }, [visible, step]);

  useEffect(
    () => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    },
    []
  );

  const copyPath = useCallback(() => {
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
  }, [path]);

  const handleCancel = useCallback(() => {
    if (inFlightRef.current) return;
    onCancel();
  }, [onCancel]);

  const handleRefreshClose = useCallback(() => {
    onRefreshList?.();
    onCancel();
  }, [onCancel, onRefreshList]);

  const dirtyVariant = useMemo(() => dirtyVariantOf(worktree.worktree_status), [worktree.worktree_status]);
  const title =
    step.kind === 'force-confirm'
      ? t(`${REMOVE}forceTitle`)
      : step.kind === 'done'
        ? t(`${REMOVE}doneTitle`)
        : t(`${REMOVE}title`);

  const countSentence = (counts?: { modified?: number; untracked?: number }): string | undefined => {
    const modified = counts?.modified ?? 0;
    const untracked = counts?.untracked ?? 0;
    if (modified > 0 && untracked > 0) {
      return t(`${REMOVE}warningDirtyBoth`, { modified, untracked });
    }
    if (modified > 0) return t(`${REMOVE}warningDirtyModified`, { count: modified });
    if (untracked > 0) return t(`${REMOVE}warningDirtyUntracked`, { count: untracked });
    return undefined;
  };

  return (
    <Modal
      visible={visible}
      title={<span id='worktree-remove-title'>{title}</span>}
      footer={null}
      closable={!submitting}
      maskClosable={false}
      escToExit={!submitting}
      onCancel={handleCancel}
      unmountOnExit
      afterClose={() => setStep({ kind: 'confirm' })}
      style={{ width: 'min(460px, calc(100vw - 24px))' }}
      data-testid='worktree-remove-modal-root'
    >
      <div
        className={style.modalBody}
        data-testid='worktree-remove-modal'
        role='document'
        aria-labelledby='worktree-remove-title'
        aria-busy={submitting}
      >
        {step.kind === 'confirm' && (
          <ConfirmStep
            name={name}
            branch={branch}
            primaryName={primaryName}
            path={path}
            copied={copied}
            onCopy={copyPath}
            dirtyVariant={dirtyVariant}
            status={worktree.worktree_status}
            cancelRef={cancelRef}
            onCancel={handleCancel}
            onConfirm={() => void submit(false)}
          />
        )}

        {step.kind === 'submitting' && (
          <>
            <div role='status' aria-live='polite' className={style.contextLine}>
              {t(`${REMOVE}submitting`)}
            </div>
            <div className={style.footer}>
              <Button data-testid='worktree-remove-cancel' disabled>
                {t('common.cancel')}
              </Button>
              <Button type='primary' status='danger' loading disabled>
                {t(`${REMOVE}confirm`)}
              </Button>
            </div>
          </>
        )}

        {step.kind === 'force-confirm' && (
          <>
            <div
              ref={errorRef}
              tabIndex={-1}
              role='alert'
              aria-live='assertive'
              className={`${style.feedback} ${style.error}`}
            >
              <Caution theme='outline' size='14' aria-hidden='true' />
              <span>{t(`${REMOVE}forceWarning`)}</span>
            </div>
            <div className={style.contextLine}>{t(`${REMOVE}forceIntro`, { name })}</div>
            {path && (
              <div className={style.detailBlock}>
                <span className={style.detailLabel}>{t(`${REMOVE}pathLabel`)}</span>
                <span className={style.detailValue}>{path}</span>
              </div>
            )}
            {branch && <span className={style.branchKept}>{t(`${REMOVE}branchKept`, { branch })}</span>}
            <div className={style.footer}>
              <Button
                ref={backRef}
                data-testid='worktree-remove-force-back'
                onClick={() => setStep({ kind: 'error', errorKind: 'dirty', detail: step.detail, counts: step.counts })}
              >
                {t(`${REMOVE}forceBack`)}
              </Button>
              <Button
                type='primary'
                status='danger'
                data-testid='worktree-remove-force-confirm'
                onClick={() => void submit(true)}
              >
                {t(`${REMOVE}forceConfirm`)}
              </Button>
            </div>
          </>
        )}

        {step.kind === 'done' && (
          <>
            <div role='status' className={`${style.feedback} ${style.success}`}>
              <CheckOne theme='outline' size='14' aria-hidden='true' />
              <span>
                {branch ? t(`${REMOVE}doneBody`, { name, branch }) : t(`${REMOVE}doneBodyNoBranch`, { name })}
              </span>
            </div>
            <div className={style.footer}>
              <Button ref={doneRef} type='primary' data-testid='worktree-remove-done' onClick={onCancel}>
                {t(`${REMOVE}done`)}
              </Button>
            </div>
          </>
        )}

        {step.kind === 'error' && (
          <ErrorStep
            step={step}
            path={path}
            copied={copied}
            onCopy={copyPath}
            supportsForce={supportsForce}
            countSentence={countSentence}
            cancelRef={cancelRef}
            closeRef={closeRef}
            errorRef={errorRef}
            onCancel={handleCancel}
            onRefreshClose={handleRefreshClose}
            onRetry={() => void submit(lastForceRef.current)}
            onForce={() => setStep({ kind: 'force-confirm', detail: step.detail, counts: step.counts })}
          />
        )}
      </div>
    </Modal>
  );
};

const PathRow: React.FC<{
  path?: string;
  copied: boolean;
  onCopy: () => void;
  label: string;
  copyLabel: string;
}> = ({ path, copied, onCopy, label, copyLabel }) => (
  <>
    <span className={style.detailGridLabel}>{label}</span>
    {path ? (
      <>
        <span className={style.detailValue}>{path}</span>
        <Tooltip content={copied ? undefined : copyLabel} mini>
          <Button
            className={style.copyButton}
            type='text'
            size='mini'
            data-testid='worktree-remove-copy'
            aria-label={copyLabel}
            icon={copied ? <CheckOne theme='outline' size='12' /> : <Copy theme='outline' size='12' />}
            onClick={onCopy}
          />
        </Tooltip>
      </>
    ) : (
      <>
        <span className={style.detailPlaceholder}>—</span>
        <span />
      </>
    )}
  </>
);

const ConfirmStep: React.FC<{
  name: string;
  branch?: string;
  primaryName?: string;
  path?: string;
  copied: boolean;
  onCopy: () => void;
  dirtyVariant: ReturnType<typeof dirtyVariantOf>;
  status?: ScmRepository['worktree_status'];
  cancelRef: React.RefObject<HTMLButtonElement | null>;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({ name, branch, primaryName, path, copied, onCopy, dirtyVariant, status, cancelRef, onCancel, onConfirm }) => {
  const { t } = useTranslation();
  const modified = status?.modified ?? 0;
  const untracked = status?.untracked ?? 0;
  return (
    <>
      <div className={style.contextLine}>{t(`${REMOVE}intro`, { name })}</div>
      <div className={style.detailBlock}>
        <div className={style.detailGrid}>
          <PathRow
            path={path}
            copied={copied}
            onCopy={onCopy}
            label={t(`${REMOVE}pathLabel`)}
            copyLabel={t(`${REMOVE}copyPath`)}
          />
          <span className={style.detailGridLabel}>{t(`${REMOVE}branchLabel`)}</span>
          <span className={style.detailValue}>{branch ?? '—'}</span>
          <span />
          <span className={style.detailGridLabel}>{t(`${REMOVE}repoLabel`)}</span>
          <span className={style.detailValue}>{primaryName ?? '—'}</span>
          <span />
        </div>
      </div>

      {dirtyVariant === 'clean' ? (
        <span className={style.hintLine}>{t(`${REMOVE}cleanHint`)}</span>
      ) : dirtyVariant === 'both' ? (
        <div className={`${style.feedback} ${style.warning}`} data-testid='worktree-remove-warning'>
          <Caution theme='outline' size='14' aria-hidden='true' />
          <span>{t(`${REMOVE}warningDirtyBoth`, { modified, untracked })}</span>
        </div>
      ) : dirtyVariant === 'modified' ? (
        <div className={`${style.feedback} ${style.warning}`} data-testid='worktree-remove-warning'>
          <Caution theme='outline' size='14' aria-hidden='true' />
          <span>{t(`${REMOVE}warningDirtyModified`, { count: modified })}</span>
        </div>
      ) : dirtyVariant === 'untracked' ? (
        <div className={`${style.feedback} ${style.warning}`} data-testid='worktree-remove-warning'>
          <Caution theme='outline' size='14' aria-hidden='true' />
          <span>{t(`${REMOVE}warningDirtyUntracked`, { count: untracked })}</span>
        </div>
      ) : (
        <div className={`${style.feedback} ${style.warning}`} data-testid='worktree-remove-warning'>
          <Caution theme='outline' size='14' aria-hidden='true' />
          <span>{t(`${REMOVE}warningGeneric`)}</span>
        </div>
      )}

      {branch && <span className={style.branchKept}>{t(`${REMOVE}branchKept`, { branch })}</span>}

      <div className={style.footer}>
        <Button ref={cancelRef} data-testid='worktree-remove-cancel' onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <Button type='primary' status='danger' data-testid='worktree-remove-confirm' onClick={onConfirm}>
          {t(`${REMOVE}confirm`)}
        </Button>
      </div>
    </>
  );
};

const ErrorStep: React.FC<{
  step: Extract<RemoveStep, { kind: 'error' }>;
  path?: string;
  copied: boolean;
  onCopy: () => void;
  supportsForce: boolean;
  countSentence: (counts?: { modified?: number; untracked?: number }) => string | undefined;
  cancelRef: React.RefObject<HTMLButtonElement | null>;
  closeRef: React.RefObject<HTMLButtonElement | null>;
  errorRef: React.RefObject<HTMLDivElement | null>;
  onCancel: () => void;
  onRefreshClose: () => void;
  onRetry: () => void;
  onForce: () => void;
}> = ({
  step,
  path,
  copied,
  onCopy,
  supportsForce,
  countSentence,
  cancelRef,
  closeRef,
  errorRef,
  onCancel,
  onRefreshClose,
  onRetry,
  onForce,
}) => {
  const { t } = useTranslation();
  const { errorKind } = step;
  const messageOf = (): { tone: 'error' | 'warning'; text: string } => {
    switch (errorKind) {
      case 'dirty':
        return { tone: 'error', text: t(`${REMOVE}errDirty`) };
      case 'in-use':
        return { tone: 'error', text: t(`${REMOVE}errInUse`) };
      case 'primary':
        return { tone: 'error', text: t(`${REMOVE}errPrimary`) };
      case 'not-found':
        return { tone: 'warning', text: t(`${REMOVE}errNotFound`) };
      case 'unsupported':
        return { tone: 'error', text: t(`${REMOVE}errUnsupported`) };
      case 'unknown-not-sent':
        return { tone: 'error', text: t(`${REMOVE}errNotSent`) };
      case 'unknown-no-answer':
        return { tone: 'warning', text: t(`${REMOVE}errUnknown`) };
      case 'retryable':
      case 'failed':
      default:
        return { tone: 'error', text: t(`${REMOVE}errFailed`) };
    }
  };
  const message = messageOf();
  const countsText = countSentence(step.counts);

  if (errorKind === 'dirty') {
    return (
      <>
        <div
          ref={errorRef}
          tabIndex={-1}
          role='alert'
          aria-live='assertive'
          data-testid='worktree-remove-error'
          className={`${style.feedback} ${style.error}`}
        >
          <Caution theme='outline' size='14' aria-hidden='true' />
          <div className={style.feedbackBody}>
            <span>{message.text}</span>
            {countsText && <span className={style.feedbackDetail}>{countsText}</span>}
            {step.detail && <span className={style.feedbackDetail}>{step.detail}</span>}
          </div>
        </div>
        <span className={style.hintLine}>{t(`${REMOVE}forceHint`)}</span>
        {path && (
          <div className={style.detailBlock}>
            <div className={style.detailGrid}>
              <PathRow
                path={path}
                copied={copied}
                onCopy={onCopy}
                label={t(`${REMOVE}pathLabel`)}
                copyLabel={t(`${REMOVE}copyPath`)}
              />
            </div>
          </div>
        )}
        <div className={style.footer}>
          <Button ref={cancelRef} data-testid='worktree-remove-cancel' onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          {supportsForce && (
            <Button status='danger' data-testid='worktree-remove-force' onClick={onForce}>
              {t(`${REMOVE}force`)}
            </Button>
          )}
        </div>
      </>
    );
  }

  if (errorKind === 'unknown-no-answer') {
    return (
      <>
        <div
          ref={errorRef}
          tabIndex={-1}
          role='alert'
          aria-live='assertive'
          data-testid='worktree-remove-error'
          className={`${style.feedback} ${style.warning}`}
        >
          <Caution theme='outline' size='14' aria-hidden='true' />
          <span>{message.text}</span>
        </div>
        <div className={style.footer}>
          <Button ref={closeRef} type='primary' data-testid='worktree-remove-refresh-close' onClick={onRefreshClose}>
            {t(`${REMOVE}refreshAndClose`)}
          </Button>
        </div>
      </>
    );
  }

  if (errorKind === 'retryable' || errorKind === 'unknown-not-sent' || (errorKind === 'failed' && step.retryable)) {
    return (
      <>
        <div
          ref={errorRef}
          tabIndex={-1}
          role='alert'
          aria-live='assertive'
          data-testid='worktree-remove-error'
          className={`${style.feedback} ${style.error}`}
        >
          <Caution theme='outline' size='14' aria-hidden='true' />
          <div className={style.feedbackBody}>
            <span>{message.text}</span>
            {step.detail && <span className={style.feedbackDetail}>{step.detail}</span>}
          </div>
        </div>
        <div className={style.footer}>
          <Button ref={cancelRef} data-testid='worktree-remove-cancel' onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <Button ref={closeRef} data-testid='worktree-remove-retry' onClick={onRetry}>
            {t('common.retry')}
          </Button>
        </div>
      </>
    );
  }

  // in-use / primary / not-found / unsupported / non-retryable unknown failure
  return (
    <>
      <div
        ref={errorRef}
        tabIndex={-1}
        role='alert'
        aria-live='assertive'
        data-testid='worktree-remove-error'
        className={`${style.feedback} ${message.tone === 'warning' ? style.warning : style.error}`}
      >
        <Caution theme='outline' size='14' aria-hidden='true' />
        <div className={style.feedbackBody}>
          <span>{message.text}</span>
          {step.detail && <span className={style.feedbackDetail}>{step.detail}</span>}
        </div>
      </div>
      {/* in-use / primary / not-found / unsupported / non-retryable failure: close only */}
      <div className={style.footer}>
        {path && (
          <span className={style.footerNote}>
            <bdi dir='ltr'>{path}</bdi>
          </span>
        )}
        <Button
          ref={closeRef}
          type='primary'
          data-testid='worktree-remove-close'
          onClick={errorKind === 'not-found' ? onRefreshClose : onCancel}
        >
          {t('common.close')}
        </Button>
      </div>
    </>
  );
};

export default RemoveWorktreeModal;
