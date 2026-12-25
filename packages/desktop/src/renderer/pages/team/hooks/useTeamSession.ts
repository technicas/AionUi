// src/renderer/pages/team/hooks/useTeamSession.ts
import { ipcBridge } from '@/common';
import { fromBackendAssistant, normalizeTeamStatus } from '@/common/adapter/teamMapper';
import type { TeamAssistantInput } from '@/common/adapter/teamMapper';
import type {
  ITeamAgentRemovedEvent,
  ITeamAgentRenamedEvent,
  ITeamAgentRuntimeStatusEvent,
  ITeamAgentSpawnedEvent,
  ITeamAgentStatusEvent,
  ITeamSessionChangedEvent,
  ITeamSessionStatusChangedEvent,
  ITeamTaskChangedEvent,
  TeamAssistant,
  TeammateStatus,
  TTeam,
} from '@/common/types/team/teamTypes';
import { useCallback, useEffect, useRef, useState } from 'react';
import useSWR from 'swr';
import { revalidateAcpConfigOptions } from '@/renderer/hooks/agent/useAcpConfigOptions';
import { getConversationOrNull } from '@/renderer/pages/conversation/utils/conversationCache';
import { removeTeamAssistantWithCronCleanup } from '../utils/removeTeamAssistantWithCronCleanup';
import {
  applyTeamRuntimeStatusToMembershipMutationState,
  applyTeamSessionStatusToMembershipMutationState,
  createTeamMembershipMutationState,
  isTeamMembershipMutationBusy,
} from './teamMembershipMutationBusy';
import type { TeamWarmupPhase } from './useTeamWarmup';

type AgentStatusInfo = {
  slot_id: string;
  status: TeammateStatus;
  last_message?: string;
};

/**
 * Map a `team.agentSpawned` event payload into the renderer's `TeamAssistant`.
 * The WS event carries the raw backend `TeamAgentResponse` (role `lead`/`teammate`,
 * optional `status`, no mapped `context_reset`); malformed or incomplete payloads
 * return undefined so the caller falls back to an authoritative refetch.
 */
const parseSpawnedAssistant = (event: ITeamAgentSpawnedEvent): TeamAssistant | undefined => {
  const raw = (event as { assistant?: unknown; agent?: unknown }).assistant ?? (event as { agent?: unknown }).agent;
  if (!raw || typeof raw !== 'object') return undefined;
  const rawRole = (raw as { role?: unknown }).role;
  if (rawRole !== 'lead' && rawRole !== 'leader' && rawRole !== 'teammate') return undefined;
  try {
    const mapped = fromBackendAssistant(raw);
    if (!mapped.slot_id || !mapped.conversation_id || !mapped.assistant_backend || !mapped.assistant_name) {
      return undefined;
    }
    return mapped;
  } catch {
    return undefined;
  }
};

const upsertAssistant = (current: TTeam | undefined, assistant: TeamAssistant): TTeam | undefined => {
  if (!current || !Array.isArray(current.assistants)) return current;
  const existing = current.assistants.find((item) => item.slot_id === assistant.slot_id);
  if (!existing) {
    return { ...current, assistants: [...current.assistants, assistant] };
  }
  // The spawn frame comes from the roster row, not the live status/skill cache:
  // keep the last known status when the frame omits it and preserve local-only
  // fields that the frame does not carry.
  const merged: TeamAssistant = {
    ...existing,
    ...assistant,
    // The spawn frame is the raw roster row (not enriched like GET /teams):
    // never let its placeholder capability/absent icon overwrite the live values.
    context_reset: existing.context_reset,
    icon: existing.icon ?? assistant.icon,
    status: assistant.status_from_backend
      ? assistant.status
      : existing.status_from_backend
        ? existing.status
        : assistant.status,
    status_from_backend: Boolean(assistant.status_from_backend || existing.status_from_backend),
    pending_confirmations:
      (assistant.pending_confirmations ?? 0) > 0 ? assistant.pending_confirmations : existing.pending_confirmations,
    ...((assistant.skills ?? existing.skills) ? { skills: assistant.skills ?? existing.skills } : {}),
  };
  return {
    ...current,
    assistants: current.assistants.map((item) => (item.slot_id === assistant.slot_id ? merged : item)),
  };
};

