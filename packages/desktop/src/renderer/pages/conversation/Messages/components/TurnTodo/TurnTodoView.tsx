/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  defaultTodoExpanded,
  summarizeTodo,
  todoStatusKey,
  todoTone,
  todoToMarkdown,
  type TodoEntryView,
  type TodoStatus,
} from '@/common/chat/todo';
import { copyText } from '@/renderer/utils/ui/clipboard';
import { CheckOne, Checklist, Close, Copy, Right } from '@icon-park/react';
import React, { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TurnActivityScrollAnchorContext } from '../TurnActivity/TurnActivityScrollAnchorContext';
import { setTodoCardVisibility, setTodoExpandedOverride, useTodoExpandedState } from './todoStores';
import styles from './TurnTodo.module.css';

export type TurnTodoVariant = 'card' | 'bar';

export type TurnTodoViewProps = {
  entries: TodoEntryView[];
  running: boolean;
  variant: TurnTodoVariant;
  uid: string;
  expanded?: boolean;
  onExpandedChange?: (uid: string, open: boolean) => void;
};

const COPY_RESET_MS = 1600;
const SCROLL_ITEM_THRESHOLD = 8;

const TodoItemMark: React.FC<{ status: TodoStatus }> = ({ status }) => {
  switch (status) {
    case 'completed':
      return (
        <span className={styles.mkDone}>
          <CheckOne size={15} theme='filled' strokeWidth={3} />
        </span>
      );
    case 'in_progress':
      return (
        <span className={styles.mkRing}>
          <span className={styles.mkDot} />
        </span>
      );
    case 'failed':
      return (
        <span className={styles.mkFailed}>
          <Close size={11} theme='outline' strokeWidth={3} />
        </span>
      );
    case 'cancelled':
      return <span className={styles.mkCancelled} />;
    case 'skipped':
      return <span className={styles.mkSkipped} />;
    case 'pending':
    default:
      return <span className={styles.mkPending} />;
  }
};

