/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { TurnActivityBlock } from '@/common/chat/turnActivity';
import { Button } from '@arco-design/web-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './TurnActivity.module.css';

/** Structural message subset; accepts renderer TMessage rows and database rows. */
export type TurnActivityMessageLike = {
  id?: unknown;
  type?: unknown;
  content?: unknown;
  msg_id?: unknown;
};

type TurnActivityRowDetailProps = {
  id: string;
  block: TurnActivityBlock;
  messages?: ReadonlyArray<TurnActivityMessageLike>;
  conversationId?: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

const safeJson = (value: unknown): string | undefined => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string') return value.length > 0 ? value : undefined;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return undefined;
  }
};

const getMessageCallIds = (message: TurnActivityMessageLike): string[] => {
  const ids: string[] = [];
  const content = message.content;
  if (Array.isArray(content)) {
    for (const item of content) {
      if (isRecord(item)) {
        const itemCallId = asString(item.call_id);
        if (itemCallId) ids.push(itemCallId);
      }
    }
    return ids;
  }
  if (!isRecord(content)) return ids;
  const callId = asString(content.call_id);
  if (callId) ids.push(callId);
  const update = isRecord(content.update) ? content.update : undefined;
  const updateCallId = update ? asString(update.tool_call_id) : undefined;
  if (updateCallId) ids.push(updateCallId);
  return ids;
};

export const findDetailMessage = (
  block: TurnActivityBlock,
  messages?: ReadonlyArray<TurnActivityMessageLike>
): TurnActivityMessageLike | undefined => {
  if (!messages || messages.length === 0) return undefined;
  const refMessageId = block.detail_ref?.message_id;
  const refCallId = block.detail_ref?.call_id;
  for (const message of messages) {
    const id = asString(message.id);
    if (id && (id === refMessageId || id === refCallId || id === block.id)) {
      return message;
    }
    const callIds = getMessageCallIds(message);
    if (callIds.length > 0) {
      if (refCallId && callIds.includes(refCallId)) return message;
      if (id && callIds.includes(id)) return message;
      if (block.kind === 'tool_call' || block.kind === 'tool_group') {
        if (callIds.includes(block.id)) return message;
      }
    }
  }
  return undefined;
};

const contentText = (content: unknown): string | undefined => {
  if (!isRecord(content)) return undefined;
  return asString(content.content) ?? asString(content.text);
};

const describeMessage = (
  block: TurnActivityBlock,
  message: TurnActivityMessageLike,
  t: (key: string, options?: { defaultValue?: string }) => string
): string | undefined => {
  const type = asString(message.type);
  const content = message.content;

  if (type === 'thinking') {
    return contentText(content) ?? block.description ?? block.title_text;
  }

  if (type === 'text') {
    return contentText(content) ?? block.description ?? block.title_text;
  }

  if (type === 'tool_group' && Array.isArray(content)) {
    const lines: string[] = [];
    for (const item of content) {
      if (!isRecord(item)) continue;
      const name =
        asString(item.name) ??
        asString(item.call_id) ??
        t('conversation.turnActivity.toolCall', { defaultValue: 'Tool call' });
      const status = asString(item.status);
      const input = safeJson(item.input ?? item.args);
      const output = safeJson(item.result_display ?? item.output ?? item.result);
      const head = status ? `${name} · ${status}` : name;
      lines.push(head);
      if (input) lines.push(`  ${t('conversation.toolSteps.input', { defaultValue: 'Input' })}: ${input}`);
      if (output) lines.push(`  ${t('conversation.toolSteps.output', { defaultValue: 'Output' })}: ${output}`);
    }
    return lines.length > 0 ? lines.join('\n') : (block.description ?? block.title_text);
  }

  if (type === 'tool_call' || type === 'acp_tool_call') {
    if (!isRecord(content)) return block.description ?? block.title_text;
    const update = isRecord(content.update) ? content.update : undefined;
    const name =
      asString(content.name) ??
      asString(update?.title) ??
      block.raw_name ??
      t('conversation.turnActivity.toolCall', { defaultValue: 'Tool call' });
    const status = asString(content.status) ?? asString(update?.status);
    const input = safeJson(content.input ?? content.args ?? update?.rawInput);
    const output = safeJson(content.result_display ?? content.output ?? content.result ?? update?.content);
    const lines = [status ? `${name} · ${status}` : name];
    if (input) lines.push(`${t('conversation.toolSteps.input', { defaultValue: 'Input' })}: ${input}`);
    if (output) lines.push(`${t('conversation.toolSteps.output', { defaultValue: 'Output' })}: ${output}`);
    return lines.join('\n');
  }

  return contentText(content) ?? block.description ?? block.title_text;
};

