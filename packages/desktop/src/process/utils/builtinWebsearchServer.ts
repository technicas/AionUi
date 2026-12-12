/**
 * Registration payload for the built-in web search MCP.
 *
 * Kept free of electron imports so it can be unit-tested; the caller supplies
 * the resolved script path (getBuiltinMcpScriptPath('builtin-mcp-websearch')).
 */

import { BUILTIN_WEBSEARCH_MCP_NAME } from '@/common/config/constants'
import type { IMcpServer } from '@/common/config/storage'

type McpImportServer = Partial<IMcpServer> & Pick<IMcpServer, 'name' | 'transport'>

export function buildBuiltinWebsearchServer(scriptPath: string): McpImportServer {
  const serverConfig = { command: 'node', args: [scriptPath] }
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
  }
}
