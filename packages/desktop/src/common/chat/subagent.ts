/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TFunction } from 'i18next';
import type { ToolStepLabelDto } from './toolStepText';
import { formatToolLabel } from './toolStepText';
import type { TurnActivityBlock } from './turnActivity';

/** Raw subagent lifecycle status carried on `ActivitySubagentMeta.status`. */
export type SubagentRawStatus = 'running' | 'completed' | 'failed' | 'interrupted' | 'closed';

/** Optional structured subagent metadata on a turn-activity block (P5-1077 contract). */
export type ActivitySubagentMeta = {
  agent_type?: string;
  status?: SubagentRawStatus;
  turns?: number;
  tokens_in?: number;
  tokens_out?: number;
  elapsed_ms?: number;
  result_excerpt?: string;
  error_excerpt?: string;
  steps_total?: number;
  parent_call_id?: string;
  notified_parent?: boolean;
};

/** One classic-mode subagent step entry (steps rendering lands in P5-1077c). */
export type ClassicSubagentStep = {
  step_index: number;
  tool_name?: string;
  label?: ToolStepLabelDto;
  status: 'running' | 'done' | 'error' | 'pending';
  elapsed_ms?: number;
};

/** Classic-mode `content.subagent` payload; same shape as the activity meta plus steps. */
export type ClassicToolSubagent = ActivitySubagentMeta & {
  subagent_id?: string;
  name?: string;
  description?: string;
  steps?: ClassicSubagentStep[];
};

export const SUBAGENT_STEPS_VISIBLE = 30;

const RAW_STATUSES = new Set<SubagentRawStatus>(['running', 'completed', 'failed', 'interrupted', 'closed']);
const AGENT_TYPE_MAX_CHARS = 32;

const isControlChar = (ch: string): boolean => {
  const code = ch.codePointAt(0) ?? 0;
  return code <= 0x1f || (code >= 0x7f && code <= 0x9f);
};

/**
 * Normalize an `agent_type` value from the event/activity payload: trim, drop
 * control characters, reject empty, and bound to 32 characters (same contract
 * as AionCore/AionRS). Non-strings and empty results become `undefined`.
 */
export const normalizeAgentType = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string') return undefined;
  const cleaned = Array.from(raw.trim())
    .filter((ch) => !isControlChar(ch))
    .join('')
    .trim();
  if (!cleaned) return undefined;
  return Array.from(cleaned).slice(0, AGENT_TYPE_MAX_CHARS).join('');
};
const CLASSIC_STEP_STATUSES = new Set<ClassicSubagentStep['status']>(['running', 'done', 'error', 'pending']);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const nonEmptyString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

const nonNegativeNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;

const nonNegativeInteger = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0 ? value : undefined;

const excerptString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim().length > 0 ? value : undefined;

const parseSubagentStatus = (value: unknown): SubagentRawStatus | undefined =>
  typeof value === 'string' && RAW_STATUSES.has(value as SubagentRawStatus) ? (value as SubagentRawStatus) : undefined;

/** Tolerant parser for the `subagent` metadata object; invalid fields are dropped. */
export const normalizeSubagentMeta = (raw: unknown): ActivitySubagentMeta | undefined => {
  if (!isRecord(raw)) return undefined;
  const meta: ActivitySubagentMeta = {};
  const status = parseSubagentStatus(raw.status);
  if (status) meta.status = status;
  const turns = nonNegativeNumber(raw.turns);
  if (turns !== undefined) meta.turns = turns;
  const tokensIn = nonNegativeNumber(raw.tokens_in);
  if (tokensIn !== undefined) meta.tokens_in = tokensIn;
  const tokensOut = nonNegativeNumber(raw.tokens_out);
  if (tokensOut !== undefined) meta.tokens_out = tokensOut;
  const elapsed = nonNegativeNumber(raw.elapsed_ms);
  if (elapsed !== undefined) meta.elapsed_ms = elapsed;
  const resultExcerpt = excerptString(raw.result_excerpt);
  if (resultExcerpt !== undefined) meta.result_excerpt = resultExcerpt;
  const errorExcerpt = excerptString(raw.error_excerpt);
  if (errorExcerpt !== undefined) meta.error_excerpt = errorExcerpt;
  const stepsTotal = nonNegativeInteger(raw.steps_total);
  if (stepsTotal !== undefined) meta.steps_total = stepsTotal;
  const parentCallId = nonEmptyString(raw.parent_call_id);
  if (parentCallId !== undefined) meta.parent_call_id = parentCallId;
  if (typeof raw.notified_parent === 'boolean') meta.notified_parent = raw.notified_parent;
  const agentType = normalizeAgentType(raw.agent_type);
  if (agentType) meta.agent_type = agentType;
  return Object.keys(meta).length > 0 ? meta : undefined;
};

