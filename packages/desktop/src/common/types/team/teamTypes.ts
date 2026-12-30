// src/common/types/teamTypes.ts
// Shared team types used by both main process and renderer.
// Renderer code should import from here instead of @process/team/types.

import type { ChatFileRef } from '@/common/types/chatFile';

/** Role of a teammate within a team */
export type TeammateRole = 'leader' | 'teammate';

/** Backend runtime status value as delivered by Team WebSocket events */
export type BackendTeammateStatus = string;

/** Lifecycle status of a teammate agent after frontend normalization */
export type TeammateStatus = 'pending' | 'idle' | 'active' | 'completed' | 'failed' | 'dormant';

/** Workspace sharing strategy for the team */
export type WorkspaceMode = 'shared' | 'isolated';

export type TeamContextResetAvailability =
  | 'ready'
  | 'initializing'
  | 'busy'
  | 'dormant'
  | 'failed'
  | 'removing'
  | 'session_stopped'
  | 'unsupported'
  | 'leader_not_targetable';

export type TeamContextResetCapability = {
  supported: boolean;
  availability: TeamContextResetAvailability;
};

export type TeamContextResetResponse = {
  reset_status: 'completed' | 'not_applied';
  runtime_status: 'ready' | 'failed';
  preserved_unread_count: number;
};

/**
 * Skill provenance for team skills (REQ-036, P5-1064 §⑨).
 *  - `team`: assigned by the Lead / approved skill request (`extra.team_assigned_skills`);
 *  - `assistant_default`: the member assistant's own default skills;
 *  - `auto_inject`: auto-injected skills.
 * The UI folds the last two into the read-only "assistant" group.
 */
export type TeamMemberSkillSource = 'team' | 'assistant_default' | 'auto_inject';

/** One skill currently loaded by a team member (UI view of extra.skills + team_assigned_skills). */
export type TeamMemberSkill = {
  name: string;
  source: TeamMemberSkillSource;
  assigned_by_slot_id?: string;
  assigned_at?: number;
};

/** Task skill source (P5-1063 §1.2). `assistant_default` only appears when the backend annotates it. */
export type TeamTaskSkillSource = 'team' | 'assistant_default';

/** One skill required by a team task. Wire form may be a bare string (treated as `team`). */
export type TeamTaskSkill = {
  name: string;
  source: TeamTaskSkillSource;
};

/**
 * Team skill catalog entry (`GET /api/teams/{id}/skills`, P5-1064 §9.5, optional).
 * Used only to enrich chip tooltips/descriptions; a skill missing from the
 * catalog is still shown by name (unresolvable skills degrade to name + source).
 */
export type TeamSkillCatalogEntry = {
  name: string;
  description?: string;
  source?: string;
  auto_inject?: boolean;
};

/** Persisted assistant configuration within a team */
export type TeamAssistant = {
  slot_id: string;
  conversation_id: string;
  role: TeammateRole;
  assistant_backend: string;
  icon?: string;
  assistant_name: string;
  status: TeammateStatus;
  /**
   * Whether the backend actually sent a status for this assistant. The mapper
   * normalises a missing field to 'idle', which must not overwrite a newer
   * realtime value; the status map only re-seeds from snapshots where this is
   * true (P5-186).
   */
  status_from_backend?: boolean;
  cli_path?: string;
  assistant_id?: string;
  model?: string;
  /** P5-1572: member-specific rules appended after the assistant rules (absent when unset). */
  member_rules?: string;
  pending_confirmations?: number;
  context_reset: TeamContextResetCapability;
  /**
   * Optional member skills snapshot (REQ-036, P5-1064 §9.5). Absent when the
   * backend does not send it (or the member conversation is not loaded) — the UI
   * then degrades by hiding member skill indicators.
   */
  skills?: TeamMemberSkill[];
};

/** Persisted team record (stored in SQLite `teams` table) */
export type TTeam = {
  id: string;
  user_id: string;
  name: string;
  workspace: string;
  workspace_mode: WorkspaceMode;
  leader_assistant_id: string;
  assistants: TeamAssistant[];
  /** @deprecated Use leader_assistant_id. */
  leader_agent_id?: string;
  /** @deprecated Use assistants. */
  agents?: TeamAssistant[];
  /** Current session permission mode (e.g. 'plan', 'auto'). Persisted so newly spawned assistants inherit it. */
  session_mode?: string;
  created_at: number;
  updated_at: number;
};

export type ISendTeamMessageParams = {
  team_id: string;
  input: string;
  /** Source-tagged file refs; the backend resolves each to an absolute path and
   *  injects it into the message. See {@link ChatFileRef}. */
  files?: ChatFileRef[];
  /** REQ-027 A: team-member slot ids picked via `@@`; the server validates them
   *  against the current roster (unknown/removed slots are rejected). */
  mentions?: string[];
};

