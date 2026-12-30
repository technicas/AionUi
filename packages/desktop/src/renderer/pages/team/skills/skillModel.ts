/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Pure model for REQ-036 team skills UI (P5-1063 design, P5-1064 §⑨ contract).
 * No React, no I/O: wire normalization (degrade on missing/malformed fields),
 * source grouping, request bucketing/sorting, and HTTP error classification.
 */

import { isBackendHttpError } from '@/common/adapter/httpBridge';
import type {
  TeamMemberSkill,
  TeamMemberSkillSource,
  TeamSkillCatalogEntry,
  TeamSkillRequest,
  TeamSkillRequestStatus,
  TeamTaskSkill,
  TeamTaskSkillSource,
} from '@/common/types/team/teamTypes';

export const VISIBLE_SKILLS_PER_GROUP = 3;
export const MAX_REJECT_REASON_LENGTH = 300;

const TASK_SOURCES = new Set<TeamTaskSkillSource>(['team', 'assistant_default']);
const MEMBER_SOURCES = new Set<TeamMemberSkillSource>(['team', 'assistant_default', 'auto_inject']);
const MEMBER_SOURCE_PRIORITY: Record<TeamMemberSkillSource, number> = { team: 3, assistant_default: 2, auto_inject: 1 };

const trimName = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

// ── task skills ─────────────────────────────────────────────────────────────

/**
 * Normalize `ITeamTaskItem.skills`: bare strings are `team` (the task explicitly
 * requires them); `{name, source}` keeps a known source and falls back to
 * `team` for unknown values (P5-1063 §1.10). Empty names are dropped and
 * duplicates (same name + source) are collapsed, preserving first-seen order.
 */
