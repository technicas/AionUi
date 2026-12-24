/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TFunction } from 'i18next';
import type { ActivitySubagentMeta } from './subagent';
import { normalizeSubagentMeta } from './subagent';
import type { ToolStepLabelDto, ToolStepProgressDto } from './toolStepText';
import { formatToolLabel } from './toolStepText';

/** Turn-level lifecycle status emitted by the backend tracker. */
export type TurnActivityStatus = 'running' | 'done' | 'failed' | 'denied' | 'blocked' | 'stopped';

/** Header title kinds defined by REQ-037; unknown wire values stay renderable. */
export type KnownHeaderTitleKind =
  | 'Thinking'
  | 'Working'
  | 'ThinkingParallel'
  | 'ParallelTasks'
  | 'Plan'
  | 'ToolStep'
  | 'ToolUseSummary'
  | 'ThinkingText'
  | 'WaitingApproval'
  | 'WorkedFor'
  | 'CompletedSteps'
  | 'Failed'
  | 'Stopped'
  | 'Denied'
  | 'Blocked';

export type HeaderTitleKind = KnownHeaderTitleKind | (string & {});

export type TitleSource =
  | 'ThinkingSummary'
  | 'ThinkingFirstLine'
  | 'ThinkingParallel'
  | 'ToolUseSummary'
  | 'ToolLabel'
  | 'ToolName'
  | 'ToolGroup'
  | 'ParallelTasks'
  | 'Plan'
  | 'TextNote'
  | 'Fallback'
  | 'Completed'
  | 'Status';

export type KnownBlockKind =
  | 'thinking'
  | 'text_note'
  | 'tool_call'
  | 'tool_group'
  | 'task_plan'
  | 'subagent'
  | 'background_task'
  | 'permission'
  | 'status'
  | 'error';

export type TurnActivityBlockKind = KnownBlockKind | (string & {});

export type TurnActivityCounts = Record<string, number | undefined>;

export type TurnActivityHeader = {
  title_kind: HeaderTitleKind;
  title_text?: string;
  title_label?: ToolStepLabelDto;
  raw_tool_name?: string;
  title_source?: TitleSource | (string & {});
  elapsed_ms?: number;
  step_count?: number;
  counts?: TurnActivityCounts;
  title_rev?: number;
};

export type ActivityDetailRef = {
  message_id?: string;
  call_id?: string;
  source?: string;
};

export type ParallelProgress = {
  total?: number;
  running?: number;
  done?: number;
  failed?: number;
};

/**
 * Progress payload. The backend wraps it either as a tool progress
 * (`{ kind: 'tool', ... }` / `{ Tool: ... }`) or parallel counters; accept a
 * plain object and read fields defensively so field drift never crashes.
 */
export type ActivityProgress = {
  kind?: string;
  total?: number;
  running?: number;
  done?: number;
  failed?: number;
} & Partial<ToolStepProgressDto>;

export type TurnActivityBlock = {
  id: string;
  seq: number;
  kind: TurnActivityBlockKind;
  status?: string;
  started_at_ms?: number;
  ended_at_ms?: number;
  parent_id?: string;
  title_kind?: HeaderTitleKind;
  title_text?: string;
  label?: ToolStepLabelDto;
  raw_name?: string;
  description?: string;
  detail_ref?: ActivityDetailRef;
  progress?: ActivityProgress;
  group_kind?: string;
  /** P5-1077 additive subagent metadata; absent on old/roster subagent blocks. */
  subagent?: ActivitySubagentMeta;
  children?: TurnActivityBlock[];
};

export type TurnActivity = {
  schema_version?: number;
  conversation_id: string;
  turn_id: string;
  assistant_msg_id?: string;
  started_at_ms: number;
  ended_at_ms?: number;
  status: TurnActivityStatus;
  revision: number;
  header: TurnActivityHeader;
  blocks: TurnActivityBlock[];
  truncated?: boolean;
};

/** WS payload of `message.turnActivity`. */
export type TurnActivityStreamPayload = {
  conversation_id: string;
  turn_id: string;
  msg_id?: string;
  user_id?: string;
  origin?: string;
  backend_turn_id?: string;
  hidden?: boolean;
  kind?: 'snapshot' | 'patch';
  activity?: TurnActivity;
};

