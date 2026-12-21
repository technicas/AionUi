/**
 * Default-mount rule for the built-in CUA (Computer Use) MCP.
 *
 * Unlike websearch (aionrs only), CUA is a cross-backend capability: once the
 * user explicitly enables it, new conversations on supported backends get the
 * row checked by default. An `undefined` selection is left alone (backend
 * enabled-row fallback), and assistant `fixed` MCP lists are respected as
 * explicit configuration. The user can untick the row; the next send keeps
 * their explicit list.
 */

import { BUILTIN_CUA_MCP_NAME } from './constants';

export type CuaMountCandidate = {
  id: string;
  name: string;
  enabled: boolean;
  builtin?: boolean;
};

export type CuaDefaultMountContext = {
  backend: string;
  servers: CuaMountCandidate[];
  switchOn: boolean;
  /** Assistant `defaults.mcps.mode`; `fixed` keeps the assistant's explicit list untouched. */
  assistantMcpMode?: string;
};

export function applyDefaultCuaMount(mcpIds: string[] | undefined, ctx: CuaDefaultMountContext): string[] | undefined {
  if (mcpIds === undefined) return undefined;
  if (!ctx.switchOn) return mcpIds;
  if (!ctx.backend || ctx.backend === 'team') return mcpIds;
  if (ctx.assistantMcpMode === 'fixed') return mcpIds;
  const server = ctx.servers.find(
    (candidate) => candidate.name === BUILTIN_CUA_MCP_NAME && candidate.enabled !== false && candidate.builtin !== true
  );
  if (!server || mcpIds.includes(server.id)) return mcpIds;
  return [...mcpIds, server.id];
}
