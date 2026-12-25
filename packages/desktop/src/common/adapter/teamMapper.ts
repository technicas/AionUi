/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  BackendTeammateStatus,
  ITeamSkillRequestDecisionResponse,
  ITeamSkillRequestListResponse,
  TeamAssistant,
  TeamContextResetAvailability,
  TeamContextResetCapability,
  TeamMemberSkill,
  TeamMemberSkillSource,
  TeamSkillRequest,
  TeamSkillRequestStatus,
  TeammateRole,
  TeammateStatus,
  TTeam,
  WorkspaceMode,
} from '../types/team/teamTypes';

// ── Parameter types for team API calls ─────────────────────────────────

/**
 * Fields the backend actually consumes when creating a team member. The
 * runtime backend / conversation type are derived server-side from the
 * assistant, so callers only supply assistant identity, role, and model.
 */
export type TeamAssistantInput = Pick<
  TeamAssistant,
  'role' | 'assistant_name' | 'assistant_id' | 'model' | 'member_rules'
>;

export type ICreateTeamParams = {
  user_id: string;
  name: string;
  workspace: string;
  workspace_mode: WorkspaceMode;
  agents: TeamAssistantInput[];
};

export type IAddTeamAssistantParams = {
  team_id: string;
  assistant: TeamAssistantInput;
};

// ── Backend → Frontend ─────────────────────────────────────────────────

const VALID_ROLES = new Set<TeammateRole>(['leader', 'teammate']);
const VALID_WORKSPACE_MODES = new Set<WorkspaceMode>(['shared', 'isolated']);
const VALID_CONTEXT_RESET_AVAILABILITY = new Set<TeamContextResetAvailability>([
  'ready',
  'initializing',
  'busy',
  'dormant',
  'failed',
  'removing',
  'session_stopped',
  'unsupported',
  'leader_not_targetable',
]);

function toRole(raw: string | undefined): TeammateRole {
  if (raw === 'lead') return 'leader';
  return VALID_ROLES.has(raw as TeammateRole) ? (raw as TeammateRole) : 'teammate';
}

export function normalizeTeamStatus(raw: BackendTeammateStatus | undefined): TeammateStatus {
  const statusMap: Record<string, TeammateStatus> = {
    pending: 'pending',
    idle: 'idle',
    working: 'active',
    thinking: 'active',
    tool_use: 'active',
    completed: 'completed',
    error: 'failed',
    // Dormant (leader-only warmup): pass through so the badge can render an
    // asleep state distinct from idle, instead of collapsing to idle.
    dormant: 'dormant',
  };
  return statusMap[raw ?? ''] ?? 'idle';
}

function toWorkspaceMode(raw: string | undefined): WorkspaceMode {
  return VALID_WORKSPACE_MODES.has(raw as WorkspaceMode) ? (raw as WorkspaceMode) : 'shared';
}

function toContextResetCapability(raw: unknown): TeamContextResetCapability {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Invalid team context-reset capability');
  }
  const capability = raw as Record<string, unknown>;
  if (
    typeof capability.supported !== 'boolean' ||
    !VALID_CONTEXT_RESET_AVAILABILITY.has(capability.availability as TeamContextResetAvailability)
  ) {
    throw new Error('Invalid team context-reset capability');
  }
  return {
    supported: capability.supported,
    availability: capability.availability as TeamContextResetAvailability,
  };
}

const MEMBER_SKILL_SOURCES = new Set<TeamMemberSkillSource>(['team', 'assistant_default', 'auto_inject']);

/**
 * Normalize an optional member-skills snapshot (REQ-036). Accepts
 * `{name, source}` objects (P5-1063 §2.2) and bare strings. A bare string has
 * unknown provenance and is treated as read-only `assistant_default` — the UI
 * must never offer removal for a skill it cannot prove was team-assigned.
 */