const asClassicLabel = (value: unknown): ToolStepLabelDto | undefined => {
  if (!isRecord(value) || typeof value.kind !== 'string' || value.kind.length === 0) return undefined;
  const label: ToolStepLabelDto = { kind: value.kind };
  if (typeof value.detail === 'string') label.detail = value.detail;
  else if (value.detail === null) label.detail = null;
  const detailSource = nonEmptyString(value.detail_source);
  if (detailSource) label.detail_source = detailSource;
  const taskId = nonEmptyString(value.task_id);
  if (taskId) label.task_id = taskId;
  const status = nonEmptyString(value.status);
  if (status) label.status = status;
  if (typeof value.action_count === 'number' && Number.isFinite(value.action_count)) {
    label.action_count = value.action_count;
  }
  if (typeof value.subagent_count === 'number' && Number.isFinite(value.subagent_count)) {
    label.subagent_count = value.subagent_count;
  }
  return label;
};

const normalizeClassicStep = (raw: unknown): ClassicSubagentStep | undefined => {
  if (!isRecord(raw)) return undefined;
  const stepIndex = nonNegativeInteger(raw.step_index);
  const status =
    typeof raw.status === 'string' && CLASSIC_STEP_STATUSES.has(raw.status as ClassicSubagentStep['status'])
      ? (raw.status as ClassicSubagentStep['status'])
      : undefined;
  if (stepIndex === undefined || !status) return undefined;
  const step: ClassicSubagentStep = { step_index: stepIndex, status };
  const toolName = nonEmptyString(raw.tool_name);
  if (toolName) step.tool_name = toolName;
  const label = asClassicLabel(raw.label);
  if (label) {
    // Subagent steps never carry argument details; strip defensively.
    delete label.detail;
    delete label.detail_source;
    step.label = label;
  }
  const elapsed = nonNegativeNumber(raw.elapsed_ms);
  if (elapsed !== undefined) step.elapsed_ms = elapsed;
  return step;
};

/** Tolerant parser for classic-mode `content.subagent`. */
export const normalizeClassicSubagent = (raw: unknown): ClassicToolSubagent | undefined => {
  if (!isRecord(raw)) return undefined;
  const base = normalizeSubagentMeta(raw);
  const extra: Omit<ClassicToolSubagent, keyof ActivitySubagentMeta> = {};
  const subagentId = nonEmptyString(raw.subagent_id);
  if (subagentId) extra.subagent_id = subagentId;
  const name = nonEmptyString(raw.name);
  if (name) extra.name = name;
  const description = nonEmptyString(raw.description);
  if (description) extra.description = description;
  if (Array.isArray(raw.steps)) {
    const steps = raw.steps.map(normalizeClassicStep).filter((step): step is ClassicSubagentStep => step !== undefined);
    if (steps.length > 0) extra.steps = steps;
  }
  if (!base && Object.keys(extra).length === 0) return undefined;
  return { ...base, ...extra };
};

const STATUS_KEY: Record<SubagentRawStatus, string> = {
  running: 'subagentStatusRunning',
  completed: 'subagentStatusCompleted',
  failed: 'subagentStatusFailed',
  interrupted: 'subagentStatusInterrupted',
  closed: 'subagentStatusClosed',
};

const STATUS_TONE: Record<SubagentRawStatus, 'info' | 'success' | 'danger' | 'neutral'> = {
  running: 'info',
  completed: 'success',
  failed: 'danger',
  interrupted: 'neutral',
  closed: 'neutral',
};

