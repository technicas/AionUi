/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { shouldClipExcerpt } from '@/common/chat/subagent';
import { Button } from '@arco-design/web-react';
import { CheckOne, Copy } from '@icon-park/react';
import React, { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './TurnActivity.module.css';

const COPY_RESET_MS = 1600;

const copyTextToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the execCommand fallback.
  }
  try {
    if (typeof document !== 'undefined' && typeof document.execCommand === 'function') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    }
  } catch {
    // Ignore; button stays in its idle state.
  }
  return false;
};

type SubagentExcerptProps = {
  kind: 'result' | 'error';
  text: string;
  name: string;
};

/** Result/error excerpt block: plain text, visual fold, copy full text. */
const SubagentExcerpt: React.FC<SubagentExcerptProps> = ({ kind, text, name }) => {
  const { t } = useTranslation();
  const reactId = useId();
  const clipId = `subagent-excerpt-${reactId.replace(/[^\w-]/g, '')}`;
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  const isError = kind === 'error';
  const label = isError
    ? t('conversation.turnActivity.subagentError', { defaultValue: 'Error' })
    : t('conversation.turnActivity.subagentResult', { defaultValue: 'Result' });
  const copyIdleLabel = isError
    ? t('conversation.turnActivity.subagentCopyError', { defaultValue: 'Copy error' })
    : t('conversation.turnActivity.subagentCopyResult', { defaultValue: 'Copy result' });
  const copyLabel = copied ? t('conversation.turnActivity.copied', { defaultValue: 'Copied' }) : copyIdleLabel;
  const clip = shouldClipExcerpt(text);

  const handleCopy = () => {
    void copyTextToClipboard(text).then((ok) => {
      if (!ok) return;
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), COPY_RESET_MS);
    });
  };

  const body = <p className={styles.subagentExcerptText}>{text}</p>;

  return (
    <section
      className={styles.subagentExcerpt}
      data-kind={kind}
      data-testid='subagent-excerpt'
      role='region'
      aria-label={`${name} · ${label}`}
    >
      <div className={styles.subagentExcerptHead}>
        <span className={styles.subagentExcerptLabel}>{label}</span>
        <Button
          size='mini'
          type='text'
          className={styles.copy}
          onClick={handleCopy}
          data-testid='subagent-excerpt-copy'
          data-copied={copied ? 'true' : 'false'}
          aria-label={copyLabel}
        >
          {copied ? (
            <CheckOne size={12} theme='outline' strokeWidth={4} aria-hidden='true' />
          ) : (
            <Copy size={12} theme='outline' strokeWidth={4} aria-hidden='true' />
          )}
          <span>{copyLabel}</span>
        </Button>
      </div>
      {clip ? (
        <>
          <div id={clipId} className={`${styles.clip} ${open ? styles.clipOpen : ''}`}>
            {body}
          </div>
          <Button
            size='mini'
            type='text'
            className={styles.more}
            aria-expanded={open}
            aria-controls={clipId}
            onClick={() => setOpen((value) => !value)}
            data-testid='subagent-excerpt-more'
          >
            {open
              ? t('common.collapse', { defaultValue: 'Collapse' })
              : t('conversation.turnActivity.expandAll', { defaultValue: 'Show all' })}
          </Button>
        </>
      ) : (
        body
      )}
    </section>
  );
};

export default React.memo(SubagentExcerpt);