export function fromBackendMemberSkills(raw: unknown): TeamMemberSkill[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: TeamMemberSkill[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    let name = '';
    let source: TeamMemberSkillSource = 'assistant_default';
    if (typeof item === 'string') {
      name = item.trim();
    } else if (item && typeof item === 'object') {
      const r = item as Record<string, unknown>;
      if (typeof r.name === 'string') name = r.name.trim();
      if (MEMBER_SKILL_SOURCES.has(r.source as TeamMemberSkillSource)) {
        source = r.source as TeamMemberSkillSource;
      }
    }
    if (!name) continue;
    const key = `${source}\0${name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, source });
  }
  return out;
}

export function fromBackendAssistant(raw: unknown): TeamAssistant {
  const r = (raw ?? {}) as Record<string, unknown>;
  const agentType = (r.agent_type as string | undefined) ?? (r.backend as string | undefined) ?? '';
  const backend = (r.assistant_backend as string | undefined) ?? (r.backend as string | undefined) ?? agentType;
  return {
    slot_id: (r.slot_id as string | undefined) ?? '',
    conversation_id: (r.conversation_id as string | undefined) ?? '',
    role: toRole(r.role as string | undefined),
    assistant_backend: backend,
    icon: r.icon as string | undefined,
    assistant_name:
      (r.assistant_name as string | undefined) ??
      (r.agent_name as string | undefined) ??
      (r.name as string | undefined) ??
      '',
    status: normalizeTeamStatus(r.status as BackendTeammateStatus | undefined),
    status_from_backend: typeof r.status === 'string',
    cli_path: r.cli_path as string | undefined,
    assistant_id: r.assistant_id as string | undefined,
    model: r.model as string | undefined,
    ...(typeof r.member_rules === 'string' && r.member_rules.length > 0 ? { member_rules: r.member_rules } : {}),
    pending_confirmations: (r.pending_confirmations ?? r.pendingConfirmations ?? 0) as number,
    context_reset: toContextResetCapability(r.context_reset),
    ...(Array.isArray(r.skills) ? { skills: fromBackendMemberSkills(r.skills) } : {}),
  };
}

export function fromBackendTeam(raw: unknown): TTeam {
  const r = (raw ?? {}) as Record<string, unknown>;
  const rawAssistants = Array.isArray(r.assistants)
    ? (r.assistants as unknown[])
    : Array.isArray(r.agents)
      ? (r.agents as unknown[])
      : [];
  const assistants = rawAssistants.map(fromBackendAssistant);
  const leaderAssistantId =
    (r.leader_assistant_id as string | undefined) ?? (r.leader_agent_id as string | undefined) ?? '';
  return {
    id: (r.id as string | undefined) ?? '',
    user_id: (r.user_id as string | undefined) ?? '',
    name: (r.name as string | undefined) ?? '',
    workspace: (r.workspace as string | undefined) ?? '',
    workspace_mode: toWorkspaceMode(r.workspace_mode as string | undefined),
    leader_assistant_id: leaderAssistantId,
    assistants,
    leader_agent_id: leaderAssistantId,
    agents: assistants,
    session_mode: r.session_mode as string | undefined,
    created_at: (r.created_at as number | undefined) ?? 0,
    updated_at: (r.updated_at as number | undefined) ?? 0,
  };
}

export function fromBackendTeamList(raw: unknown): TTeam[] {
  return Array.isArray(raw) ? (raw as unknown[]).map(fromBackendTeam) : [];
}

export function fromBackendTeamOptional(raw: unknown): TTeam | null {
  return raw == null ? null : fromBackendTeam(raw);
}

// ── Skill requests (REQ-036, P5-1064 §9.5) ─────────────────────────────

const SKILL_REQUEST_STATUSES = new Set<TeamSkillRequestStatus>([
  'pending',
  'approved',
  'rejected',
  'cancelled',
  'expired',
]);

const stringArray = (raw: unknown): string[] | undefined =>
  Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : undefined;

const uniqueStrings = (values: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
};

/**
 * Normalize a `TeamSkillRequestResponse`.
 *
 * P5-1064 §9.5 is authoritative (`skills: string[]`, `decided_by_kind`); the
 * earlier P5-1063 §3.3 draft (`skill_name`, `decided_by`) is tolerated so a
 * backend that follows the draft still renders instead of dropping the row.
 */
export function fromBackendSkillRequest(raw: unknown): TeamSkillRequest {
  const r = (raw ?? {}) as Record<string, unknown>;
  const skills = stringArray(r.skills) ?? (typeof r.skill_name === 'string' ? [r.skill_name] : []);
  const status = SKILL_REQUEST_STATUSES.has(r.status as TeamSkillRequestStatus)
    ? (r.status as TeamSkillRequestStatus)
    : 'pending';
  let decidedByKind: 'user' | 'lead' | undefined;
  let decidedBySlotId: string | undefined;
  if (r.decided_by_kind === 'user' || r.decided_by_kind === 'lead') {
    decidedByKind = r.decided_by_kind;
  } else if (typeof r.decided_by === 'string' && r.decided_by.length > 0) {
    if (r.decided_by === 'user' || r.decided_by === 'lead') decidedByKind = r.decided_by;
    else {
      decidedByKind = 'lead';
      decidedBySlotId = r.decided_by;
    }
  }
  if (typeof r.decided_by_slot_id === 'string') decidedBySlotId = r.decided_by_slot_id;
  const request: TeamSkillRequest = {
    id: typeof r.id === 'string' ? r.id : '',
    team_id: typeof r.team_id === 'string' ? r.team_id : '',
    requester_slot_id: typeof r.requester_slot_id === 'string' ? r.requester_slot_id : '',
    skills: uniqueStrings(skills),
    status,
    created_at: typeof r.created_at === 'number' ? r.created_at : 0,
  };
  if (typeof r.requester_name === 'string' && r.requester_name.length > 0) request.requester_name = r.requester_name;
  if (typeof r.reason === 'string' && r.reason.length > 0) request.reason = r.reason;
  if (typeof r.updated_at === 'number') request.updated_at = r.updated_at;
  if (typeof r.decided_at === 'number') request.decided_at = r.decided_at;
  if (decidedByKind) {
    request.decided_by_kind = decidedByKind;
    if (decidedBySlotId) request.decided_by_slot_id = decidedBySlotId;
  }
  if (typeof r.decided_by_name === 'string' && r.decided_by_name.length > 0) {
    request.decided_by_name = r.decided_by_name;
  }
  if (typeof r.decision_reason === 'string' && r.decision_reason.length > 0) {
    request.decision_reason = r.decision_reason;
  }
  const applied = stringArray(r.applied_skills);
  if (applied) request.applied_skills = applied;
  const already = stringArray(r.already_present_skills);
  if (already) request.already_present_skills = already;
  return request;
}

/** Normalize the list response. Accepts §9.5 `{requests, pending_count}` and the draft `{items}` shape. */
export function fromBackendSkillRequestList(raw: unknown): ITeamSkillRequestListResponse {
  const r = (raw ?? {}) as Record<string, unknown>;
  const source = Array.isArray(r.requests) ? r.requests : Array.isArray(r.items) ? r.items : [];
  const requests = source.map(fromBackendSkillRequest);
  const pendingCount =
    typeof r.pending_count === 'number'
      ? r.pending_count
      : requests.filter((request) => request.status === 'pending').length;
  return { requests, pending_count: pendingCount };
}

/** Normalize the decision response (`{request, applied, already_present, member_skills, assigned_skills}`). */
export function fromBackendSkillRequestDecision(raw: unknown): ITeamSkillRequestDecisionResponse {
  const r = (raw ?? {}) as Record<string, unknown>;
  const out: ITeamSkillRequestDecisionResponse = {
    request: fromBackendSkillRequest(r.request),
  };
  const applied = stringArray(r.applied);
  if (applied) out.applied = applied;
  const already = stringArray(r.already_present);
  if (already) out.already_present = already;
  const memberSkills = stringArray(r.member_skills);
  if (memberSkills) out.member_skills = memberSkills;
  const assignedSkills = stringArray(r.assigned_skills);
  if (assignedSkills) out.assigned_skills = assignedSkills;
  return out;
}

/**
 * Normalize the optional `POST /api/teams/{id}/agent-skills` response
 * (P5-1063 §2.2 suggestion) into the member-skill view: `skills` may be
 * `{name, source}[]` or bare strings, and `assigned_skills` marks which of the
 * bare names are team-assigned (everything else is read-only assistant-default).
 */
export function fromBackendAgentSkillsResponse(raw: unknown): TeamMemberSkill[] | undefined {
  const r = (raw ?? {}) as Record<string, unknown>;
  const rawSkills = Array.isArray(r.skills) ? r.skills : undefined;
  if (!rawSkills) return undefined;
  const assigned = new Set(stringArray(r.assigned_skills) ?? []);
  const out: TeamMemberSkill[] = [];
  const seen = new Set<string>();
  for (const item of rawSkills) {
    let name = '';
    let source: TeamMemberSkillSource = 'assistant_default';
    if (typeof item === 'string') {
      name = item.trim();
      if (assigned.has(name)) source = 'team';
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      if (typeof rec.name === 'string') name = rec.name.trim();
      if (MEMBER_SKILL_SOURCES.has(rec.source as TeamMemberSkillSource)) {
        source = rec.source as TeamMemberSkillSource;
      }
    }
    if (!name) continue;
    const key = `${name}\0${source}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, source });
  }
  return out;
}

// ── Frontend → Backend ─────────────────────────────────────────────────

export function toBackendAssistant(a: TeamAssistantInput): Record<string, unknown> {
  if (!a.assistant_id) {
    throw new Error('assistant_id is required');
  }

  const memberRules = typeof a.member_rules === 'string' ? a.member_rules.trim() : '';

  return {
    name: a.assistant_name,
    role: a.role === 'leader' ? 'lead' : a.role,
    // BUG-158: preserve an explicit empty model (aionrs/antigravity default
    // resolution happens on the backend). Only callers that omit `model`
    // entirely keep the legacy placeholder for ACP backends.
    model: a.model === undefined ? 'default' : a.model,
    assistant_id: a.assistant_id,
    // P5-1572: member rules travel with create/add bodies; blank means unset.
    ...(memberRules ? { member_rules: memberRules } : {}),
  };
}