/** Locale key under `conversation.turnActivity.` for a raw subagent status. */
export const subagentStatusKey = (status: SubagentRawStatus): string => STATUS_KEY[status];

/** Pill tone for a raw subagent status (info/success/danger/neutral). */
export const subagentStatusTone = (status: SubagentRawStatus): 'info' | 'success' | 'danger' | 'neutral' =>
  STATUS_TONE[status];

/** Resolve the displayed raw status: `subagent.status` wins, else derive from block status. */
export const resolveSubagentStatus = (
  meta: ActivitySubagentMeta | undefined,
  blockStatus?: string
): SubagentRawStatus => {
  if (meta?.status) return meta.status;
  switch ((blockStatus ?? '').toLowerCase()) {
    case 'done':
    case 'completed':
    case 'success':
      return 'completed';
    case 'failed':
    case 'error':
    case 'denied':
      return 'failed';
    case 'stopped':
    case 'canceled':
    case 'cancelled':
      return 'interrupted';
    default:
      return 'running';
  }
};

export const isTerminalSubagentStatus = (status: SubagentRawStatus): boolean => status !== 'running';

/** Locale key for the terminal aria-live announcement; running is never announced. */
export const subagentAnnounceKey = (status: SubagentRawStatus): string | null => {
  switch (status) {
    case 'completed':
      return 'subagentAnnounceCompleted';
    case 'failed':
      return 'subagentAnnounceFailed';
    case 'interrupted':
      return 'subagentAnnounceInterrupted';
    case 'closed':
      return 'subagentAnnounceClosed';
    default:
      return null;
  }
};

/** Unseen badge tone: only completed/failed produce a badge. */
export const unseenToneOf = (status: SubagentRawStatus): 'done' | 'failed' | null => {
  if (status === 'completed') return 'done';
  if (status === 'failed') return 'failed';
  return null;
};

const stripSubagentPrefix = (id: string): string => (id.startsWith('subagent:') ? id.slice('subagent:'.length) : id);

/**
 * Canonical subagent id shared by the activity ledger (`subagent:<id>` block ids)
 * and classic tool cards (`content.subagent.subagent_id`).
 */
export const subagentIdOf = (source: string | { id?: string; subagent_id?: string }): string => {
  if (typeof source === 'string') return stripSubagentPrefix(source);
  const raw = source.subagent_id ?? source.id ?? '';
  return stripSubagentPrefix(raw);
};

const trimZero = (value: string): string => value.replace(/\.0$/, '');

/** Compact token count: `<1000` raw, `1.2k`, `1.3M` (999_999 rounds up to `1M`). */
export const formatCompactTokens = (value: number | undefined): string => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return '0';
  if (value < 1000) return String(Math.floor(value));
  if (value < 1_000_000) {
    const k = Math.round((value / 1000) * 10) / 10;
    if (k >= 1000) return '1M';
    return `${trimZero(k.toFixed(1))}k`;
  }
  const m = Math.round((value / 1_000_000) * 10) / 10;
  return `${trimZero(m.toFixed(1))}M`;
};

/** Full token count with locale grouping for titles/aria labels. */
export const formatFullTokens = (value: number | undefined, locale?: string): string => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return '0';
  const rounded = Math.floor(value);
  try {
    return new Intl.NumberFormat(locale || undefined).format(rounded);
  } catch {
    return String(rounded);
  }
};

export type SubagentMetaParts = {
  turns?: string;
  tokens?: string;
  tokensFull?: string;
  description?: string;
};