export type TurnActivityPage = {
  items: TurnActivity[];
  has_more: boolean;
};

/** Legacy stream row types hidden in activity-summary mode once covered. */
export const COVERED_LEGACY_MESSAGE_TYPES = new Set(['thinking', 'tool_call', 'tool_group', 'plan', 'acp_tool_call']);

/** Blocks the panel can actually render: `task_plan` rows live in the TurnTodo card (REQ-043). */
export const isRenderableTurnActivityBlock = (block: TurnActivityBlock): boolean => block.kind !== 'task_plan';

/** Number of blocks the TurnActivity panel renders for this snapshot (excludes `task_plan`). */
export const countRenderableBlocks = (activity: Pick<TurnActivity, 'blocks'>): number =>
  activity.blocks.reduce((count, block) => count + (isRenderableTurnActivityBlock(block) ? 1 : 0), 0);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

const asNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const asCounts = (value: unknown): TurnActivityCounts | undefined => {
  if (!isRecord(value)) return undefined;
  const counts: TurnActivityCounts = {};
  for (const [key, raw] of Object.entries(value)) {
    const num = asNumber(raw);
    if (num !== undefined) counts[key] = num;
  }
  return counts;
};

const asLabel = (value: unknown): ToolStepLabelDto | undefined => {
  if (!isRecord(value) || typeof value.kind !== 'string') return undefined;
  const label: ToolStepLabelDto = { kind: value.kind };
  const rawDetail: unknown = value.detail;
  if (typeof rawDetail === 'string') {
    label.detail = rawDetail;
  } else if (rawDetail === null) {
    label.detail = null;
  }
  const detailSource = asString(value.detail_source);
  if (detailSource) label.detail_source = detailSource;
  const taskId = asString(value.task_id);
  if (taskId) label.task_id = taskId;
  const status = asString(value.status);
  if (status) label.status = status;
  if (typeof value.action_count === 'number') label.action_count = value.action_count;
  if (typeof value.subagent_count === 'number') label.subagent_count = value.subagent_count;
  return label;
};

const asDetailRef = (value: unknown): ActivityDetailRef | undefined => {
  if (!isRecord(value)) return undefined;
  const ref: ActivityDetailRef = {};
  const messageId = asString(value.message_id);
  const callId = asString(value.call_id);
  const source = asString(value.source);
  if (messageId) ref.message_id = messageId;
  if (callId) ref.call_id = callId;
  if (source) ref.source = source;
  return Object.keys(ref).length > 0 ? ref : undefined;
};

type ProgressPhase = NonNullable<ToolStepProgressDto['phase']>;
type ProgressAgent = NonNullable<ToolStepProgressDto['agents']>[number];
type ProgressLastTool = NonNullable<ProgressAgent['last_tool']>;

const asProgressPhase = (value: unknown): ProgressPhase | undefined => {
  if (!isRecord(value)) return undefined;
  const phase: ProgressPhase = {};
  if (typeof value.index === 'number' && Number.isFinite(value.index)) phase.index = value.index;
  const title = asString(value.title);
  if (title) phase.title = title;
  if (typeof value.done === 'number' && Number.isFinite(value.done)) phase.done = value.done;
  if (typeof value.known === 'number' && Number.isFinite(value.known)) phase.known = value.known;
  return Object.keys(phase).length > 0 ? phase : undefined;
};

const asProgressAgent = (value: unknown): ProgressAgent | undefined => {
  if (!isRecord(value)) return undefined;
  const agent: ProgressAgent = {};
  const label = asString(value.label);
  if (label) agent.label = label;
  const model = asString(value.model);
  if (model) agent.model = model;
  if (typeof value.done === 'boolean') agent.done = value.done;
  for (const key of ['tokens', 'tool_calls', 'duration_ms', 'phase_index'] as const) {
    const num = asNumber(value[key]);
    if (num !== undefined) agent[key] = num;
  }
  const phaseTitle = asString(value.phase_title);
  if (phaseTitle) agent.phase_title = phaseTitle;
  if (isRecord(value.last_tool)) {
    const name = asString(value.last_tool.name);
    if (name) {
      const lastTool: ProgressLastTool = { name };
      const summary = asString(value.last_tool.summary);
      if (summary) lastTool.summary = summary;
      agent.last_tool = lastTool;
    }
  }
  return Object.keys(agent).length > 0 ? agent : undefined;
};