/** One member offered by the team-conversation `@@` picker (REQ-027 A). */
export type TeamMentionMember = {
  slot_id: string;
  conversation_id: string;
  /** Display name (the member's `assistant_name`). */
  name: string;
  role: TeammateRole;
  /** Secondary-line label only (`role · backend`). */
  backend?: string;
};

export type ISendTeamAgentMessageParams = ISendTeamMessageParams & {
  slot_id: string;
};

export type IInterruptTeamAgentParams = ISendTeamAgentMessageParams & {
  reason?: string;
  queued_policy?: 'retain' | 'discard';
};

export type TeamRunTargetRole = 'lead' | 'teammate';
/** `steered` only ever appears on a child-turn event: a mailbox batch was folded
 * into an already-running turn, not a terminal run status (BUG-046). */
export type TeamRunStatus = 'accepted' | 'running' | 'cancelling' | 'completed' | 'cancelled' | 'failed' | 'steered';
export type TeamSlotWorkState = 'idle' | 'queued' | 'starting' | 'running' | 'paused' | 'blocked';
export type TeamSlotBlockedReason = 'runtime_starting' | 'runtime_failed' | 'removing' | 'session_stopped';
export type TeamMessageEnqueueStatus = 'accepted' | 'queued' | 'blocked_runtime_starting' | 'steered';

export type ITeamSlotWork = {
  slot_id: string;
  role: TeamRunTargetRole;
  state: TeamSlotWorkState;
  queued_foreground_count: number;
  queued_background_count: number;
  active_turn_id: string | null;
  active_turn_started_at_ms: number | null;
  active_turn_elapsed_ms: number | null;
  active_turn_slow: boolean | null;
  active_turn_slow_threshold_ms: number | null;
  blocked_reason: TeamSlotBlockedReason | null;
  team_run_id: string | null;
};

export type ITeamRunAck = {
  enqueue_status: TeamMessageEnqueueStatus;
  message_id: string;
  run: ITeamRunEvent;
};

/**
 * Mirror of the backend MCP `TeamSendMessageQueuedResponse` (agent-facing tool
 * result, not consumed by the renderer). Kept here so the additive `steered`
 * flag has a typed counterpart on this side of the bridge.
 */
export type ITeamSendMessageQueuedResponse = {
  team_run_id: string | null;
  target: ITeamSlotWork;
  message_id?: string;
  task_id?: string;
  /** BUG-046: folded into the target's already-running turn instead of queued. */
  steered?: boolean;
  started?: boolean;
  active_turn_id?: string;
  started_at_ms?: number;
};

export type ITeamInterruptAgentResponse = {
  outcome: 'interrupted' | 'queued_no_active_turn' | 'completed_race';
  interrupted_turn_id?: string;
  message_id: string;
  target: ITeamSlotWork;
};

export type ICancelTeamRunParams = {
  team_id: string;
  team_run_id: string;
  target_slot_id?: string;
  reason?: string;
};

export type ICancelTeamChildTurnParams = ICancelTeamRunParams & {
  slot_id: string;
};

export type IPauseTeamSlotParams = ICancelTeamChildTurnParams;

export type ITeamRunEvent = {
  team_id: string;
  team_run_id: string;
  source: 'user_message' | 'system_lifecycle';
  has_user_intervention: boolean;
  target_slot_id: string;
  target_role: TeamRunTargetRole;
  status: TeamRunStatus;
  queued_intent_count: number;
  starting_batch_count: number;
  running_batch_count: number;
  active_enqueue_lease_count: number;
  slot_work: ITeamSlotWork[];
};

export type ITeamRunStateResponse = {
  session_generation?: string | null;
  active_run: ITeamRunEvent | null;
  slot_work?: ITeamSlotWork[];
};

export type ITeamChildTurnEvent = {
  team_id: string;
  team_run_id: string;
  slot_id: string;
  role: TeamRunTargetRole;
  conversation_id: string;
  turn_id: string;
  status: TeamRunStatus;
  /** Mailbox rows this turn delivered (REQ-026, additive). */
  message_ids?: string[];
  /** Tasks promoted by this turn (REQ-026, additive). */
  task_ids?: string[];
  reason?: string;
  replacement_message_id?: string;
};

/**
 * IPC event pushed to the renderer whenever a single slot's work state
 * transitions, independently of any team run. `team.run*` events only carry
 * `slot_work` for slots bound to the active tracked run, so run-less work (e.g.
 * a leader self-wake draining its mailbox) would otherwise leave the per-slot
 * view stale. Consumers update the one slot verbatim.
 */
export type ITeamSlotWorkChangedEvent = {
  team_id: string;
  slot_work: ITeamSlotWork;
};