const TurnTodoView: React.FC<TurnTodoViewProps> = ({
  entries,
  running,
  variant,
  uid,
  expanded: expandedProp,
  onExpandedChange,
}) => {
  const { t } = useTranslation();
  const reactId = useId();
  const baseId = `turn-todo-${reactId.replace(/[^\w-]/g, '')}`;
  const listId = `${baseId}-list`;
  const rootRef = useRef<HTMLElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLLIElement | null>(null);
  const copyResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copied, setCopied] = useState(false);
  const outerAnchorCapture = useContext(TurnActivityScrollAnchorContext);

  const progress = useMemo(() => summarizeTodo(entries), [entries]);
  const tone = todoTone(progress, running);
  const defaultExpanded = defaultTodoExpanded(entries, running);
  const storedExpanded = useTodoExpandedState(uid, defaultExpanded);
  const controlled = expandedProp !== undefined;
  const expanded = controlled ? expandedProp : storedExpanded;

  const title = t('conversation.todo.title', { defaultValue: 'Task list' });
  const progressText = t('conversation.planBar.progress', { completed: progress.completed, total: progress.total });
  const progressLabel = t('conversation.todo.progressLabel', {
    completed: progress.completed,
    total: progress.total,
  });
  const activeEntry = entries.find((entry) => entry.status === 'in_progress');
  const activeText = activeEntry ? (activeEntry.activeText ?? activeEntry.text) : undefined;
  const nowLabel = activeText ? t('conversation.todo.now', { content: activeText }) : undefined;
  const failedLabel =
    progress.failed > 0 ? t('conversation.turnActivity.failedCount', { count: progress.failed }) : undefined;

  // Register the in-stream card's visibility for the mirror bar (cards only).
  useEffect(() => {
    if (variant !== 'card') return;
    const element = rootRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === 'undefined') {
      setTodoCardVisibility(uid, false);
      return;
    }
    const root = element.closest('[data-testid="message-list-scroller"]');
    const observer = new IntersectionObserver(
      (observerEntries) => {
        const entry = observerEntries[observerEntries.length - 1];
        if (entry) setTodoCardVisibility(uid, entry.isIntersecting);
      },
      { threshold: 0.01, root }
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      setTodoCardVisibility(uid, false);
    };
  }, [uid, variant]);

  // Bring the first in-progress item into view when the active item changes or
  // the list expands. Manual scrolling is never fought: only `nearest` alignment.
  useEffect(() => {
    if (!expanded) return;
    const container = scrollRef.current;
    const item = activeItemRef.current;
    if (!container || !item) return;
    const containerRect = container.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    if (itemRect.top < containerRect.top) {
      container.scrollTop -= containerRect.top - itemRect.top;
    } else if (itemRect.bottom > containerRect.bottom) {
      container.scrollTop += itemRect.bottom - containerRect.bottom;
    }
  }, [expanded, activeEntry?.id, activeEntry?.status, entries.length]);

  useEffect(
    () => () => {
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
    },
    []
  );

  const handleToggle = useCallback(
    (trigger: HTMLElement | null) => {
      outerAnchorCapture?.(trigger);
      const next = !expanded;
      if (controlled) {
        onExpandedChange?.(uid, next);
        return;
      }
      setTodoExpandedOverride(uid, next);
      onExpandedChange?.(uid, next);
    },
    [controlled, expanded, onExpandedChange, outerAnchorCapture, uid]
  );

  const handleCopy = useCallback(() => {
    const markdown = todoToMarkdown(entries, t);
    void copyText(markdown)
      .then(() => {
        setCopied(true);
        if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
        copyResetTimerRef.current = setTimeout(() => {
          setCopied(false);
          copyResetTimerRef.current = null;
        }, COPY_RESET_MS);
      })
      .catch(() => {
        // Clipboard unavailable: leave the button in its idle state.
      });
  }, [entries, t]);

  if (entries.length === 0) return null;

  const scrollable = progress.total > SCROLL_ITEM_THRESHOLD || variant === 'bar';
  const meterTotal = progress.total || 1;
  const meterSegments: Array<{ key: string; className: string; count: number }> = [
    { key: 'completed', className: styles.mDone, count: progress.completed },
    { key: 'in_progress', className: styles.mActive, count: progress.in_progress },
    { key: 'failed', className: styles.mFailed, count: progress.failed },
  ];
  const idleCount = Math.max(0, progress.total - progress.completed - progress.in_progress - progress.failed);

  const rows = entries.map((entry, index) => {
    const status = entry.status;
    const showTag = status === 'in_progress' || status === 'failed' || status === 'cancelled' || status === 'skipped';
    const showSr = status === 'pending' || status === 'completed';
    const isActive = status === 'in_progress';
    const isFirstActive = isActive && activeEntry === entry;
    const statusLabel = t(todoStatusKey(status), { defaultValue: status });
    return (
      <li
        key={`${entry.id}:${index}`}
        className={styles.item}
        data-state={status}
        data-testid='turn-todo-item'
        aria-current={isActive ? 'step' : undefined}
        ref={isFirstActive ? activeItemRef : undefined}
      >
        <span className={styles.itemMark} aria-hidden='true'>
          <TodoItemMark status={status} />
        </span>
        <span className={styles.itemText} title={entry.text}>
          {entry.text}
        </span>
        {showSr && <span className={styles.srOnly}>{statusLabel}</span>}
        {showTag && (
          <span className={styles.tag} data-state={status} data-testid='turn-todo-tag'>
            {statusLabel}
          </span>
        )}
      </li>
    );
  });

  const copyLabel = copied ? t('conversation.turnActivity.copied') : t('conversation.todo.copy');

  return (
    <section
      ref={rootRef}
      className={styles.todo}
      data-variant={variant}
      data-expanded={expanded ? 'true' : 'false'}
      data-tone={tone}
      data-uid={uid}
      data-testid='turn-todo'
      role='region'
      aria-label={title}
    >
      <div className={styles.head}>
        <button
          type='button'
          className={styles.toggle}
          onClick={(event) => handleToggle(event.currentTarget)}
          aria-expanded={expanded}
          aria-controls={listId}
          aria-label={expanded ? t('conversation.todo.collapse') : t('conversation.todo.expand')}
          data-testid='turn-todo-toggle'
        >
          <span className={styles.mark} aria-hidden='true'>
            <Checklist size={16} theme='outline' strokeWidth={4} />
          </span>
          <span className={styles.title}>{title}</span>
          <span className={styles.pill} data-testid='turn-todo-progress' aria-hidden='true'>
            {progressText}
          </span>
          {failedLabel && (
            <span className={styles.badge} data-tone='danger' data-testid='turn-todo-failed' aria-hidden='true'>
              {failedLabel}
            </span>
          )}
          {running && nowLabel && (
            <span className={styles.now} data-testid='turn-todo-now'>
              {nowLabel}
            </span>
          )}
          <span className={styles.chev} aria-hidden='true'>
            <Right size={16} theme='outline' strokeWidth={4} />
          </span>
        </button>
        <button
          type='button'
          className={styles.copy}
          data-copied={copied ? 'true' : 'false'}
          aria-label={copyLabel}
          title={copyLabel}
          onClick={handleCopy}
          data-testid='turn-todo-copy'
        >
          {copied ? (
            <CheckOne size={12} theme='outline' strokeWidth={4} />
          ) : (
            <Copy size={12} theme='outline' strokeWidth={4} />
          )}
        </button>
      </div>
      <div
        className={styles.meter}
        role='progressbar'
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.completed}
        aria-valuetext={progressLabel}
        data-testid='turn-todo-meter'
      >
        {meterSegments.map((segment) =>
          segment.count > 0 ? (
            <span
              key={segment.key}
              className={segment.className}
              style={{ width: `${((segment.count / meterTotal) * 100).toFixed(4)}%` }}
            />
          ) : null
        )}
        {idleCount > 0 && (
          <span className={styles.mIdle} style={{ width: `${((idleCount / meterTotal) * 100).toFixed(4)}%` }} />
        )}
      </div>
      <div id={listId} data-testid='turn-todo-list-wrap' hidden={!expanded}>
        <div
          ref={scrollable ? scrollRef : undefined}
          className={scrollable ? styles.scroll : undefined}
          data-testid={scrollable ? 'turn-todo-scroll' : undefined}
        >
          <ol className={styles.list} data-testid='turn-todo-list' aria-label={title}>
            {rows}
          </ol>
        </div>
      </div>
      {variant === 'card' && (
        <span className={styles.srOnly} aria-live='polite' aria-atomic='true' data-testid='turn-todo-live'>
          {progressLabel}
        </span>
      )}
    </section>
  );
};

export default React.memo(TurnTodoView);