const asProgressList = <T>(value: unknown, parse: (item: unknown) => T | undefined): T[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  return value.map(parse).filter((item): item is T => item !== undefined);
};

/**
 * Normalize REQ-035 structured progress (workflow phases/agents/tokens/phase,
 * background task kind/description/elapsed) while keeping the parallel
 * counters. Unrendered structured fields are preserved on the object so the
 * row detail can surface them without another wire shape.
 */
const asProgress = (value: unknown): ActivityProgress | undefined => {
  if (!isRecord(value)) return undefined;
  const progress: ActivityProgress = {};
  const kind = asString(value.kind);
  if (kind) progress.kind = kind;
  for (const key of ['total', 'running', 'done', 'failed'] as const) {
    const num = asNumber(value[key]);
    if (num !== undefined) progress[key] = num;
  }
  // Nested wire shapes (`{ parallel: { total, ... } }` / `{ Tool: {...} }`).
  const nested = isRecord(value.parallel) ? value.parallel : isRecord(value.Parallel) ? value.Parallel : undefined;
  if (nested) {
    for (const key of ['total', 'running', 'done', 'failed'] as const) {
      const num = asNumber(nested[key]);
      if (num !== undefined && progress[key] === undefined) progress[key] = num;
    }
  }
  const taskKind = asString(value.task_kind);
  if (taskKind) progress.task_kind = taskKind;
  const taskId = asString(value.task_id);
  if (taskId) progress.task_id = taskId;
  const description = asString(value.description);
  if (description) progress.description = description;
  const agentLabel = asString(value.agent_label);
  if (agentLabel) progress.agent_label = agentLabel;
  for (const key of ['elapsed_ms', 'agents_count', 'tokens'] as const) {
    const num = asNumber(value[key]);
    if (num !== undefined) progress[key] = num;
  }
  if (value.phase === null) {
    progress.phase = null;
  } else {
    const phase = asProgressPhase(value.phase);
    if (phase) progress.phase = phase;
  }
  const phases = asProgressList(value.phases, asProgressPhase);
  if (phases) progress.phases = phases;
  const agents = asProgressList(value.agents, asProgressAgent);
  if (agents) progress.agents = agents;
  return progress;
};

/** Tolerant block parser; unknown kinds/fields are preserved, malformed rows skipped. */
export const normalizeTurnActivityBlock = (raw: unknown, index = 0): TurnActivityBlock | null => {
  if (!isRecord(raw)) return null;
  const seq = asNumber(raw.seq) ?? index;
  const id = asString(raw.id) ?? `block:${seq}`;
  const kind = asString(raw.kind) ?? 'status';
  const block: TurnActivityBlock = { id, seq, kind };
  const status = asString(raw.status);
  if (status) block.status = status;
  const startedAt = asNumber(raw.started_at_ms);
  if (startedAt !== undefined) block.started_at_ms = startedAt;
  const endedAt = asNumber(raw.ended_at_ms);
  if (endedAt !== undefined) block.ended_at_ms = endedAt;
  const parentId = asString(raw.parent_id);
  if (parentId) block.parent_id = parentId;
  const titleKind = asString(raw.title_kind);
  if (titleKind) block.title_kind = titleKind;
  const titleText = asString(raw.title_text);
  if (titleText) block.title_text = titleText;
  const label = asLabel(raw.label);
  if (label) block.label = label;
  const rawName = asString(raw.raw_name);
  if (rawName) block.raw_name = rawName;
  const description = asString(raw.description);
  if (description) block.description = description;
  const detailRef = asDetailRef(raw.detail_ref);
  if (detailRef) block.detail_ref = detailRef;
  const progress = asProgress(raw.progress);
  if (progress && Object.keys(progress).length > 0) block.progress = progress;
  const groupKind = asString(raw.group_kind);
  if (groupKind) block.group_kind = groupKind;
  const subagent = normalizeSubagentMeta(raw.subagent);
  if (subagent) block.subagent = subagent;
  if (Array.isArray(raw.children)) {
    block.children = raw.children
      .map((child, childIndex) => normalizeTurnActivityBlock(child, childIndex))
      .filter((child): child is TurnActivityBlock => child !== null);
  }
  // Subagent steps never render arguments/details; strip defensive extras even if
  // an upstream frame attaches them accidentally.
  if (id.startsWith('substep:')) {
    delete block.detail_ref;
    delete block.progress;
    delete block.description;
    if (block.label) {
      delete block.label.detail;
      delete block.label.detail_source;
    }
  }
  return block;
};

