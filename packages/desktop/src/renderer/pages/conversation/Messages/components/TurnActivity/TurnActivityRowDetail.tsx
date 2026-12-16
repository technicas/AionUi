/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { TFunction } from 'i18next';
import type { ActivityProgress, TurnActivityBlock } from '@/common/chat/turnActivity';
import { formatElapsedDuration } from '@/common/chat/turnActivity';
import { normalizeToolMessages, type ToolMessage } from '@/common/chat/normalizeToolCall';
import LocalImageView from '@/renderer/components/media/LocalImageView';
import { useConversationContextSafe } from '@/renderer/hooks/context/ConversationContext';
import { useOptionalLocalFilePreview } from '@/renderer/pages/conversation/Preview/hooks/useLocalFilePreview';
import ToolOutputText from '../ToolOutputText';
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

const messageMatchesBlockKind = (block: TurnActivityBlock, message: TurnActivityMessageLike): boolean => {
  const type = asString(message.type);
  if (!type) return true;
  switch (block.kind) {
    case 'thinking':
      return type === 'thinking';
    case 'text_note':
      return type === 'text';
    case 'task_plan':
      return type === 'plan';
    case 'tool_call':
    case 'tool_group':
      return type === 'tool_call' || type === 'tool_group' || type === 'acp_tool_call';
    case 'permission':
      return type === 'permission' || type === 'acp_permission' || type === 'ask';
    default:
      return true;
  }
};

export const findDetailMessage = (
  block: TurnActivityBlock,
  messages?: ReadonlyArray<TurnActivityMessageLike>
): TurnActivityMessageLike | undefined => {
  if (!messages || messages.length === 0) return undefined;
  const refMessageId = asString(block.detail_ref?.message_id);
  const refCallId = asString(block.detail_ref?.call_id);
  const blockId = asString(block.id);
  const isToolBlock = block.kind === 'tool_call' || block.kind === 'tool_group';

  // `detail_ref.message_id` is the persisted row id for restored history and the
  // relay-minted segment id for live rows (`msg_id` on UUID-keyed live frames).
  if (refMessageId) {
    const byId = messages.find((message) => asString(message.id) === refMessageId);
    if (byId) return byId;
    const byMsgId = messages.find(
      (message) => asString(message.msg_id) === refMessageId && messageMatchesBlockKind(block, message)
    );
    if (byMsgId) return byMsgId;
  }

  // Tool detail refs carry the call id: match DB rows (`id = call_id`), live
  // frames (`content.call_id` / tool_group entries / ACP update.tool_call_id).
  if (refCallId) {
    const byCallId = messages.find((message) => {
      if (asString(message.id) === refCallId || asString(message.msg_id) === refCallId) return true;
      return getMessageCallIds(message).includes(refCallId);
    });
    if (byCallId) return byCallId;
  }

  // Legacy fallback: tool blocks may carry the call id only as their block id.
  if (isToolBlock && blockId) {
    const byBlockId = messages.find((message) => {
      if (asString(message.id) === blockId || asString(message.msg_id) === blockId) return true;
      return getMessageCallIds(message).includes(blockId);
    });
    if (byBlockId) return byBlockId;
  }

  return undefined;
};

const phaseKey = (phase: { index?: number; title?: string }): string => `${phase.index ?? ''}:${phase.title ?? ''}`;