export function useTeamSession(team: TTeam, warmupPhase?: TeamWarmupPhase) {
  const { mutate: mutateTeam } = useSWR(team.id ? `team/${team.id}` : null, () =>
    ipcBridge.team.get.invoke({ id: team.id })
  );

  const [statusMap, setStatusMap] = useState<Map<string, AgentStatusInfo>>(() => {
    return new Map(team.assistants.map((a) => [a.slot_id, { slot_id: a.slot_id, status: a.status }]));
  });
  const [membershipMutationState, setMembershipMutationState] = useState(createTeamMembershipMutationState);
  const membershipMutationBusy = isTeamMembershipMutationBusy(membershipMutationState);
  const knownSlotsRef = useRef<Set<string>>(new Set());

  // Keep the known-slot set aligned with the current roster snapshot; the spawn
  // handler also adds slots it patches so repeated frames do not re-refetch.
  useEffect(() => {
    knownSlotsRef.current = new Set(team.assistants.map((assistant) => assistant.slot_id));
  }, [team.assistants]);

  useEffect(() => {
    if (warmupPhase === 'ready' || warmupPhase === 'error') {
      setMembershipMutationState(createTeamMembershipMutationState());
    }
  }, [team.id, warmupPhase]);

  // Re-seed statusMap from every team snapshot: mount, SWR revalidation and
  // realtime reconnect. A status event fired before this page mounted was
  // previously lost forever and the badge stayed grey (P5-184).
  //
  // Merge rule: only a backend-provided status may correct the map. The mapper
  // collapses a missing field to 'idle', which must not overwrite a newer WS
  // value; a direct WS event still applies on top of whatever the snapshot left
  // behind (no timestamps are cached).
  useEffect(() => {
    setStatusMap((prev) => {
      const next = new Map<string, AgentStatusInfo>();
      for (const assistant of team.assistants) {
        const current = prev.get(assistant.slot_id);
        next.set(assistant.slot_id, {
          slot_id: assistant.slot_id,
          status: assistant.status_from_backend ? assistant.status : (current?.status ?? assistant.status),
          last_message: current?.last_message,
        });
      }

      if (next.size === prev.size) {
        let unchanged = true;
        for (const [slotId, entry] of next) {
          const current = prev.get(slotId);
          if (!current || current.status !== entry.status || current.last_message !== entry.last_message) {
            unchanged = false;
            break;
          }
        }
        if (unchanged) return prev;
      }
      return next;
    });
  }, [team.id, team.assistants]);

  useEffect(() => {
    const unsubStatus = ipcBridge.team.agentStatusChanged.on((event: ITeamAgentStatusEvent) => {
      if (event.team_id !== team.id) return;
      setStatusMap((prev) => {
        const next = new Map(prev);
        next.set(event.slot_id, {
          slot_id: event.slot_id,
          status: normalizeTeamStatus(event.status),
          last_message: event.last_message,
        });
        return next;
      });
    });

    const unsubSpawned = ipcBridge.team.agentSpawned.on((event: ITeamAgentSpawnedEvent) => {
      if (event.team_id !== team.id) return;
      const assistant = parseSpawnedAssistant(event);
      if (!assistant) {
        // Legacy/malformed payload: refetch the authoritative roster.
        void mutateTeam();
        return;
      }
      // Patch the SWR cache from the event payload instead of refetching; a
      // leader swap emits two frames (new + old leader), which previously
      // caused two extra GETs on top of setLeader's refetch (BUG-099 L4).
      const isNewSlot = !knownSlotsRef.current.has(assistant.slot_id);
      knownSlotsRef.current.add(assistant.slot_id);
      void mutateTeam((current: TTeam | undefined) => upsertAssistant(current, assistant), { revalidate: false });
      if (isNewSlot) {
        // A dynamically spawned member only exists as its raw frame so far;
        // refetch once so the enriched icon/context_reset/pending counts arrive.
        void mutateTeam();
      }
    });

    const unsubRemoved = ipcBridge.team.agentRemoved.on((event: ITeamAgentRemovedEvent) => {
      if (event.team_id !== team.id) return;
      void mutateTeam();
    });

    const unsubRenamed = ipcBridge.team.agentRenamed.on((event: ITeamAgentRenamedEvent) => {
      if (event.team_id !== team.id) return;
      void mutateTeam();
    });

    const unsubRuntimeStatus = ipcBridge.team.agentRuntimeStatusChanged.on((event: ITeamAgentRuntimeStatusEvent) => {
      if (event.team_id !== team.id) return;
      setMembershipMutationState((prev) =>
        applyTeamRuntimeStatusToMembershipMutationState(prev, event.slot_id, event.status)
      );
      // Dormant is the only runtime state with no other status source, so
      // surface it on the badge directly. pending/ready/failed stay driven by
      // agentStatusChanged plus the send-box runtime gate as before.
      if (event.status === 'dormant') {
        setStatusMap((prev) => {
          const next = new Map(prev);
          next.set(event.slot_id, { slot_id: event.slot_id, status: normalizeTeamStatus('dormant') });
          return next;
        });
        return;
      }
      if (event.status !== 'ready') return;
      void revalidateAcpConfigOptions(event.conversation_id);
    });

    const unsubSessionStatus = ipcBridge.team.sessionStatusChanged.on((event: ITeamSessionStatusChangedEvent) => {
      if (event.team_id !== team.id) return;
      setMembershipMutationState((prev) => applyTeamSessionStatusToMembershipMutationState(prev, event.status));
    });

    const unsubTaskChanged = ipcBridge.team.taskChanged.on((event: ITeamTaskChangedEvent) => {
      if (event.team_id !== team.id) return;
      void mutateTeam();
    });

    const unsubSessionChanged = ipcBridge.team.sessionChanged.on((event: ITeamSessionChangedEvent) => {
      if (event.team_id !== team.id) return;
      void mutateTeam();
    });

    // A reconnect means the WS stream may have dropped status events; refetch
    // so the merge effect above can correct the map from the snapshot.
    const unsubReconnected = ipcBridge.realtime.reconnected.on(() => {
      void mutateTeam();
    });

    // P5-1572: member rules are stored on the roster; refresh so a modal opened
    // after a Lead-tool edit prefills the latest text. Team-scoped only.
    const rulesUpdated = ipcBridge.team.assistantRulesUpdated;
    const unsubRulesUpdated = rulesUpdated?.on?.((event) => {
      if (event.team_id !== team.id) return;
      void mutateTeam();
    });

    return () => {
      unsubStatus();
      unsubSpawned();
      unsubRemoved();
      unsubRenamed();
      unsubRuntimeStatus();
      unsubSessionStatus();
      unsubTaskChanged();
      unsubSessionChanged();
      unsubReconnected();
      unsubRulesUpdated?.();
    };
  }, [team.id, mutateTeam]);

  const addAssistant = useCallback(
    async (assistant: TeamAssistantInput): Promise<TeamAssistant> => {
      const created = await ipcBridge.team.addAgent.invoke({ team_id: team.id, assistant });
      await mutateTeam();
      return created;
    },
    [team.id, mutateTeam]
  );

  const renameAssistant = useCallback(
    async (slot_id: string, new_name: string) => {
      await ipcBridge.team.renameAgent.invoke({ team_id: team.id, slot_id, new_name });
      await mutateTeam();
    },
    [team.id, mutateTeam]
  );

  const removeAssistant = useCallback(
    async (slot_id: string) => {
      await removeTeamAssistantWithCronCleanup({
        team,
        slot_id,
        getConversation: getConversationOrNull,
        removeCronJob: (job_id) => ipcBridge.cron.removeJob.invoke({ job_id }),
        removeAgent: (params) => ipcBridge.team.removeAgent.invoke(params),
      });
      await mutateTeam();
    },
    [team, mutateTeam]
  );

  const updateAssistantRules = useCallback(
    async (slot_id: string, rules: string) => {
      await ipcBridge.team.updateAgentRules.invoke({ team_id: team.id, slot_id, rules });
      await mutateTeam();
    },
    [team.id, mutateTeam]
  );

  const setLeaderRequestRef = useRef<Promise<void> | null>(null);
  const setLeader = useCallback(
    async (slot_id: string) => {
      // No optimistic update: the backend rejects active runs and the list
      // snapshot is the only source of truth for `role` (#4269).
      // Share the in-flight request so rapid double submits issue one PATCH.
      if (setLeaderRequestRef.current) {
        await setLeaderRequestRef.current;
        return;
      }
      const request = (async () => {
        await ipcBridge.team.setAgentRole.invoke({ team_id: team.id, slot_id, role: 'leader' });
        await mutateTeam();
      })();
      setLeaderRequestRef.current = request;
      try {
        await request;
      } finally {
        if (setLeaderRequestRef.current === request) {
          setLeaderRequestRef.current = null;
        }
      }
    },
    [team.id, mutateTeam]
  );

  return {
    statusMap,
    membershipMutationBusy,
    addAssistant,
    renameAssistant,
    removeAssistant,
    updateAssistantRules,
    setLeader,
    mutateTeam,
  };
}