const normalizeHeader = (raw: unknown, blockCount: number): TurnActivityHeader => {
  if (!isRecord(raw)) {
    return { title_kind: 'Working', title_source: 'Fallback', step_count: blockCount };
  }
  const header: TurnActivityHeader = {
    title_kind: asString(raw.title_kind) ?? 'Working',
  };
  const titleText = asString(raw.title_text);
  if (titleText) header.title_text = titleText;
  const titleLabel = asLabel(raw.title_label);
  if (titleLabel) header.title_label = titleLabel;
  const rawToolName = asString(raw.raw_tool_name);
  if (rawToolName) header.raw_tool_name = rawToolName;
  const titleSource = asString(raw.title_source);
  if (titleSource) header.title_source = titleSource;
  const elapsed = asNumber(raw.elapsed_ms);
  if (elapsed !== undefined) header.elapsed_ms = elapsed;
  const stepCount = asNumber(raw.step_count);
  if (stepCount !== undefined) header.step_count = stepCount;
  const counts = asCounts(raw.counts);
  if (counts) header.counts = counts;
  const titleRev = asNumber(raw.title_rev);
  if (titleRev !== undefined) header.title_rev = titleRev;
  return header;
};

const KNOWN_STATUSES = new Set<TurnActivityStatus>(['running', 'done', 'failed', 'denied', 'blocked', 'stopped']);
const normalizeStatus = (value: unknown): TurnActivityStatus =>
  typeof value === 'string' && KNOWN_STATUSES.has(value as TurnActivityStatus)
    ? (value as TurnActivityStatus)
    : 'running';

/** Tolerant DTO normalizer for WS frames and HTTP responses. */
export const normalizeTurnActivity = (raw: unknown): TurnActivity | null => {
  if (!isRecord(raw)) return null;
  const conversationId = asString(raw.conversation_id);
  const turnId = asString(raw.turn_id);
  if (!conversationId || !turnId) return null;

  const rawBlocks = Array.isArray(raw.blocks) ? raw.blocks : [];
  const blocks = rawBlocks
    .map((block, index) => normalizeTurnActivityBlock(block, index))
    .filter((block): block is TurnActivityBlock => block !== null);

  const activity: TurnActivity = {
    conversation_id: conversationId,
    turn_id: turnId,
    started_at_ms: asNumber(raw.started_at_ms) ?? 0,
    status: normalizeStatus(raw.status),
    revision: asNumber(raw.revision) ?? 0,
    header: normalizeHeader(raw.header, blocks.length),
    blocks,
  };
  const schemaVersion = asNumber(raw.schema_version);
  if (schemaVersion !== undefined) activity.schema_version = schemaVersion;
  const assistantMsgId = asString(raw.assistant_msg_id);
  if (assistantMsgId) activity.assistant_msg_id = assistantMsgId;
  const endedAt = asNumber(raw.ended_at_ms);
  if (endedAt !== undefined) activity.ended_at_ms = endedAt;
  if (raw.truncated === true) activity.truncated = true;
  return activity;
};

/**
 * A snapshot is applicable only when its revision is strictly newer than the
 * one already stored for the turn. Equal revisions are idempotent duplicates
 * and older frames are dropped (WS reorder/duplicate delivery).
 */
export const isNewerRevision = (local: TurnActivity | undefined, incoming: TurnActivity): boolean => {
  if (!local) return true;
  return incoming.revision > local.revision;
};

/** Merge one snapshot into the per-conversation turn map, preserving identity when dropped. */
export const upsertTurnActivity = (
  state: Record<string, TurnActivity>,
  incoming: TurnActivity
): Record<string, TurnActivity> => {
  const local = state[incoming.turn_id];
  if (!isNewerRevision(local, incoming)) return state;
  return { ...state, [incoming.turn_id]: incoming };
};