/** IPC event pushed to renderer when agent status changes */
export type ITeamAgentStatusEvent = {
  team_id: string;
  slot_id: string;
  status: BackendTeammateStatus;
  last_message?: string;
};

/** IPC event pushed to renderer when a new agent is spawned at runtime */
export type ITeamAgentSpawnedEvent = {
  team_id: string;
  assistant: TeamAssistant;
  /** @deprecated Use assistant. */
  agent?: TeamAssistant;
};

/** IPC event pushed to renderer when an agent is removed from the team */
export type ITeamAgentRemovedEvent = {
  team_id: string;
  slot_id: string;
};

/** IPC event pushed to renderer when an agent is renamed */
export type ITeamAgentRenamedEvent = {
  team_id: string;
  slot_id: string;
  name: string;
};

export type TeamAgentRuntimeStatus = 'dormant' | 'pending' | 'ready' | 'failed';

/** IPC event pushed to renderer when a team member runtime attach/warmup status changes */
export type ITeamAgentRuntimeStatusEvent = {
  team_id: string;
  slot_id: string;
  conversation_id: string;
  status: TeamAgentRuntimeStatus;
  error?: string;
};

/** IPC event pushed to renderer when the team list changes (created/removed/agent changes) */
export type ITeamListChangedEvent = {
  team_id: string;
  action: 'created' | 'removed' | 'renamed' | 'agent_added' | 'agent_removed';
};

/** IPC event pushed when a new team is created (backend `team.created` WS event) */
export type ITeamCreatedEvent = {
  team_id: string;
  team_name: string;
};

/** IPC event pushed when a team is removed */
export type ITeamRemovedEvent = {
  team_id: string;
};

/** IPC event pushed when a team is renamed */
export type ITeamRenamedEvent = {
  team_id: string;
  team_name: string;
};

/** IPC event for real-time teammate-to-teammate messages */
export type ITeamTeammateMessageEvent = {
  conversation_id: string;
  content: string;
  from_slot_id: string;
  from_name: string;
};

/** IPC event for streaming agent messages to renderer */
export type ITeamMessageEvent = {
  team_id: string;
  slot_id: string;
  type: string;
  data: unknown;
  msg_id: string;
  conversation_id: string;
};

/** Team-level session availability status. */
export type TeamSessionStatus = 'starting' | 'ready' | 'failed' | 'stopped';

/** Diagnostic phase for team session startup. */
export type TeamSessionPhase = 'loading_team' | 'starting_bridge' | 'attaching_agents' | 'recovering';

/** IPC event for team session lifecycle status. */
export type ITeamSessionStatusChangedEvent = {
  team_id: string;
  status: TeamSessionStatus;
  phase?: TeamSessionPhase;
  server_count?: number;
  error?: string;
};

/** Read-only mailbox message for the team activity view (matches backend TeamMailboxMessageResponse). */
export type ITeamMailboxMessage = {
  id: string;
  team_id: string;
  from_agent_id: string;
  to_agent_id: string;
  msg_type: string;
  content: string;
  summary?: string;
  files: string[];
  read: boolean;
  created_at: number;
};

/** Read-only task for the team activity view (matches backend TeamTaskResponse; no metadata). */
export type ITeamTaskItem = {
  id: string;
  team_id: string;
  subject: string;
  description?: string;
  status: string;
  owner?: string;
  blocked_by: string[];
  blocks: string[];
  created_at: number;
  updated_at: number;
  /**
   * REQ-036 additive: skills required by this task (P5-1064 §9.3.2 (7)):
   * `TeamTaskResponse.skills: string[]`, derived from `metadata.skills`.
   * Missing/empty → the task card renders no skills row. The UI also tolerates
   * `{ name, source }` objects (P5-1063 §1.2) for forward compatibility.
   */
  skills?: Array<string | TeamTaskSkill>;
};

/** Skill-request lifecycle status (P5-1064 §9.5). `expired` is tolerated additively (410 / legacy). */
export type TeamSkillRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'expired';

/** One member skill request (`TeamSkillRequestResponse`, P5-1064 §9.5). */
export type TeamSkillRequest = {
  id: string;
  team_id: string;
  requester_slot_id: string;
  requester_name?: string;
  /** Normalized bare skill names (sorted/deduped by the backend). Always an array on this side. */
  skills: string[];
  reason?: string;
  status: TeamSkillRequestStatus;
  created_at: number;
  updated_at?: number;
  decided_at?: number;
  decided_by_kind?: 'user' | 'lead';
  decided_by_slot_id?: string;
  decided_by_name?: string;
  decision_reason?: string;
  applied_skills?: string[];
  already_present_skills?: string[];
};

/** `GET /api/teams/{id}/skill-requests` response (P5-1064 §9.5). */
export type ITeamSkillRequestListResponse = {
  requests: TeamSkillRequest[];
  pending_count: number;
};

