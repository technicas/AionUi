import { describe, expect, it } from 'vitest';
import { createWebsearchServer } from '../../../../packages/desktop/src/process/resources/builtinMcp/websearchServer';

const handlers = {
  search: async () => [],
  fetch: async () => ({
    title: '',
    url: '',
    text: '',
    fetched_at: '',
    engine: '',
    citation: { title: '', url: '', fetched_at: '', engine: '' },
  }),
};

describe('websearch MCP protocol', () => {
  it('answers initialize with the server identity', async () => {
    const server = createWebsearchServer(handlers);
    const response = await server.handleMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '0' } },
    });
    expect(response?.result).toMatchObject({ serverInfo: { name: 'aionui-websearch' } });
  });

  it('lists web_search and web_fetch with their required fields', async () => {
    const server = createWebsearchServer(handlers);
    const response = await server.handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const tools =
      (response?.result as { tools: Array<{ name: string; inputSchema: { required?: string[] } }> } | undefined)
        ?.tools ?? [];
    const names = tools.map((tool) => tool.name);
    expect(names).toContain('web_search');
    expect(names).toContain('web_fetch');
    expect(tools.find((tool) => tool.name === 'web_search')?.inputSchema.required).toEqual(['query']);
    expect(tools.find((tool) => tool.name === 'web_fetch')?.inputSchema.required).toEqual(['url']);
  });
});