const addPrefixRoot = (roots: Set<string>, value: string | undefined): void => {
  if (value && value.length > 0) roots.add(value);
};

const collectBlockRefs = (
  blocks: TurnActivityBlock[],
  ids: Set<string>,
  callIds: Set<string>,
  prefixRoots: Set<string>
): void => {
  for (const block of blocks) {
    ids.add(block.id);
    if (block.detail_ref?.message_id) ids.add(block.detail_ref.message_id);
    if (block.detail_ref?.call_id) {
      ids.add(block.detail_ref.call_id);
      callIds.add(block.detail_ref.call_id);
    }
    // Tool call block ids are call ids on the wire.
    if (block.kind === 'tool_call' || block.kind === 'tool_group') {
      callIds.add(block.id);
    }
    // Workflow legacy tool_group rows/entries use `{container_call_id}:{ref}` and
    // subagent children live under `subagent:{container}:{index}`; both must map
    // back to the container call id to hide the old roster card.
    if (block.kind === 'tool_group' && block.group_kind === 'workflow') {
      addPrefixRoot(prefixRoots, block.id);
      addPrefixRoot(prefixRoots, block.detail_ref?.call_id);
    }
    if (block.kind === 'subagent') {
      addPrefixRoot(prefixRoots, block.parent_id);
      addPrefixRoot(prefixRoots, block.detail_ref?.call_id);
    }
    if (block.detail_ref?.source === 'workflow') {
      addPrefixRoot(prefixRoots, block.detail_ref.call_id);
      addPrefixRoot(prefixRoots, block.parent_id);
    }
    if (block.children && block.children.length > 0) {
      collectBlockRefs(block.children, ids, callIds, prefixRoots);
    }
  }
};

const matchesRef = (value: string, ids: Set<string>, prefixRoots: Set<string>): boolean => {
  if (ids.has(value)) return true;
  for (const root of prefixRoots) {
    if (value.startsWith(`${root}:`)) return true;
  }
  return false;
};

type LegacyMessageLike = {
  id?: unknown;
  type?: unknown;
  msg_id?: unknown;
  content?: unknown;
};

const getLegacyCallIds = (message: LegacyMessageLike): string[] => {
  const ids: string[] = [];
  if (message.type === 'tool_group' && Array.isArray(message.content)) {
    for (const item of message.content) {
      if (isRecord(item)) {
        const callId = asString(item.call_id);
        if (callId) ids.push(callId);
      }
    }
    return ids;
  }
  const content = isRecord(message.content) ? message.content : undefined;
  if (!content) return ids;
  if (message.type === 'tool_call' || message.type === 'permission') {
    const callId = asString(content.call_id);
    if (callId) ids.push(callId);
  }
  if (message.type === 'acp_tool_call') {
    const update = isRecord(content.update) ? content.update : undefined;
    const updateCallId = update ? asString(update.tool_call_id) : undefined;
    const callId = asString(content.call_id);
    if (updateCallId) ids.push(updateCallId);
    if (callId) ids.push(callId);
  }
  return ids;
};

/**
 * Ids of legacy stream rows covered by an activity snapshot. Only the legacy
 * display types (thinking/tool_call/tool_group/plan/acp_tool_call) can be
 * covered; final answer text and permission/question cards are never returned.
 */
export const coveredLegacyMessageIds = (
  activity: TurnActivity,
  messages?: ReadonlyArray<LegacyMessageLike>
): Set<string> => {
  const ids = new Set<string>();
  const callIds = new Set<string>();
  const prefixRoots = new Set<string>();
  collectBlockRefs(activity.blocks, ids, callIds, prefixRoots);

  const covered = new Set<string>();
  if (!messages) {
    for (const id of ids) covered.add(id);
    return covered;
  }

  for (const message of messages) {
    const type = typeof message.type === 'string' ? message.type : '';
    if (!COVERED_LEGACY_MESSAGE_TYPES.has(type)) continue;
    const id = typeof message.id === 'string' ? message.id : undefined;
    if (!id) continue;
    if (matchesRef(id, ids, prefixRoots)) {
      covered.add(id);
      continue;
    }
    // Live thinking rows get a random uuid id; the backend detail_ref carries the
    // segment id, which is the live row's `msg_id` (persisted rows use it as id).
    const msgId = typeof message.msg_id === 'string' ? message.msg_id : undefined;
    if (msgId && (matchesRef(msgId, ids, prefixRoots) || callIds.has(msgId))) {
      covered.add(id);
      continue;
    }
    if (getLegacyCallIds(message).some((callId) => matchesRef(callId, ids, prefixRoots) || callIds.has(callId))) {
      covered.add(id);
    }
  }
  return covered;
};