/** `POST /api/teams/{id}/skill-requests/{request_id}/decision` response (P5-1064 §9.5). */
export type ITeamSkillRequestDecisionResponse = {
  request: TeamSkillRequest;
  applied?: string[];
  already_present?: string[];
  member_skills?: string[];
  assigned_skills?: string[];
};

/** WS `team.skillRequestChanged` payload (P5-1064 §9.5). */
export type ITeamSkillRequestChangedEvent = {
  team_id: string;
  request: TeamSkillRequest;
  change: 'created' | 'decided' | 'cancelled';
};

/** WS `team.agentSkillsChanged` payload (P5-1064 §9.5). */
export type ITeamAgentSkillsChangedEvent = {
  team_id: string;
  slot_id: string;
  conversation_id: string;
  skills: string[];
  assigned_skills: string[];
  actor_kind: 'lead' | 'user' | 'member_request';
  actor_slot_id?: string;
  request_id?: string;
};

/** One entry of the unified team activity feed (matches backend TeamActivityItemResponse). */
export type ITeamActivityItem =
  | { kind: 'message'; created_at: number; id: string; message: ITeamMailboxMessage }
  | { kind: 'task'; created_at: number; id: string; task: ITeamTaskItem };

/** One keyset-paginated page of the unified activity feed. */
export type ITeamActivityPage = {
  items: ITeamActivityItem[];
  next_cursor?: { ts: number; id: string };
  has_more: boolean;
};

/** IPC event pushed when a Team task board item changes.
 *
 * The `task`/`change` fields carry the full payload used by the activity view;
 * the legacy `task_id`/`action` fields are kept optional for back-compat. */
export type ITeamTaskChangedEvent = {
  team_id: string;
  task_id?: string;
  action?: string;
  task?: ITeamTaskItem;
  change?: 'created' | 'updated';
};

/** IPC event pushed when a Team mailbox message is written or marked read. */
export type ITeamMailboxChangedEvent = {
  team_id: string;
  message: ITeamMailboxMessage;
  change: 'created' | 'read';
};

/** IPC event pushed when Team session lifecycle changes */
export type ITeamSessionChangedEvent = {
  team_id: string;
  status?: string;
  error?: string;
};

// ---------------------------------------------------------------------------
// REQ-055 team auto-continue (autonomy) contract
// ---------------------------------------------------------------------------

/** Stop reasons returned by the backend (`AutonomyStopReason`). */
export type TeamAutonomyStopReason =
  | 'goal_complete'
  | 'max_turns'
  | 'max_wall_clock'
  | 'no_progress'
  | 'error_terminal'
  | 'user_stop'
  | 'user_cancel'
  | 'long_running_declined';

export type TeamAutonomyBudget = {
  max_turns: number;
  max_wall_clock_hours: number;
  max_no_progress: number;
};

export type TeamLongRunningRequest = {
  request_id: string;
  reason?: string;
  requested_at: number;
};

/** Effective team autonomy snapshot (`GET /api/teams/{id}/autonomy`). */
export type TeamAutonomyStateResponse = {
  team_id: string;
  /** Effective value: the team's explicit opt-in AND the global switch. */
  enabled: boolean;
  /**
   * P5-1600: value of the global auto-continue switch. Missing (older backend or
   * cached snapshot) counts as on; only an explicit `false` hides the entry.
   */
  global_enabled?: boolean;
  paused: boolean;
  pause_reason?: string;
  long_running_mode: boolean;
  last_stop_reason?: TeamAutonomyStopReason;
  turns_used: number;
  wall_clock_started_at?: number;
  no_progress_count: number;
  last_continue_at?: number;
  budget: TeamAutonomyBudget;
  pending_request_id?: string;
  pending_long_running_request?: TeamLongRunningRequest;
  updated_at: number;
};

export type ITeamAutonomyContinuedEvent = {
  user_id: string;
  team_id: string;
  conversation_id: string;
  slot_id: string;
  turn_id?: string | null;
  turns_used: number;
  max_turns: number;
  long_running_mode: boolean;
  continued_at: number;
};

export type ITeamAutonomyStoppedEvent = {
  user_id: string;
  team_id: string;
  conversation_id?: string;
  reason: TeamAutonomyStopReason;
  turns_used: number;
  max_turns: number;
  long_running_mode: boolean;
  stopped_at: number;
};

export type ITeamAutonomyLongRunningRequestedEvent = {
  user_id: string;
  team_id: string;
  conversation_id: string;
  request_id: string;
  reason?: string;
  requested_at: number;
};

export type ITeamAutonomyStateChangedEvent = {
  user_id: string;
  team_id: string;
  state: TeamAutonomyStateResponse;
};
