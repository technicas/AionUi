/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Data hooks for REQ-036 team skills UI (P5-1064 §9.5/§9.6, P5-1063 §3.3).
 *
 * All hooks take the "backend capability missing → degrade" path: a missing
 * bridge method (older backend / partial test mocks) yields `supported: false`
 * with an empty view and no error, so the entry points hide instead of crashing.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useSWR from 'swr';

import { ipcBridge } from '@/common';
import type {
  ITeamSkillRequestDecisionResponse,
  ITeamSkillRequestListResponse,
  TeamAssistant,
  TeamMemberSkill,
  TeamSkillCatalogEntry,
  TeamSkillRequest,
} from '@/common/types/team/teamTypes';
import { getConversationOrNull } from '@/renderer/pages/conversation/utils/conversationCache';
import {
  classifySkillRequestError,
  memberSkillsFromConversationExtra,
  normalizeMemberSkills,
  skillsFromAgentSkillsChanged,
  splitSkillRequests,
} from './skillModel';

export type SkillRequestActionOutcome =
  | { kind: 'ok'; response: ITeamSkillRequestDecisionResponse }
  | { kind: 'already-handled' }
  | { kind: 'expired' }
  | { kind: 'not-found' }
  | { kind: 'forbidden' }
  | { kind: 'unknown-skill'; unknownSkills: string[]; detail?: string }
  | { kind: 'unavailable'; detail?: string }
  | { kind: 'error'; detail?: string; retryable: boolean };

export type UseTeamSkillRequestsResult = {
  pending: TeamSkillRequest[];
  processed: TeamSkillRequest[];
  loading: boolean;
  error?: string;
  pendingCount: number;
  /** False when the bridge lacks the skill-request endpoints (degrade: hide entry points). */
  supported: boolean;
  refresh: () => Promise<void>;
  approve: (id: string) => Promise<SkillRequestActionOutcome>;
  reject: (id: string, reason?: string) => Promise<SkillRequestActionOutcome>;
  /** True while any approve/reject is in flight (single-flight across the panel). */
  busy: boolean;
};

const EMPTY_LIST: ITeamSkillRequestListResponse = { requests: [], pending_count: 0 };

const upsertRequest = (list: TeamSkillRequest[], request: TeamSkillRequest): TeamSkillRequest[] => {
  const index = list.findIndex((item) => item.id === request.id);
  if (index === -1) return [request, ...list];
  const next = [...list];
  next[index] = request;
  return next;
};

const listFetcher = async (teamId: string): Promise<ITeamSkillRequestListResponse> => {
  const api = ipcBridge.team?.listSkillRequests;
  if (!api || typeof api.invoke !== 'function') return EMPTY_LIST;
  return api.invoke({ team_id: teamId, status: 'all', limit: 100 });
};

