/**
 * Default-mount rule for the built-in web search MCP.
 *
 * An explicit selection (an array, even empty) is what the desktop sends to the
 * backend. For aionrs conversations we add the websearch row so it is visibly
 * checked by default; the user can untick it, and the next send keeps their
 * explicit list. An `undefined` selection is left alone: the backend's
 * enabled-row fallback already includes the row, and forcing an explicit list
 * there would drop the other defaults.
 */

import { BUILTIN_WEBSEARCH_MCP_NAME } from './constants';

export interface McpMountCandidate {
  id: string;
  name: string;
  enabled: boolean;
  builtin?: boolean;
}

export interface DefaultMountContext {
  backend: string;
  servers: McpMountCandidate[];
  switchOn: boolean;
}

export function applyDefaultWebsearchMount(
  mcpIds: string[] | undefined,
  ctx: DefaultMountContext
): string[] | undefined {
  if (mcpIds === undefined) return undefined;
  if (!ctx.switchOn || ctx.backend !== 'aionrs') return mcpIds;
  const server = ctx.servers.find(
    (candidate) =>
      candidate.name === BUILTIN_WEBSEARCH_MCP_NAME && candidate.enabled !== false && candidate.builtin !== true
  );
  if (!server || mcpIds.includes(server.id)) return mcpIds;
  return [...mcpIds, server.id];
}