const fallbackText = (
  block: TurnActivityBlock,
  t: (key: string, options?: { defaultValue?: string }) => string
): string | undefined => {
  if (block.description) return block.description;
  if (block.kind === 'thinking' || block.kind === 'text_note' || block.kind === 'error' || block.kind === 'status') {
    return block.title_text ?? block.description;
  }
  if (block.children && block.children.length > 0) {
    return block.children.map((child) => child.title_text ?? child.raw_name ?? child.kind).join('\n');
  }
  if (block.progress) {
    const parts: string[] = [];
    if (typeof block.progress.done === 'number' || typeof block.progress.total === 'number') {
      parts.push(`${block.progress.done ?? 0}/${block.progress.total ?? 0}`);
    }
    if (typeof block.progress.failed === 'number' && block.progress.failed > 0) {
      parts.push(t('conversation.turnActivity.failed', { defaultValue: 'Failed' }) + `: ${block.progress.failed}`);
    }
    if (parts.length > 0) return parts.join(' · ');
  }
  return block.title_text;
};

const TurnActivityRowDetail: React.FC<TurnActivityRowDetailProps> = ({ id, block, messages, conversationId }) => {
  const { t } = useTranslation();
  const localMessage = useMemo(() => findDetailMessage(block, messages), [block, messages]);
  const [fetchedMessage, setFetchedMessage] = useState<TurnActivityMessageLike | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const refMessageId = block.detail_ref?.message_id;
  const canFetch = !localMessage && !fetchedMessage && Boolean(refMessageId) && Boolean(conversationId);

  useEffect(() => {
    if (!canFetch || !refMessageId || !conversationId) return;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    void ipcBridge.database.getConversationMessage
      .invoke({ conversation_id: conversationId, message_id: refMessageId })
      .then((message) => {
        if (cancelled) return;
        setFetchedMessage((message as TurnActivityMessageLike | undefined) ?? null);
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canFetch, conversationId, refMessageId, retryKey]);

  const message = localMessage ?? fetchedMessage ?? undefined;
  let text: string | undefined;
  if (message) {
    text = describeMessage(block, message, t) ?? fallbackText(block, t);
  } else if (!loading && !failed) {
    text = fallbackText(block, t);
  }

  return (
    <div
      id={id}
      className={`${styles.detail} ${failed && !text ? styles.detailError : ''}`}
      data-testid='turn-activity-row-detail'
      data-state={loading ? 'loading' : failed && !text ? 'error' : 'ready'}
      role='region'
      aria-label={block.title_text ?? block.kind}
    >
      {loading && !text && (
        <span data-testid='turn-activity-detail-loading'>
          {t('conversation.turnActivity.loadingDetails', { defaultValue: 'Loading details…' })}
        </span>
      )}
      {!loading && failed && !text && (
        <span className='inline-flex items-center gap-8px'>
          <span>{t('conversation.turnActivity.loadDetailsFailed', { defaultValue: 'Failed to load details' })}</span>
          <Button
            size='mini'
            type='text'
            onClick={() => {
              setFailed(false);
              setRetryKey((value) => value + 1);
            }}
            data-testid='turn-activity-detail-retry'
          >
            {t('conversation.turnActivity.retry', { defaultValue: 'Retry' })}
          </Button>
        </span>
      )}
      {!loading && text && <span data-testid='turn-activity-detail-text'>{text}</span>}
      {!loading && !failed && !text && (
        <span data-testid='turn-activity-detail-empty'>
          {t('conversation.turnActivity.noDetails', { defaultValue: 'No details available' })}
        </span>
      )}
    </div>
  );
};

export default React.memo(TurnActivityRowDetail);