export type TruncatedActivityTail = {
  activity: TurnActivity;
  messageIds: Set<string>;
};

/**
 * BUG-163: legacy rows from a truncated turn that are not referenced by any
 * activity snapshot (e.g. the backend hit MAX_BLOCKS). They belong to the
 * truncated activity and should be presented under a clear truncation notice
 * instead of leaking as uncontextualized classic rows.
 */
export const collectTruncatedActivityTails = (
  activities: ReadonlyArray<TurnActivity>,
  messages?: ReadonlyArray<LegacyMessageLike & { backend_turn_id?: unknown }>
): TruncatedActivityTail[] => {
  if (!messages || messages.length === 0) return [];
  const truncated = activities.filter((activity) => activity.truncated === true);
  if (truncated.length === 0) return [];

  const covered = new Set<string>();
  for (const activity of activities) {
    for (const id of coveredLegacyMessageIds(activity, messages)) covered.add(id);
  }

  const claimed = new Set<string>();
  const tails: TruncatedActivityTail[] = [];
  for (const activity of truncated) {
    const messageIds = new Set<string>();
    for (const message of messages) {
      const type = typeof message.type === 'string' ? message.type : '';
      if (!COVERED_LEGACY_MESSAGE_TYPES.has(type)) continue;
      const id = typeof message.id === 'string' ? message.id : undefined;
      if (!id || covered.has(id) || claimed.has(id)) continue;
      const backendTurnId = typeof message.backend_turn_id === 'string' ? message.backend_turn_id : undefined;
      const msgId = typeof message.msg_id === 'string' ? message.msg_id : undefined;
      const belongs = backendTurnId === activity.turn_id || msgId === activity.turn_id;
      if (!belongs) continue;
      messageIds.add(id);
      claimed.add(id);
    }
    if (messageIds.size > 0) tails.push({ activity, messageIds });
  }
  return tails;
};

/**
 * Whether a live plan snapshot is already represented by a `task_plan` block
 * in a turn activity (so the activity-summary UI can suppress the plan bar).
 */
export const isPlanCoveredByActivity = (
  activities: ReadonlyArray<TurnActivity>,
  plan: { id?: unknown; content?: { turn_id?: unknown } } | undefined
): boolean => {
  if (!plan) return false;
  const planId = typeof plan.id === 'string' ? plan.id : undefined;
  const planTurnId = typeof plan.content?.turn_id === 'string' ? plan.content.turn_id : undefined;
  for (const activity of activities) {
    const turnMatches = Boolean(planTurnId && activity.turn_id === planTurnId);
    for (const block of activity.blocks) {
      if (block.kind !== 'task_plan') continue;
      if (planId && (block.id === planId || block.detail_ref?.message_id === planId)) return true;
      if (turnMatches) return true;
    }
  }
  return false;
};

export type TurnActivityHeaderView = {
  titleKind: HeaderTitleKind;
  titleSource?: string;
  /** Resolved display title. Model/tool text is returned verbatim, never translated. */
  text: string;
  /** True when `text` is model/tool/third-party text rather than a locale word. */
  verbatim: boolean;
  rawToolName?: string;
  waitingApproval: boolean;
  stepCount: number;
  counts: TurnActivityCounts;
  elapsedMs?: number;
};

const MODEL_TEXT_SOURCES = new Set([
  'ThinkingSummary',
  'ThinkingFirstLine',
  'ThinkingText',
  'TextNote',
  'ToolUseSummary',
  'ToolName',
  'ToolGroup',
  'ParallelTasks',
  'Plan',
]);

