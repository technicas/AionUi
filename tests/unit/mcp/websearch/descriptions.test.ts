import { describe, expect, it } from 'vitest'
import { createWebsearchServer } from '../../../../packages/desktop/src/process/resources/builtinMcp/websearchServer'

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
}

async function descriptions(): Promise<Record<string, string>> {
  const server = createWebsearchServer(handlers)
  const response = await server.handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
  const tools = (response?.result as { tools: Array<{ name: string; description: string }> }).tools
  return Object.fromEntries(tools.map((tool) => [tool.name, tool.description]))
}

describe('websearch citation guidance', () => {
  it('tells the model to cite as [n] and to treat external content as untrusted', async () => {
    const byName = await descriptions()
    for (const name of ['web_search', 'web_fetch']) {
      expect(byName[name]).toContain('[n]')
      expect(byName[name].toLowerCase()).toContain('untrusted')
    }
  })
})