export const normalizeTaskSkills = (raw: unknown): TeamTaskSkill[] => {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: TeamTaskSkill[] = [];
  for (const item of raw) {
    let name = '';
    let source: TeamTaskSkillSource = 'team';
    if (typeof item === 'string') {
      name = item.trim();
    } else if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>;
      name = trimName(record.name);
      if (TASK_SOURCES.has(record.source as TeamTaskSkillSource)) {
        source = record.source as TeamTaskSkillSource;
      }
    }
    if (!name) continue;
    const key = `${name}\0${source}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, source });
  }
  return out;
};

export type TaskSkillGroups = {
  team: TeamTaskSkill[];
  assistant: TeamTaskSkill[];
};

export const groupTaskSkills = (skills: TeamTaskSkill[]): TaskSkillGroups => {
  const team: TeamTaskSkill[] = [];
  const assistant: TeamTaskSkill[] = [];
  for (const skill of skills) {
    if (skill.source === 'assistant_default') assistant.push(skill);
    else team.push(skill);
  }
  return { team, assistant };
};

/** Split a group into the first `limit` visible skills and the hidden count. */
export const sliceVisible = <T>(items: T[], limit = VISIBLE_SKILLS_PER_GROUP): { visible: T[]; hidden: number } => ({
  visible: items.slice(0, limit),
  hidden: Math.max(0, items.length - limit),
});

// ── member skills ───────────────────────────────────────────────────────────

/**
 * Normalize a member skills snapshot. Accepts `{name, source}` objects and bare
 * strings; a bare string (unknown provenance) is treated as read-only
 * `assistant_default` so the UI never offers removal for it. Duplicate names
 * keep the highest-priority source (`team` wins).
 */
export const normalizeMemberSkills = (raw: unknown): TeamMemberSkill[] => {
  if (!Array.isArray(raw)) return [];
  const byName = new Map<string, TeamMemberSkill>();
  for (const item of raw) {
    let name = '';
    let source: TeamMemberSkillSource = 'assistant_default';
    if (typeof item === 'string') {
      name = item.trim();
    } else if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>;
      name = trimName(record.name);
      if (MEMBER_SOURCES.has(record.source as TeamMemberSkillSource)) {
        source = record.source as TeamMemberSkillSource;
      }
    }
    if (!name) continue;
    const existing = byName.get(name);
    if (!existing || MEMBER_SOURCE_PRIORITY[source] > MEMBER_SOURCE_PRIORITY[existing.source]) {
      byName.set(name, { name, source });
    }
  }
  return [...byName.values()];
};

export type MemberSkillGroups = {
  team: TeamMemberSkill[];
  assistant: TeamMemberSkill[];
};

export const groupMemberSkills = (skills: TeamMemberSkill[]): MemberSkillGroups => {
  const team: TeamMemberSkill[] = [];
  const assistant: TeamMemberSkill[] = [];
  for (const skill of skills) {
    if (skill.source === 'team') team.push(skill);
    else assistant.push(skill);
  }
  return { team, assistant };
};

export const teamSkillCount = (skills: TeamMemberSkill[] | undefined): number =>
  (skills ?? []).filter((skill) => skill.source === 'team').length;

export const assistantSkillCount = (skills: TeamMemberSkill[] | undefined): number =>
  (skills ?? []).filter((skill) => skill.source !== 'team').length;

/**
 * Build the member skills view from a `team.agentSkillsChanged` payload
 * (P5-1064 §9.5): `assigned_skills` are team-assigned; the rest of `skills` is
 * read-only assistant/default.
 */
export const skillsFromAgentSkillsChanged = (skills: string[], assignedSkills: string[]): TeamMemberSkill[] => {
  const assigned = new Set(assignedSkills.map((name) => name.trim()).filter(Boolean));
  const out: TeamMemberSkill[] = [];
  const seen = new Set<string>();
  for (const raw of skills) {
    const name = raw.trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, source: assigned.has(name) ? 'team' : 'assistant_default' });
  }
  return out;
};

/**
 * Derive member skills from a conversation's `extra` (`extra.skills` +
 * `extra.team_assigned_skills`, P5-1064 §9.4). Returns undefined when
 * `extra.skills` is absent (old backend → hide member skill UI, never guess).
 * `team_assigned_skills` may be bare names or `{skill|name}` records.
 */
export const memberSkillsFromConversationExtra = (extra: unknown): TeamMemberSkill[] | undefined => {
  if (!extra || typeof extra !== 'object') return undefined;
  const record = extra as { skills?: unknown; team_assigned_skills?: unknown };
  if (!Array.isArray(record.skills)) return undefined;
  const assigned = new Set<string>();
  if (Array.isArray(record.team_assigned_skills)) {
    for (const item of record.team_assigned_skills) {
      if (typeof item === 'string') {
        const trimmed = item.trim();
        if (trimmed) assigned.add(trimmed);
      } else if (item && typeof item === 'object') {
        const entry = item as Record<string, unknown>;
        const name = typeof entry.skill === 'string' ? entry.skill : typeof entry.name === 'string' ? entry.name : '';
        if (name.trim()) assigned.add(name.trim());
      }
    }
  }
  const names = record.skills.filter((item): item is string => typeof item === 'string');
  return skillsFromAgentSkillsChanged(names, [...assigned]);
};

/** Look up a skill description from the optional catalog; undefined when unresolvable. */
export const findSkillDescription = (
  catalog: TeamSkillCatalogEntry[] | undefined,
  name: string
): string | undefined => {
  if (!catalog) return undefined;
  const entry = catalog.find((item) => item.name === name);
  const description = entry?.description?.trim();
  return description && description.length > 0 ? description : undefined;
};

// ── skill requests ──────────────────────────────────────────────────────────

const REQUEST_STATUSES = new Set<TeamSkillRequestStatus>(['pending', 'approved', 'rejected', 'cancelled', 'expired']);

export const requestStatusKey = (status: TeamSkillRequestStatus): string => {
  const safe = REQUEST_STATUSES.has(status) ? status : 'pending';
  return `team.skillRequests.status.${safe}`;
};

export const formatPendingCount = (count: number): string => (count > 99 ? '99+' : String(Math.max(0, count)));

export const sortRequestsDesc = (requests: TeamSkillRequest[]): TeamSkillRequest[] =>
  requests.toSorted((a, b) => {
    const at = a.status === 'pending' ? a.created_at : (a.decided_at ?? a.created_at);
    const bt = b.status === 'pending' ? b.created_at : (b.decided_at ?? b.created_at);
    if (bt !== at) return bt - at;
    return b.id.localeCompare(a.id);
  });

export const splitSkillRequests = (
  requests: TeamSkillRequest[]
): { pending: TeamSkillRequest[]; processed: TeamSkillRequest[] } => ({
  pending: sortRequestsDesc(requests.filter((request) => request.status === 'pending')),
  processed: sortRequestsDesc(requests.filter((request) => request.status !== 'pending')),
});

export type RequestDecider = { kind: 'user' } | { kind: 'lead'; name?: string } | { kind: 'unknown' };

export const requestDecider = (request: TeamSkillRequest): RequestDecider => {
  if (request.decided_by_kind === 'user') return { kind: 'user' };
  if (request.decided_by_kind === 'lead') {
    return { kind: 'lead', name: request.decided_by_name || undefined };
  }
  return { kind: 'unknown' };
};

/** Display name for a requester: server-provided name, resolved slot name, or short slot id. */
export const requesterDisplayName = (
  request: TeamSkillRequest,
  resolveSlotName?: (slotId: string) => string | undefined
): string => {
  if (request.requester_name && request.requester_name.trim()) return request.requester_name.trim();
  const resolved = resolveSlotName?.(request.requester_slot_id);
  if (resolved && resolved.trim()) return resolved.trim();
  return request.requester_slot_id ? request.requester_slot_id.slice(0, 6) : '';
};

// ── error classification ────────────────────────────────────────────────────

export type SkillRequestErrorKind =
  | 'already-handled'
  | 'expired'
  | 'forbidden'
  | 'not-found'
  | 'unknown-skill'
  | 'unavailable'
  | 'error';

export type SkillRequestErrorInfo = {
  kind: SkillRequestErrorKind;
  status?: number;
  code?: string;
  detail?: string;
  unknownSkills?: string[];
  retryable: boolean;
};

const stringsFromDetails = (details: unknown, key: string): string[] => {
  if (!details || typeof details !== 'object') return [];
  const value = (details as Record<string, unknown>)[key];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
};

/**
 * Classify a decision (approve/reject) failure (P5-1064 §9.5):
 *  - 409 / `TEAM_SKILL_REQUEST_ALREADY_DECIDED` → already-handled
 *  - 410 / `*EXPIRED*`                          → expired
 *  - 422 / `TEAM_SKILL_UNKNOWN` (+ details)     → unknown-skill (stays pending)
 *  - 403/401 / permission codes                 → forbidden
 *  - 404 / `TEAM_SKILL_REQUEST_NOT_FOUND`       → not-found
 *  - 409/422 `TEAM_MEMBER_REMOVING/UNSUPPORTED` → unavailable
 *  - anything else                              → error (retryable)
 */
export const classifySkillRequestError = (error: unknown): SkillRequestErrorInfo => {
  if (!isBackendHttpError(error)) {
    return {
      kind: 'error',
      retryable: true,
      detail: error instanceof Error ? error.message : error === undefined ? undefined : String(error),
    };
  }
  const code = error.code;
  const status = error.status;
  const detail = error.backendMessage || undefined;
  if (code === 'TEAM_MEMBER_REMOVING' || code === 'TEAM_MEMBER_UNSUPPORTED') {
    return { kind: 'unavailable', status, code, detail, retryable: false };
  }
  if (code === 'TEAM_SKILL_UNKNOWN' || (status === 422 && code !== 'TEAM_SKILL_REQUEST_ALREADY_DECIDED')) {
    const unknownSkills = stringsFromDetails(error.details, 'unknown_skills');
    if (code === 'TEAM_SKILL_UNKNOWN' || unknownSkills.length > 0 || status === 422) {
      return { kind: 'unknown-skill', status, code, detail, unknownSkills, retryable: false };
    }
  }
  if (code === 'TEAM_SKILL_REQUEST_ALREADY_DECIDED' || status === 409) {
    return { kind: 'already-handled', status, code, detail, retryable: false };
  }
  if (status === 410 || code.toUpperCase().includes('EXPIRED')) {
    return { kind: 'expired', status, code, detail, retryable: false };
  }
  if (
    status === 403 ||
    status === 401 ||
    code === 'FORBIDDEN' ||
    code === 'PERMISSION_DENIED' ||
    code === 'UNAUTHORIZED'
  ) {
    return { kind: 'forbidden', status, code, detail, retryable: false };
  }
  if (code === 'TEAM_SKILL_REQUEST_NOT_FOUND' || status === 404) {
    return { kind: 'not-found', status, code, detail, retryable: false };
  }
  return { kind: 'error', status, code, detail, retryable: true };
};

export type SkillMutationErrorKind = 'forbidden' | 'stale' | 'retryable' | 'failed';

export type SkillMutationErrorInfo = {
  kind: SkillMutationErrorKind;
  status?: number;
  detail?: string;
  retryable: boolean;
};

/**
 * Classify task-skill / member-skill removal failures:
 *  - 403/401 → forbidden (no retry)
 *  - 404/409 → stale (item/list already changed; refresh instead of retry)
 *  - otherwise → retryable (network/5xx)
 */
export const classifySkillMutationError = (error: unknown): SkillMutationErrorInfo => {
  if (!isBackendHttpError(error)) {
    return {
      kind: 'retryable',
      retryable: true,
      detail: error instanceof Error ? error.message : error === undefined ? undefined : String(error),
    };
  }
  const detail = error.backendMessage || undefined;
  if (error.status === 403 || error.status === 401) {
    return { kind: 'forbidden', status: error.status, detail, retryable: false };
  }
  if (error.status === 404 || error.status === 409) {
    return { kind: 'stale', status: error.status, detail, retryable: false };
  }
  return { kind: 'retryable', status: error.status, detail, retryable: true };
};

// ── member skill assignment (REQ-036 Phase 2, P5-1761) ────────────────────

/** Maximum skills per add/remove request (mirrors the backend MAX_TEAM_SKILLS_PER_CALL). */
export const MAX_SKILLS_PER_ASSIGN = 20;

/**
 * Catalog entries that can still be assigned to a member: excludes every name the
 * member already has (any source) and auto-injected entries (always present, so the
 * backend would only report them as already present). Sorted by name for a stable
 * picker list; duplicate catalog entries are collapsed to the first one.
 */
export const availableSkillsForMember = (
  catalog: ReadonlyArray<TeamSkillCatalogEntry>,
  memberSkills: ReadonlyArray<TeamMemberSkill> | undefined
): TeamSkillCatalogEntry[] => {
  const existing = new Set((memberSkills ?? []).map((skill) => skill.name.trim()));
  const seen = new Set<string>();
  const out: TeamSkillCatalogEntry[] = [];
  for (const entry of catalog) {
    const name = entry.name.trim();
    if (!name || entry.auto_inject === true || existing.has(name) || seen.has(name)) continue;
    seen.add(name);
    out.push(entry.name === name ? entry : { ...entry, name });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
};

export type SkillAssignErrorKind = 'forbidden' | 'stale' | 'unknown-skill' | 'limit' | 'retryable' | 'failed';

export type SkillAssignErrorInfo = {
  kind: SkillAssignErrorKind;
  status?: number;
  code?: string;
  detail?: string;
  retryable: boolean;
  /** Skill names the backend reported as unknown (422 TEAM_SKILL_UNKNOWN). */
  unknownSkills?: string[];
};

const assignLimitMessageRe = /at most \d+ skills/i;

const stringListFromDetails = (details: unknown, key: string): string[] | undefined => {
  if (!details || typeof details !== 'object') return undefined;
  const value = (details as Record<string, unknown>)[key];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : undefined;
};

/**
 * Classify a `setAgentSkills` add failure (P5-1761). Mirrors the backend contract:
 *  - 401/403            → forbidden (no retry)
 *  - 404/409            → stale (member/list changed; close and refresh)
 *  - 422 TEAM_SKILL_UNKNOWN (or details.unknown_skills) → unknown-skill (refresh catalog)
 *  - 400 "at most N skills…" → limit
 *  - other 4xx          → failed (no retry)
 *  - 5xx / transport    → retryable
 */
export const classifySkillAssignError = (error: unknown): SkillAssignErrorInfo => {
  if (!isBackendHttpError(error)) {
    return {
      kind: 'retryable',
      retryable: true,
      detail: error instanceof Error ? error.message : error === undefined ? undefined : String(error),
    };
  }
  const status = error.status;
  const code = error.code || undefined;
  const detail = error.backendMessage || undefined;
  if (status === 401 || status === 403) {
    return { kind: 'forbidden', status, code, detail, retryable: false };
  }
  if (status === 404 || status === 409) {
    return { kind: 'stale', status, code, detail, retryable: false };
  }
  const unknownSkills = stringListFromDetails(error.details, 'unknown_skills');
  if (error.code === 'TEAM_SKILL_UNKNOWN' || unknownSkills !== undefined) {
    return { kind: 'unknown-skill', status, code, detail, retryable: false, unknownSkills };
  }
  if (status === 400 && detail !== undefined && assignLimitMessageRe.test(detail)) {
    return { kind: 'limit', status, code, detail, retryable: false };
  }
  if (status >= 500) {
    return { kind: 'retryable', status, code, detail, retryable: true };
  }
  return { kind: 'failed', status, code, detail, retryable: false };
};