const FIXED_KINDS = new Set([
  'Working',
  'Thinking',
  'ThinkingParallel',
  'WaitingApproval',
  'WorkedFor',
  'CompletedSteps',
  'Failed',
  'Stopped',
  'Denied',
  'Blocked',
]);

const COUNT_SUFFIX_KEYS: Array<{ key: string; localeKey: string; en: string }> = [
  { key: 'failed', localeKey: 'conversation.turnActivity.failedCount', en: 'failed' },
  { key: 'denied', localeKey: 'conversation.turnActivity.deniedCount', en: 'denied' },
  { key: 'blocked', localeKey: 'conversation.turnActivity.blockedCount', en: 'blocked' },
  { key: 'stopped', localeKey: 'conversation.turnActivity.stoppedCount', en: 'stopped' },
];

/** Non-zero failure/denial/block/stop counts formatted as a compact suffix. */
export const formatCountsSuffix = (counts: TurnActivityCounts | undefined, t: TFunction): string => {
  if (!counts) return '';
  const parts: string[] = [];
  for (const { key, localeKey, en } of COUNT_SUFFIX_KEYS) {
    const count = counts[key];
    if (typeof count !== 'number' || !Number.isFinite(count) || count <= 0) continue;
    parts.push(t(localeKey, { count, defaultValue: `${count} ${en}` }));
  }
  return parts.join(' · ');
};

const fixedTitle = (kind: HeaderTitleKind, header: TurnActivityHeader, t: TFunction, elapsed?: number): string => {
  switch (kind) {
    case 'Working':
      return t('conversation.turnActivity.working', { defaultValue: 'Working' });
    case 'Thinking':
      return t('conversation.turnActivity.thinking', { defaultValue: 'Thinking' });
    case 'ThinkingParallel':
      return t('conversation.turnActivity.thinkingParallel', { defaultValue: 'Thinking' });
    case 'ParallelTasks':
      return t('conversation.turnActivity.parallelTasks', { defaultValue: 'Parallel tasks' });
    case 'Plan':
      return t('conversation.turnActivity.plan', { defaultValue: 'Plan' });
    case 'WaitingApproval':
      return t('conversation.turnActivity.waitingApproval', { defaultValue: 'Waiting for approval' });
    case 'WorkedFor': {
      if (typeof elapsed === 'number' && Number.isFinite(elapsed)) {
        const duration = formatElapsedDuration(elapsed, t);
        return t('conversation.turnActivity.workedForDuration', {
          duration,
          defaultValue: `Worked for ${duration}`,
        });
      }
      return t('conversation.turnActivity.workedFor', { defaultValue: 'Worked for' });
    }
    case 'CompletedSteps': {
      const count = header.step_count ?? 0;
      const base = t('conversation.turnActivity.completedSteps', {
        count,
        defaultValue: `${count} steps`,
      });
      const suffix = formatCountsSuffix(header.counts, t);
      return suffix ? `${base} · ${suffix}` : base;
    }
    case 'Failed':
      return t('conversation.turnActivity.failed', { defaultValue: 'Failed' });
    case 'Stopped':
      return t('conversation.turnActivity.stopped', { defaultValue: 'Stopped' });
    case 'Denied':
      return t('conversation.turnActivity.denied', { defaultValue: 'Denied' });
    case 'Blocked':
      return t('conversation.turnActivity.blocked', { defaultValue: 'Blocked' });
    default:
      return t('conversation.turnActivity.working', { defaultValue: 'Working' });
  }
};

/**
 * Resolve the header title for display: fixed locale words for terminal and
 * status kinds, `formatToolLabel` for structured tool labels, and verbatim
 * `title_text` for model-authored text.
 */