export const useTeamSkillRequests = (
  teamId: string | undefined,
  onMemberSkillsChanged?: () => void
): UseTeamSkillRequestsResult => {
  const supported = Boolean(teamId && ipcBridge.team?.listSkillRequests);
  const key = supported && teamId ? `team-skill-requests/${teamId}` : null;
  const { data, error, isLoading, mutate } = useSWR<ITeamSkillRequestListResponse>(key, () =>
    listFetcher(teamId as string)
  );

  const inFlightRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const onChangedRef = useRef(onMemberSkillsChanged);
  onChangedRef.current = onMemberSkillsChanged;

  // WS `team.skillRequestChanged` → update the SWR cache in place (no polling).
  useEffect(() => {
    if (!supported || !teamId) return;
    const channel = ipcBridge.team?.skillRequestChanged;
    if (!channel || typeof channel.on !== 'function') return;
    return channel.on((event) => {
      if (!event || event.team_id !== teamId || !event.request) return;
      void mutate(
        (current) => {
          const base = current ?? EMPTY_LIST;
          const requests =
            event.change === 'cancelled'
              ? upsertRequest(base.requests, { ...event.request, status: event.request.status ?? 'cancelled' })
              : upsertRequest(base.requests, event.request);
          return {
            requests,
            pending_count: requests.filter((item) => item.status === 'pending').length,
          };
        },
        { revalidate: false }
      );
      if (event.change === 'decided') onChangedRef.current?.();
    });
  }, [mutate, supported, teamId]);

  const refresh = useCallback(async () => {
    if (!key) return;
    await mutate();
  }, [key, mutate]);

  const decide = useCallback(
    async (id: string, decision: 'approve' | 'reject', reason?: string): Promise<SkillRequestActionOutcome> => {
      if (inFlightRef.current) return { kind: 'error', retryable: true };
      const api = ipcBridge.team?.decideSkillRequest;
      if (!teamId || !api || typeof api.invoke !== 'function') {
        return { kind: 'error', detail: 'skill request API unavailable', retryable: false };
      }
      inFlightRef.current = true;
      setBusy(true);
      try {
        const response = await api.invoke({
          team_id: teamId,
          request_id: id,
          decision,
          ...(reason !== undefined && reason.trim().length > 0 ? { reason: reason.trim() } : {}),
        });
        await mutate(
          (current) => {
            const base = current ?? EMPTY_LIST;
            const requests = upsertRequest(base.requests, response.request);
            return {
              requests,
              pending_count: requests.filter((item) => item.status === 'pending').length,
            };
          },
          { revalidate: false }
        );
        if (decision === 'approve') onChangedRef.current?.();
        void mutate();
        return { kind: 'ok', response };
      } catch (e) {
        const info = classifySkillRequestError(e);
        switch (info.kind) {
          case 'already-handled':
            void mutate();
            return { kind: 'already-handled' };
          case 'expired':
            void mutate();
            return { kind: 'expired' };
          case 'not-found':
            void mutate();
            return { kind: 'not-found' };
          case 'forbidden':
            return { kind: 'forbidden' };
          case 'unknown-skill':
            return { kind: 'unknown-skill', unknownSkills: info.unknownSkills ?? [], detail: info.detail };
          case 'unavailable':
            return { kind: 'unavailable', detail: info.detail };
          default:
            return { kind: 'error', detail: info.detail, retryable: info.retryable };
        }
      } finally {
        inFlightRef.current = false;
        setBusy(false);
      }
    },
    [mutate, teamId]
  );

  const approve = useCallback((id: string) => decide(id, 'approve'), [decide]);
  const reject = useCallback((id: string, reason?: string) => decide(id, 'reject', reason), [decide]);

  const requests = data?.requests ?? [];
  const { pending, processed } = useMemo(() => splitSkillRequests(requests), [requests]);

  return {
    pending,
    processed,
    loading: Boolean(key) && isLoading && !data,
    error: key && error ? (error instanceof Error ? error.message : String(error)) : undefined,
    pendingCount: pending.length,
    supported,
    refresh,
    approve,
    reject,
    busy,
  };
};

// ── optional skill catalog ──────────────────────────────────────────────────

const fetchTeamSkillCatalog = async (teamId: string): Promise<TeamSkillCatalogEntry[]> => {
  const api = ipcBridge.team?.listSkills;
  if (!api || typeof api.invoke !== 'function') return [];
  const result = await api.invoke({ team_id: teamId });
  return Array.isArray(result?.skills) ? result.skills : [];
};

export type TeamSkillCatalogState = {
  skills: TeamSkillCatalogEntry[];
  loading: boolean;
  failed: boolean;
  retry: () => Promise<void>;
};

/**
 * Skill catalog with its load state (P5-1761): the assign modal needs loading /
 * failed / retry on top of the entries. Shares the `team-skills/{teamId}` SWR key
 * with {@link useTeamSkillCatalog}, so both hooks read the same cache.
 */
export const useTeamSkillCatalogState = (teamId: string | undefined): TeamSkillCatalogState => {
  const supported = Boolean(teamId && ipcBridge.team?.listSkills);
  const { data, error, mutate } = useSWR<TeamSkillCatalogEntry[]>(
    supported && teamId ? `team-skills/${teamId}` : null,
    () => fetchTeamSkillCatalog(teamId as string)
  );
  const retry = useCallback(async () => {
    if (!supported || !teamId) return;
    await mutate();
  }, [mutate, supported, teamId]);
  const skills = data ?? [];
  return {
    skills,
    loading: Boolean(supported && teamId) && data === undefined && !error,
    failed: Boolean(supported && teamId && error),
    retry,
  };
};

