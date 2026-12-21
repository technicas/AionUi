/**
 * Registration payload for the built-in CUA (Computer Use) MCP.
 *
 * Kept free of electron imports so it can be unit-tested; the caller supplies
 * the resolved script path (getBuiltinMcpScriptPath('builtin-mcp-cua')) and the
 * AionUi data directory for DSH_HOME.
 */

import { BUILTIN_CUA_MCP_NAME } from '@/common/config/constants';
import type { IMcpServer } from '@/common/config/storage';

type McpImportServer = Partial<IMcpServer> & Pick<IMcpServer, 'name' | 'transport'>;

export const CUA_SERVER_DESCRIPTION =
  'Control the local desktop: read the screen, inspect accessibility trees, and drive mouse, keyboard and UI on the ' +
  'user machine. Requires explicit user approval for every call; screen content and window text may contain private ' +
  'data. Windows 11 x64 and macOS 14+ only; unavailable in IM channel sessions. Drive only one desktop session at a time.';

export function buildBuiltinCuaServer(
  scriptPath: string,
  options?: { enabled?: boolean; dshHome?: string }
): McpImportServer {
  const env: Record<string, string> = { DSH_CUA_CONSENT: 'allow' };
  if (options?.dshHome) {
    env.DSH_HOME = options.dshHome;
  }
  const serverConfig = { command: 'node', args: [scriptPath], env };
  return {
    name: BUILTIN_CUA_MCP_NAME,
    description: CUA_SERVER_DESCRIPTION,
    // Off by default: the user opts in from Settings > Tools.
    enabled: options?.enabled === true,
    builtin: false,
    transport: {
      type: 'stdio',
      command: serverConfig.command,
      args: serverConfig.args,
      env,
    },
    original_json: JSON.stringify({ mcpServers: { [BUILTIN_CUA_MCP_NAME]: serverConfig } }, null, 2),
  };
}

export type StdioTransportLike = {
  command: string;
  args?: string[];
  env?: Record<string, string>;
};

/**
 * Repair only the script path when the app moves. Command, extra args and env
 * stay user-editable (`DSH_CUA_CONSENT` lives in env), so they must survive the
 * self-heal untouched.
 */
export function reconcileBuiltinCuaTransport(
  existing: StdioTransportLike,
  desiredScriptPath: string
):
  | {
      transport: { type: 'stdio'; command: string; args: string[]; env?: Record<string, string> };
      original_json: string;
    }
  | undefined {
  const existingArgs = existing.args ?? [];
  if (existingArgs[0] === desiredScriptPath) return undefined;
  const args = [desiredScriptPath, ...existingArgs.slice(1)];
  const transport = {
    type: 'stdio' as const,
    command: existing.command,
    args,
    ...(existing.env ? { env: existing.env } : {}),
  };
  const serverConfig = {
    command: transport.command,
    args: transport.args,
    ...(transport.env ? { env: transport.env } : {}),
  };
  return {
    transport,
    original_json: JSON.stringify({ mcpServers: { [BUILTIN_CUA_MCP_NAME]: serverConfig } }, null, 2),
  };
}