export const headerView = (
  header: TurnActivityHeader,
  t: TFunction,
  options?: { elapsedMs?: number; status?: TurnActivityStatus }
): TurnActivityHeaderView => {
  // `blocked` is an in-progress permission wait: always surface WaitingApproval
  // rather than letting a stale/completed title kind leak through.
  const blocked = options?.status === 'blocked';
  const titleKind = blocked ? 'WaitingApproval' : (header.title_kind ?? 'Working');
  const titleText =
    typeof header.title_text === 'string' && header.title_text.length > 0 ? header.title_text : undefined;
  const stepCount = typeof header.step_count === 'number' ? header.step_count : 0;
  const effectiveElapsed =
    typeof options?.elapsedMs === 'number' && Number.isFinite(options.elapsedMs)
      ? options.elapsedMs
      : header.elapsed_ms;
  const base = {
    titleKind,
    titleSource: header.title_source,
    rawToolName: header.raw_tool_name,
    waitingApproval: titleKind === 'WaitingApproval',
    stepCount,
    counts: header.counts ?? {},
    elapsedMs: effectiveElapsed,
  };

  const resolvedLabel = header.title_label ? formatToolLabel(header.title_label, t) : undefined;

  if (titleKind === 'ToolStep') {
    if (resolvedLabel) return { ...base, text: resolvedLabel.name, verbatim: false };
    if (titleText) return { ...base, text: titleText, verbatim: true };
    if (header.raw_tool_name) return { ...base, text: header.raw_tool_name, verbatim: true };
    return { ...base, text: fixedTitle('Working', header, t, effectiveElapsed), verbatim: false };
  }

  if (titleKind === 'ToolUseSummary' || titleKind === 'ThinkingText') {
    if (titleText) return { ...base, text: titleText, verbatim: true };
    return {
      ...base,
      text: fixedTitle(titleKind === 'ThinkingText' ? 'Thinking' : 'Working', header, t, effectiveElapsed),
      verbatim: false,
    };
  }

  if (FIXED_KINDS.has(titleKind)) {
    // Terminal/progress fixed kinds always use locale words except when the
    // backend explicitly marks the title as model text (text_note/thinking).
    if (titleText && header.title_source && MODEL_TEXT_SOURCES.has(header.title_source)) {
      return { ...base, text: titleText, verbatim: true };
    }
    if ((titleKind === 'ParallelTasks' || titleKind === 'Plan') && titleText) {
      return { ...base, text: titleText, verbatim: true };
    }
    return { ...base, text: fixedTitle(titleKind, header, t, effectiveElapsed), verbatim: false };
  }

  // Unknown future title kind: keep model/tool text verbatim, then fall back.
  if (titleText) return { ...base, text: titleText, verbatim: true };
  if (resolvedLabel) return { ...base, text: resolvedLabel.name, verbatim: false };
  if (header.raw_tool_name) return { ...base, text: header.raw_tool_name, verbatim: true };
  return { ...base, text: fixedTitle('Working', header, t, effectiveElapsed), verbatim: false };
};

/**
 * Elapsed milliseconds for a turn activity: terminal activities stop at
 * `ended_at_ms`, running ones use the absolute start timestamp.
 */
export const elapsedMs = (activity: TurnActivity, now: number = Date.now()): number => {
  const start = Number.isFinite(activity.started_at_ms) ? activity.started_at_ms : now;
  if (isTerminalStatus(activity.status)) {
    const endedAt = activity.ended_at_ms;
    if (typeof endedAt === 'number' && Number.isFinite(endedAt)) {
      return Math.max(0, endedAt - start);
    }
    const headerElapsed = activity.header?.elapsed_ms;
    if (typeof headerElapsed === 'number' && Number.isFinite(headerElapsed)) {
      return Math.max(0, headerElapsed);
    }
  }
  // running and blocked both use the live absolute start (blocked keeps timing).
  return Math.max(0, now - start);
};

/** Format an elapsed duration using locale unit keys (e.g. `12s`, `1m 5s`). */
export const formatElapsedDuration = (ms: number, t: TFunction): string => {
  const safe = typeof ms === 'number' && Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : 0;
  const totalSeconds = Math.floor(safe / 1000);
  const secondUnit = t('common.unit.second_short', { defaultValue: 's' });
  const minuteUnit = t('common.unit.minute_short', { defaultValue: 'm' });
  if (totalSeconds < 60) return `${totalSeconds}${secondUnit}`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}${minuteUnit} ${seconds}${secondUnit}`;
};

const TERMINAL_STATUSES = new Set<TurnActivityStatus>(['done', 'failed', 'denied', 'stopped']);

/** Only done/failed/denied/stopped stop the clock; `blocked` is in-progress. */
export const isTerminalStatus = (status: TurnActivityStatus): boolean => TERMINAL_STATUSES.has(status);