/** Render REQ-035 structured progress fields (phases/agents/tokens/phase) as detail lines. */
export const describeProgress = (progress: ActivityProgress | undefined, t: TFunction): string[] => {
  if (!progress) return [];
  const lines: string[] = [];
  if (progress.description) lines.push(progress.description);
  if (progress.agent_label) lines.push(progress.agent_label);
  const listedPhaseKeys = new Set((progress.phases ?? []).map(phaseKey));
  if (progress.phase?.title && !listedPhaseKeys.has(phaseKey(progress.phase))) {
    lines.push(progress.phase.title);
  }
  if (typeof progress.tokens === 'number' && Number.isFinite(progress.tokens)) {
    lines.push(
      t('conversation.turnActivity.tokens', { count: progress.tokens, defaultValue: `${progress.tokens} tokens` })
    );
  }
  if (typeof progress.agents_count === 'number' && Number.isFinite(progress.agents_count)) {
    lines.push(
      t('conversation.turnActivity.agentsCount', {
        count: progress.agents_count,
        defaultValue: `${progress.agents_count} agents`,
      })
    );
  }
  if (typeof progress.elapsed_ms === 'number' && Number.isFinite(progress.elapsed_ms)) {
    lines.push(formatElapsedDuration(progress.elapsed_ms, t));
  }
  for (const phase of progress.phases ?? []) {
    const ratio =
      typeof phase.done === 'number' || typeof phase.known === 'number'
        ? ` ${phase.done ?? 0}/${phase.known ?? 0}`
        : '';
    const label = phase.title ?? (typeof phase.index === 'number' ? `P${phase.index}` : '');
    if (label) lines.push(`${label}${ratio}`);
  }
  for (const agent of progress.agents ?? []) {
    const bits: string[] = [];
    const label = agent.label ?? agent.model;
    if (label) bits.push(label);
    if (typeof agent.tokens === 'number') bits.push(String(agent.tokens));
    if (agent.phase_title) bits.push(agent.phase_title);
    if (bits.length > 0) lines.push(bits.join(' · '));
  }
  if (typeof progress.done === 'number' || typeof progress.total === 'number') {
    lines.push(`${progress.done ?? 0}/${progress.total ?? 0}`);
  }
  if (typeof progress.failed === 'number' && progress.failed > 0) {
    lines.push(
      t('conversation.turnActivity.failedCount', { count: progress.failed, defaultValue: `${progress.failed} failed` })
    );
  }
  return lines;
};

const contentText = (content: unknown): string | undefined => {
  if (!isRecord(content)) return undefined;
  return asString(content.content) ?? asString(content.text);
};

const appendProgress = (base: string | undefined, block: TurnActivityBlock, t: TFunction): string | undefined => {
  const lines = describeProgress(block.progress, t);
  const all = [...(base ? [base] : []), ...lines];
  return all.length > 0 ? all.join('\n') : undefined;
};

const describeMessage = (
  block: TurnActivityBlock,
  message: TurnActivityMessageLike,
  t: TFunction
): string | undefined => {
  const type = asString(message.type);
  const content = message.content;

  if (type === 'thinking' || type === 'text') {
    return appendProgress(contentText(content) ?? block.description ?? block.title_text, block, t);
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
    return appendProgress(lines.length > 0 ? lines.join('\n') : (block.description ?? block.title_text), block, t);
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
    return appendProgress(lines.join('\n'), block, t);
  }

  if (type === 'plan' && isRecord(content) && Array.isArray(content.entries)) {
    const lines: string[] = [];
    for (const entry of content.entries) {
      if (!isRecord(entry)) continue;
      const entryText = asString(entry.content) ?? asString(entry.text);
      if (!entryText) continue;
      const status = asString(entry.status);
      lines.push(status === 'completed' ? `✓ ${entryText}` : `○ ${entryText}`);
    }
    return appendProgress(lines.length > 0 ? lines.join('\n') : (block.description ?? block.title_text), block, t);
  }

  if (type === 'permission' || type === 'acp_permission' || type === 'ask') {
    if (isRecord(content)) {
      const permissionText =
        asString(content.title) ??
        asString(content.message) ??
        asString(content.text) ??
        asString(content.question) ??
        asString(content.content);
      if (permissionText) return appendProgress(permissionText, block, t);
    }
    return appendProgress(block.description ?? block.title_text ?? block.kind, block, t);
  }

  return appendProgress(contentText(content) ?? block.description ?? block.title_text, block, t);
};

