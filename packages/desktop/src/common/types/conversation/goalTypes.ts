/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TeamAutonomyBudget, TeamAutonomyStopReason } from '../team/teamTypes';

/** Lifecycle status of a solo conversation Goal (wire: snake_case). */
export type ConversationGoalStatus = 'active' | 'paused' | 'completed' | 'stopped';

/** Public Goal state returned by the HTTP API and `goal.stateChanged`. */
export type ConversationGoalDto = {
  conversation_id: string;
  text: string;
  done_criteria?: string;
  status: ConversationGoalStatus;
  pause_reason?: string;
  last_stop_reason?: TeamAutonomyStopReason;
  turns_used: number;
  wall_clock_started_at?: number;
  no_progress_count: number;
  last_continue_at?: number;
  budget: TeamAutonomyBudget;
  epoch: number;
  created_at: number;
  updated_at: number;
  completed_at?: number;
};

/** `GET/PUT /api/conversations/{id}/goal` response; `goal: null` = no Goal. */
export type ConversationGoalStateResponse = {
  conversation_id: string;
  goal: ConversationGoalDto | null;
};

export type CreateOrUpdateConversationGoalRequest = {
  text: string;
  done_criteria?: string;
};

export type DeleteConversationGoalResponse = {
  deleted: boolean;
};

export type GoalStateChangedPayload = {
  user_id?: string;
  conversation_id: string;
  goal: ConversationGoalDto | null;
};

export type GoalContinuedPayload = {
  user_id?: string;
  conversation_id: string;
  /** Budget epoch this frame belongs to, matching `ConversationGoalDto.epoch`. Pre-epoch frames omit it (undefined) or send 0 (unknown). */
  epoch?: number;
  turn_id?: string | null;
  turns_used: number;
  max_turns: number;
  origin: string;
  continued_at: number;
};

export type GoalStoppedPayload = {
  user_id?: string;
  conversation_id: string;
  /** Budget epoch this frame belongs to, matching `ConversationGoalDto.epoch`. Pre-epoch frames omit it (undefined) or send 0 (unknown). */
  epoch?: number;
  reason: TeamAutonomyStopReason;
  turns_used: number;
  max_turns: number;
  stopped_at: number;
};

export const GOAL_EVENT_STATE_CHANGED = 'goal.stateChanged';
export const GOAL_EVENT_CONTINUED = 'goal.continued';
export const GOAL_EVENT_STOPPED = 'goal.stopped';

export const GOAL_ERROR_UNSUPPORTED_CONVERSATION = 'GOAL_UNSUPPORTED_CONVERSATION';
export const GOAL_ERROR_NOT_FOUND = 'GOAL_NOT_FOUND';
export const GOAL_ERROR_INVALID_STATE = 'GOAL_INVALID_STATE';
export const GOAL_ERROR_INVALID_INPUT = 'GOAL_INVALID_INPUT';

export const DEFAULT_GOAL_BUDGET: TeamAutonomyBudget = {
  max_turns: 50,
  max_wall_clock_hours: 4,
  max_no_progress: 3,
};
