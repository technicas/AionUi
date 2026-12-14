import { describe, expect, it } from 'vitest';
import { createWebsearchServer } from '../../../../packages/desktop/src/process/resources/builtinMcp/websearchServer';

const failingSearch = async () => {
  throw Object.assign(new Error('this query was already searched'), { code: 'duplicate_query' });
};

const fetchHandlers = {
  search: failingSearch,
  fetch: async () => ({
    title: '',
    url: '',
    text: '',
    fetched_at: '',
    engine: '',
    citation: { title: '', url: '', fetched_at: '', engine: '' },
  }),
};

describe('websearch domain errors', () => {
  it('surfaces a domain error code in the tool result instead of a bare JSON-RPC error', async () => {
    const server = createWebsearchServer(fetchHandlers);
    const response = await server.handleMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'web_search', arguments: { query: 'RTX 5060 Ti' } },
    });
    expect(response?.error).toBeUndefined();
    const result = response?.result as { content: Array<{ text: string }>; isError?: boolean };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('duplicate_query');
  });
});