const fallbackText = (block: TurnActivityBlock, t: TFunction): string | undefined => {
  let base: string | undefined = block.description;
  if (
    !base &&
    (block.kind === 'thinking' || block.kind === 'text_note' || block.kind === 'error' || block.kind === 'status')
  ) {
    base = block.title_text;
  }
  if (!base && block.children && block.children.length > 0) {
    base = block.children.map((child) => child.title_text ?? child.raw_name ?? child.kind).join('\n');
  }
  if (!base) base = block.title_text;
  return appendProgress(base, block, t);
};

const isToolMessageType = (type: string): boolean =>
  type === 'tool_call' || type === 'tool_group' || type === 'acp_tool_call';

const isNormalizableToolMessage = (message: TurnActivityMessageLike): boolean => {
  const type = asString(message.type);
  if (!type || !isToolMessageType(type)) return false;
  if (!asString(message.id) || message.content === undefined) return false;
  try {
    return normalizeToolMessages([message as unknown as ToolMessage]).length > 0;
  } catch {
    return false;
  }
};

/**
 * Reuse the existing tool-detail rendering primitives (normalization +
 * ToolOutputText path chips/local file preview + LocalImageView) so activity
 * row details match the legacy tool cards' input/output/image affordances.
 */
const ToolDetailView: React.FC<{ message: TurnActivityMessageLike }> = ({ message }) => {
  const { t } = useTranslation();
  const conversationContext = useConversationContextSafe();
  const handleLocalFileLink = useOptionalLocalFilePreview(conversationContext?.workspace);
  const tools = useMemo(() => {
    try {
      return normalizeToolMessages([message as unknown as ToolMessage]);
    } catch {
      return [];
    }
  }, [message]);

  if (tools.length === 0) return null;
  return (
    <div className={styles.toolDetail} data-testid='turn-activity-tool-detail'>
      {tools.map((item) => (
        <div key={item.key} className={styles.toolDetailItem} data-tool-key={item.key} data-tool-status={item.status}>
          {item.input && (
            <div className={styles.toolDetailSection}>
              <div className={styles.toolDetailLabel}>
                {t('conversation.toolSteps.input', { defaultValue: 'Input' })}
              </div>
              <pre className={styles.toolDetailContent}>{item.input}</pre>
            </div>
          )}
          {item.output && (
            <div className={styles.toolDetailSection}>
              <div className={styles.toolDetailLabel}>
                {t('conversation.toolSteps.output', { defaultValue: 'Output' })}
              </div>
              <pre className={styles.toolDetailContent}>
                <ToolOutputText text={item.output} onOpen={handleLocalFileLink} />
              </pre>
            </div>
          )}
          {item.imagePath && (
            <div className={styles.toolDetailImage} data-testid='turn-activity-tool-image'>
              <LocalImageView src={item.imagePath} alt={item.imagePath} className={styles.toolDetailImageEl} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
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
  const richTool = Boolean(message && block.kind !== 'thinking' && isNormalizableToolMessage(message));
  let text: string | undefined;
  if (message) {
    text = richTool ? undefined : (describeMessage(block, message, t) ?? fallbackText(block, t));
  } else if (!loading && !failed) {
    text = fallbackText(block, t);
  }
  const progressLines = describeProgress(block.progress, t);
  const progressText = richTool && progressLines.length > 0 ? progressLines.join('\n') : undefined;

  return (
    <div
      id={id}
      className={`${styles.detail} ${failed && !text ? styles.detailError : ''}`}
      data-testid='turn-activity-row-detail'
      data-kind={block.kind}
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
      {!loading && richTool && message && <ToolDetailView message={message} />}
      {!loading && progressText && <span data-testid='turn-activity-detail-text'>{progressText}</span>}
      {!loading && text && !richTool && <span data-testid='turn-activity-detail-text'>{text}</span>}
      {!loading && !failed && !text && !richTool && (
        <span data-testid='turn-activity-detail-empty'>
          {t('conversation.turnActivity.noDetails', { defaultValue: 'No details available' })}
        </span>
      )}
    </div>
  );
};

export default React.memo(TurnActivityRowDetail);