export const useTeamSkillCatalog = (teamId: string | undefined): TeamSkillCatalogEntry[] =>
  useTeamSkillCatalogState(teamId).skills;

// ── member skills snapshot ──────────────────────────────────────────────────

type ConversationSkillsMap = Record<string, TeamMemberSkill[]>;

const fetchMemberConversationSkills = async (assistants: TeamAssistant[]): Promise<ConversationSkillsMap> => {
  const withConversation = assistants.filter((assistant) => Boolean(assistant.conversation_id));
  const entries = await Promise.all(
    withConversation.map(async (assistant) => {
      try {
        const conversation = await getConversationOrNull(assistant.conversation_id);
        const skills = memberSkillsFromConversationExtra(conversation?.extra);
        return [assistant.conversation_id, skills] as const;
      } catch {
        return [assistant.conversation_id, undefined] as const;
      }
    })
  );
  const map: ConversationSkillsMap = {};
  for (const [conversationId, skills] of entries) {
    if (skills) map[conversationId] = skills;
  }
  return map;
};

export type UseTeamMemberSkillsResult = {
  /** slot_id → skills. A slot is absent when nothing is known (degrade: hide indicators). */
  skillsBySlot: Map<string, TeamMemberSkill[]>;
  /** True when at least one data source exists (backend field or conversation snapshot). */
  supported: boolean;
  /** Replace a slot's skills locally after a successful mutation/event. */
  setSlotSkills: (slotId: string, skills: TeamMemberSkill[] | undefined) => void;
};

export const useTeamMemberSkills = (
  teamId: string | undefined,
  assistants: TeamAssistant[]
): UseTeamMemberSkillsResult => {
  const conversationIds = useMemo(
    () =>
      assistants
        .map((assistant) => assistant.conversation_id)
        .filter(Boolean)
        .toSorted(),
    [assistants]
  );
  const [overrides, setOverrides] = useState<Record<string, TeamMemberSkill[]>>({});
  const { data: fromConversations } = useSWR<ConversationSkillsMap>(
    teamId && conversationIds.length > 0 ? `team-member-skills/${teamId}/${conversationIds.join(',')}` : null,
    () => fetchMemberConversationSkills(assistants),
    { fallbackData: {} }
  );

  // Reset local overrides when the team changes.
  useEffect(() => {
    setOverrides({});
  }, [teamId]);

  // WS `team.agentSkillsChanged` → directly update that member's skills.
  useEffect(() => {
    if (!teamId) return;
    const channel = ipcBridge.team?.agentSkillsChanged;
    if (!channel || typeof channel.on !== 'function') return;
    return channel.on((event) => {
      if (!event || event.team_id !== teamId || !event.slot_id) return;
      const skills = skillsFromAgentSkillsChanged(event.skills ?? [], event.assigned_skills ?? []);
      setOverrides((current) => ({ ...current, [event.slot_id]: skills }));
    });
  }, [teamId]);

  const setSlotSkills = useCallback((slotId: string, skills: TeamMemberSkill[] | undefined) => {
    setOverrides((current) => {
      if (skills === undefined) {
        const next = { ...current };
        delete next[slotId];
        return next;
      }
      return { ...current, [slotId]: skills };
    });
  }, []);

  const skillsBySlot = useMemo(() => {
    const map = new Map<string, TeamMemberSkill[]>();
    let supported = false;
    for (const assistant of assistants) {
      if (Array.isArray(assistant.skills)) {
        supported = true;
        map.set(assistant.slot_id, normalizeMemberSkills(assistant.skills));
        continue;
      }
      const override = overrides[assistant.slot_id];
      if (override) {
        supported = true;
        map.set(assistant.slot_id, override);
        continue;
      }
      const fromConversation = fromConversations?.[assistant.conversation_id];
      if (fromConversation) {
        supported = true;
        map.set(assistant.slot_id, fromConversation);
      }
    }
    return { map, supported };
  }, [assistants, fromConversations, overrides]);

  return {
    skillsBySlot: skillsBySlot.map,
    supported: skillsBySlot.supported || Object.keys(overrides).length > 0,
    setSlotSkills,
  };
};
