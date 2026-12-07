import { mapAcpCommandsToSlashCommands } from '@/common/chat/slash/acpMapping';
import { isSlashCommandListEnabled } from '@/common/chat/slash/availability';
import type { SlashCommandItem } from '@/common/chat/slash/types';
import { ipcBridge } from '@/common';
import { ensureConversationRuntime } from '@/renderer/pages/conversation/utils/ensureConversationRuntime';
import {
  isAgentNotReadyError,
  SLASH_COMMANDS_EMPTY_RETRIES,
  SLASH_COMMANDS_RETRY_MS,
} from '@/renderer/utils/chat/slashCommandReadiness';
import { useEffect, useRef, useState } from 'react';

interface CacheEntry {
  commands: SlashCommandItem[];
  timestamp: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_CACHE_SIZE = 50;

const slashCommandCache = new Map<string, CacheEntry>();

function getCachedCommands(conversation_id: string): SlashCommandItem[] | null {
  const entry = slashCommandCache.get(conversation_id);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    slashCommandCache.delete(conversation_id);
    return null;
  }
  return entry.commands;
}

function setCachedCommands(conversation_id: string, commands: SlashCommandItem[]): void {
  // LRU eviction if cache is full
  if (slashCommandCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = slashCommandCache.keys().next().value;
    if (oldestKey) {
      slashCommandCache.delete(oldestKey);
    }
  }
  slashCommandCache.set(conversation_id, { commands, timestamp: Date.now() });
}

interface UseSlashCommandsOptions {
  conversation_type?: string;
  codexStatus?: string | null;
  /** When provided, changes to this value trigger a re-fetch. Used by ACP to
   *  re-fetch commands after the agent becomes active. */
  agentStatus?: string | null;
  /** Optional runtime preparation hook for team-owned conversations. */
  prepareRuntime?: () => Promise<void>;
}

export type SlashCommandCatalog = {
  commands: SlashCommandItem[];
  /** True while the catalogue is pending (waiting for the agent or retrying AGENT_NOT_READY). */
  loading: boolean;
};

/**
 * Command catalogue plus its readiness.
 *
 * Every platform sharing this hook (currently aionrs; ACP uses useAcpMessage)
 * needs the same behaviour: show "loading" while the agent has no catalogue
 * yet, retry the backend's retryable `AGENT_NOT_READY`, and swap in the list as
 * soon as it arrives. Cached commands are shown immediately without a spinner.
 */
export function useSlashCommandCatalog(
  conversation_id: string,
  options: UseSlashCommandsOptions = {}
): SlashCommandCatalog {
  const { conversation_type, codexStatus, agentStatus, prepareRuntime } = options;
  const canUseCachedCommands = isSlashCommandListEnabled({ conversation_type, codexStatus });
  const requestIdRef = useRef(0);
  const [commands, setCommands] = useState<SlashCommandItem[]>(() => {
    if (!canUseCachedCommands) return [];
    return getCachedCommands(conversation_id) || [];
  });
  const [loading, setLoading] = useState<boolean>(() => {
    if (!conversation_id || !canUseCachedCommands) return false;
    return !getCachedCommands(conversation_id);
  });

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    let isCancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let emptyRetries = 0;

    if (!conversation_id || !canUseCachedCommands) {
      setCommands([]);
      setLoading(false);
      return;
    }

    const cached = getCachedCommands(conversation_id);
    if (cached) {
      setCommands(cached);
      setLoading(false);
    } else {
      // Switching conversations must not display the previous catalogue while
      // the new one is still loading.
      setCommands([]);
      setLoading(true);
    }

    const load = async (): Promise<void> => {
      if (isCancelled) return;
      try {
        // Wait for the agent: the catalogue endpoint 404s until a live session
        // exists, and the hook must not report "empty" in the meantime.
        if (agentStatus === null || agentStatus === undefined) return;
        const runtimeReady = prepareRuntime ? prepareRuntime() : ensureConversationRuntime(conversation_id);
        await runtimeReady;
        const result = await ipcBridge.conversation.getSlashCommands.invoke({ conversation_id: conversation_id });
        if (isCancelled || requestId !== requestIdRef.current) return;
        if (!result || !Array.isArray(result) || result.length === 0) {
          // Empty 200 can mean "CLI still initialising", not "no commands".
          // Retry for a bounded window while keeping the loading state.
          if (emptyRetries < SLASH_COMMANDS_EMPTY_RETRIES) {
            emptyRetries += 1;
            retryTimer = setTimeout(() => {
              void load();
            }, SLASH_COMMANDS_RETRY_MS);
            return;
          }
          setCommands([]);
          setLoading(false);
          return;
        }
        const mapped: SlashCommandItem[] = mapAcpCommandsToSlashCommands(result);
        setCachedCommands(conversation_id, mapped);
        setCommands(mapped);
        setLoading(false);
      } catch (error) {
        if (isCancelled || requestId !== requestIdRef.current) return;
        if (isAgentNotReadyError(error)) {
          retryTimer = setTimeout(() => {
            void load();
          }, SLASH_COMMANDS_RETRY_MS);
          return;
        }
        console.error('[useSlashCommands] Failed to load slash commands:', error);
        setCommands([]);
        setLoading(false);
      }
    };

    void load();

    return () => {
      isCancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [conversation_id, canUseCachedCommands, codexStatus, conversation_type, agentStatus, prepareRuntime]);

  return { commands, loading };
}

/** Backwards-compatible wrapper for callers that only need the list. */
export function useSlashCommands(conversation_id: string, options: UseSlashCommandsOptions = {}) {
  return useSlashCommandCatalog(conversation_id, options).commands;
}
