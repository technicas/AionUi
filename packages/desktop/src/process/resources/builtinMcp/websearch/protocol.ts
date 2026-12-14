/**
 * Minimal line-delimited JSON-RPC transport for a stdio MCP server.
 *
 * stdout is the protocol channel: every byte written there must be a single
 * JSON-RPC message on its own line. Diagnostics go to stderr.
 */

export type JsonRpcId = string | number;

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: JsonRpcId;
  method: string;
  params?: unknown;
}

export interface JsonRpcError {
  code: number;
  message: string;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id?: JsonRpcId;
  result?: unknown;
  error?: JsonRpcError;
}

export interface McpToolResult {
  content: Array<{ type: 'text'; text: string }>;
}

export interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  // The returned value is JSON-serialized into the MCP text content block.
  call: (args: unknown) => Promise<unknown>;
}

export interface McpServerLike {
  handleMessage: (message: JsonRpcRequest) => Promise<JsonRpcResponse | undefined>;
}

export interface ProtocolServer extends McpServerLike {
  runStdio: () => void;
}

const SUPPORTED_PROTOCOL_VERSION = '2024-11-05';

function toolCallResult(value: unknown): McpToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(value) }] };
}

export function createProtocolServer(options: { name: string; version: string; tools: McpTool[] }): ProtocolServer {
  const toolsByName = new Map(options.tools.map((tool) => [tool.name, tool]));

  const handleMessage = async (message: JsonRpcRequest): Promise<JsonRpcResponse | undefined> => {
    const id = message.id;
    switch (message.method) {
      case 'initialize':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: SUPPORTED_PROTOCOL_VERSION,
            capabilities: { tools: {} },
            serverInfo: { name: options.name, version: options.version },
          },
        };
      case 'notifications/initialized':
        return undefined;
      case 'tools/list':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            tools: options.tools.map((tool) => ({
              name: tool.name,
              description: tool.description,
              inputSchema: tool.inputSchema,
            })),
          },
        };
      case 'tools/call': {
        const params = (message.params ?? {}) as { name?: string; arguments?: unknown };
        const tool = params.name ? toolsByName.get(params.name) : undefined;
        if (!tool) {
          return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown tool: ${String(params.name)}` } };
        }
        try {
          return { jsonrpc: '2.0', id, result: toolCallResult(await tool.call(params.arguments ?? {})) };
        } catch (error) {
          const messageText = error instanceof Error ? error.message : String(error);
          // Domain errors carry a stable code; return them as tool results so the
          // agent can react to the code (retry, change query, stop) instead of a
          // generic JSON-RPC failure. Other errors stay protocol-level.
          const code = (error as { code?: unknown })?.code;
          if (typeof code === 'string') {
            return {
              jsonrpc: '2.0',
              id,
              result: {
                content: [{ type: 'text', text: JSON.stringify({ error: { code, message: messageText } }) }],
                isError: true,
              },
            };
          }
          return { jsonrpc: '2.0', id, error: { code: -32603, message: messageText } };
        }
      }
      default:
        return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${message.method}` } };
    }
  };

  const runStdio = (): void => {
    process.stdin.setEncoding('utf8');
    let buffer = '';
    const write = (response: JsonRpcResponse): void => {
      process.stdout.write(`${JSON.stringify(response)}\n`);
    };
    process.stdin.on('data', (chunk: string) => {
      buffer += chunk;
      let newline = buffer.indexOf('\n');
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf('\n');
        if (!line) continue;
        let message: JsonRpcRequest;
        try {
          message = JSON.parse(line) as JsonRpcRequest;
        } catch {
          process.stderr.write(`[builtin-mcp-websearch] invalid JSON line\n`);
          continue;
        }
        void handleMessage(message)
          .then((response) => {
            if (response) write(response);
          })
          .catch((error: unknown) => {
            process.stderr.write(`[builtin-mcp-websearch] handler failed: ${String(error)}\n`);
          });
      }
    });
  };

  return { handleMessage, runStdio };
}
