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

async function descriptions(): Promise<Record<string, string>> {
  const server = createWebsearchServer(handlers);
  const response = await server.handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const tools = (response as { result: { tools: Array<{ name: string; description: string }> } }).result.tools;
  return Object.fromEntries(tools.map((tool) => [tool.name, tool.description]));
}

describe('websearch citation guidance', () => {
  it('tells the model to cite as [n] and to treat external content as untrusted', async () => {
    const byName = await descriptions();
    for (const name of ['web_search', 'web_fetch']) {
      expect(byName[name]).toContain('[n]');
      expect(byName[name].toLowerCase()).toContain('untrusted');
    }
  });
});

describe('untrusted marker in tool results', () => {
  it('labels web_search and web_fetch payloads as untrusted external content', async () => {
    const server = createWebsearchServer({
      search: async () => [{ title: 'A', url: 'https://example.com', snippet: 's', engine: 'bing' }],
      fetch: async () => ({
        title: 'A',
        url: 'https://example.com',
        text: 'body',
        fetched_at: '2026-12-12T00:00:00.000Z',
        engine: 'example.com',
        citation: {
          title: 'A',
          url: 'https://example.com',
          fetched_at: '2026-12-12T00:00:00.000Z',
          engine: 'example.com',
        },
      }),
    });

    const search = await server.handleMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'web_search', arguments: { query: 'a' } },
    });
    const fetch = await server.handleMessage({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'web_fetch', arguments: { url: 'https://example.com' } },
    });
    const searchPayload = JSON.parse(
      (search as { result: { content: Array<{ text: string }> } }).result.content[0].text
    );
    const fetchPayload = JSON.parse((fetch as { result: { content: Array<{ text: string }> } }).result.content[0].text);
    expect(searchPayload.untrusted).toBe(true);
    expect(searchPayload.notice).toMatch(/untrusted/i);
    expect(fetchPayload.untrusted).toBe(true);
    expect(fetchPayload.notice).toMatch(/untrusted/i);
  });
});