/** Build the meta-line segments; each segment is omitted when its data is missing. */
export const subagentMetaParts = (
  meta: ActivitySubagentMeta | undefined,
  t: TFunction,
  description?: string,
  locale?: string
): SubagentMetaParts => {
  const parts: SubagentMetaParts = {};
  if (typeof meta?.turns === 'number' && Number.isFinite(meta.turns) && meta.turns >= 0) {
    parts.turns = t('conversation.turnActivity.subagentTurns', {
      count: meta.turns,
      defaultValue: `${meta.turns} turns`,
    });
  }
  const hasIn = typeof meta?.tokens_in === 'number' && Number.isFinite(meta.tokens_in);
  const hasOut = typeof meta?.tokens_out === 'number' && Number.isFinite(meta.tokens_out);
  if (hasIn || hasOut) {
    const inputRaw = hasIn ? (meta?.tokens_in as number) : 0;
    const outputRaw = hasOut ? (meta?.tokens_out as number) : 0;
    const input = formatCompactTokens(inputRaw);
    const output = formatCompactTokens(outputRaw);
    parts.tokens = t('conversation.turnActivity.subagentTokens', {
      input,
      output,
      defaultValue: `${input} / ${output} tok`,
    });
    const fullInput = formatFullTokens(inputRaw, locale);
    const fullOutput = formatFullTokens(outputRaw, locale);
    parts.tokensFull = t('conversation.turnActivity.subagentTokensFull', {
      input: fullInput,
      output: fullOutput,
      defaultValue: `Input ${fullInput}, output ${fullOutput} tokens`,
    });
  }
  const desc = typeof description === 'string' && description.trim().length > 0 ? description : undefined;
  if (desc) parts.description = desc;
  return parts;
};

/** Joined meta line (`turns · tokens · description`), or null when every segment is absent. */
export const formatSubagentMeta = (
  meta: ActivitySubagentMeta | undefined,
  t: TFunction,
  description?: string,
  locale?: string
): string | null => {
  const parts = subagentMetaParts(meta, t, description, locale);
  const segments = [parts.turns, parts.tokens, parts.description].filter((segment): segment is string =>
    Boolean(segment)
  );
  return segments.length > 0 ? segments.join(' · ') : null;
};

export const EXCERPT_MAX_LINES = 6;
export const EXCERPT_MAX_CHARS = 280;

/** Visual-only fold rule for excerpts (backend already caps length at 1000 chars). */
export const shouldClipExcerpt = (text: string): boolean =>
  text.split(/\r?\n/).length > EXCERPT_MAX_LINES || text.length > EXCERPT_MAX_CHARS;

/** Map a raw tool name to the structured label kind used by step rows. */
export const toolNameToLabelKind = (toolName: string | undefined): string | undefined => {
  switch (toolName) {
    case 'Read':
      return 'read';
    case 'Write':
      return 'write';
    case 'Edit':
      return 'edit';
    case 'ExecCommand':
    case 'Bash':
      return 'run';
    case 'Grep':
      return 'search';
    case 'Glob':
      return 'glob';
    case 'TaskCreate':
      return 'taskCreate';
    default:
      return undefined;
  }
};

/** Visible step count with the 30-step fold (pre-P5-1077c helper, pure). */
export const visibleSteps = (childrenCount: number, expanded: boolean): number => {
  if (!Number.isFinite(childrenCount) || childrenCount <= 0) return 0;
  const total = Math.floor(childrenCount);
  return expanded ? total : Math.min(total, SUBAGENT_STEPS_VISIBLE);
};

/** Steps dropped from the front of the list (`steps_total - children.length`). */
export const omittedCount = (stepsTotal: number | undefined, childrenCount: number): number => {
  if (typeof stepsTotal !== 'number' || !Number.isFinite(stepsTotal)) return 0;
  return Math.max(0, Math.floor(stepsTotal) - Math.max(0, Math.floor(childrenCount)));
};

/** True when a block should use the new subagent card appearance. */
export const isSubagentV2 = (block: TurnActivityBlock): boolean => {
  if (!block.subagent) return false;
  if (block.kind === 'subagent' || block.kind === 'background_task') return true;
  return (
    block.kind === 'tool_group' && block.progress?.kind === 'background_task' && block.progress.task_kind === 'subagent'
  );
};

/** Step child rows get their dedicated compact appearance only under P5-1077c. */
export const isSubagentStepBlock = (block: TurnActivityBlock): boolean => block.id.startsWith('substep:');

/** Strip argument-like label details; subagent steps only ever show the localized tool name. */
export const sanitizeStepLabel = (label: ToolStepLabelDto | undefined): ToolStepLabelDto | undefined => {
  if (!label) return undefined;
  if (label.detail === undefined && label.detail_source === undefined) return label;
  const copy: ToolStepLabelDto = { ...label };
  delete copy.detail;
  delete copy.detail_source;
  return copy;
};

