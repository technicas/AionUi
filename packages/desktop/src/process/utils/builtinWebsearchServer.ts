/**
 * Registration payload for the built-in web search MCP.
 *
 * Kept free of electron imports so it can be unit-tested; the caller supplies
 * the resolved script path (getBuiltinMcpScriptPath('builtin-mcp-websearch')).
 */

import { BUILTIN_WEBSEARCH_MCP_NAME } from '@/common/config/constants';
import type { IMcpServer } from '@/common/config/storage';

type McpImportServer = Partial<IMcpServer> & Pick<IMcpServer, 'name' | 'transport'>;

export function buildBuiltinWebsearchServer(scriptPath: string): McpImportServer {
  const serverConfig = { command: 'node', args: [scriptPath] };
  return {
    name: BUILTIN_WEBSEARCH_MCP_NAME,
    description:
      'Search the public web and read pages. Keyless: self-hosted SearXNG when configured, else Bing. ' +
      'Use web_search for results and web_fetch to read a page; cite sources as [n].',
    enabled: true,
    builtin: false,
    transport: {
      type: 'stdio',
      command: serverConfig.command,
      args: serverConfig.args,
    },
    original_json: JSON.stringify({ mcpServers: { [BUILTIN_WEBSEARCH_MCP_NAME]: serverConfig } }, null, 2),
  };
}

export interface StdioTransportLike {
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

/**
 * Repair only the script path when the app moves. Command, extra args and env
 * are user-editable in the MCP settings (env is how a SearXNG URL is
 * configured), so they must survive the self-heal untouched.
 */
export function reconcileBuiltinWebsearchTransport(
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
    original_json: JSON.stringify({ mcpServers: { [BUILTIN_WEBSEARCH_MCP_NAME]: serverConfig } }, null, 2),
  };
}