export type SubagentStepName = { text: string; verbatim: boolean };

/** Resolve a step title from its structured label, falling back to the raw tool name. */
export const formatSubagentStepName = (
  label: ToolStepLabelDto | undefined,
  rawName: string | undefined,
  t: TFunction
): SubagentStepName => {
  const formatted = formatToolLabel(sanitizeStepLabel(label), t);
  if (formatted?.name) return { text: formatted.name, verbatim: false };
  if (rawName) return { text: rawName, verbatim: true };
  return { text: t('conversation.turnActivity.toolCall', { defaultValue: 'Tool call' }), verbatim: false };
};

/** Classic step title: label first, then raw tool name mapped to its localized label kind. */
export const formatClassicStepName = (step: ClassicSubagentStep, t: TFunction): SubagentStepName => {
  let label = step.label;
  if (!label && step.tool_name) {
    const kind = toolNameToLabelKind(step.tool_name);
    if (kind) label = { kind };
  }
  return formatSubagentStepName(label, step.tool_name, t);
};

export type BackgroundSubagentProgress = {
  task_id?: string;
  description?: string;
  elapsed_ms?: number;
  agent_type?: string;
};

/** Detect legacy `progress.kind === 'background_task' && task_kind === 'subagent'` payloads. */
export const backgroundSubagentProgress = (progress: unknown): BackgroundSubagentProgress | undefined => {
  if (!isRecord(progress)) return undefined;
  if (progress.kind !== 'background_task' || progress.task_kind !== 'subagent') return undefined;
  const result: BackgroundSubagentProgress = {};
  const taskId = nonEmptyString(progress.task_id);
  if (taskId) result.task_id = taskId;
  const description = nonEmptyString(progress.description);
  if (description) result.description = description;
  const elapsed = nonNegativeNumber(progress.elapsed_ms);
  if (elapsed !== undefined) result.elapsed_ms = elapsed;
  const nestedSubagent = isRecord(progress.subagent) ? progress.subagent : undefined;
  const agentType = normalizeAgentType(nestedSubagent?.agent_type) ?? normalizeAgentType(progress.agent_type);
  if (agentType) result.agent_type = agentType;
  return result;
};

export type SubagentTypeLabel = { text: string; verbatim: boolean };

const KNOWN_SUBAGENT_TYPES = new Set(['explore', 'verifier', 'fork']);
const SUBAGENT_TYPE_KEYS: Record<string, string> = {
  explore: 'conversation.turnActivity.subagentTypeExplore',
  verifier: 'conversation.turnActivity.subagentTypeVerifier',
  fork: 'conversation.turnActivity.subagentTypeFork',
};
const SUBAGENT_TYPE_DEFAULTS: Record<string, string> = {
  explore: 'Explore',
  verifier: 'Verifier',
  fork: 'Fork',
};

/** Whether the normalized type is one of the built-in display types (explore/verifier/fork). */
export const isKnownSubagentType = (type: string | undefined): boolean =>
  typeof type === 'string' && KNOWN_SUBAGENT_TYPES.has(type);

/**
 * Resolve the display label for a normalized `agent_type`:
 * - empty / `general` → undefined (no chip; the caller keeps its default label)
 * - built-in explore / verifier / fork → localized label
 * - any other value → verbatim original text
 */
export const subagentTypeLabel = (type: string | undefined, t: TFunction): SubagentTypeLabel | undefined => {
  if (!type || type === 'general') return undefined;
  const key = SUBAGENT_TYPE_KEYS[type];
  if (key) return { text: t(key, { defaultValue: SUBAGENT_TYPE_DEFAULTS[type] }), verbatim: false };
  return { text: type, verbatim: true };
};

/** True when a normalized classic tool item should render SubagentStatusCard. */
export const isClassicSubagentItem = (item: {
  subagent?: unknown;
  progress?: unknown;
  groupEntryProgress?: unknown;
}): boolean =>
  Boolean(item.subagent) ||
  backgroundSubagentProgress(item.progress) !== undefined ||
  backgroundSubagentProgress(item.groupEntryProgress) !== undefined;
