import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseBingHtml, parseSearxngJson, searchWeb } from '../../../../packages/desktop/src/process/resources/builtinMcp/websearch/search'

const fixture = (name: string): string => readFileSync(join(__dirname, 'fixtures', name), 'utf8')

describe('web_search parsers', () => {
  it('parses Bing result items into title, url and snippet', () => {
    const results = parseBingHtml(fixture('bing.html'))
    expect(results.length).toBeGreaterThanOrEqual(3)
    expect(results[0]).toMatchObject({ engine: 'bing' })
    expect(results[0].title.length).toBeGreaterThan(0)
    expect(results[0].url.startsWith('https://')).toBe(true)
    expect(results[0].snippet.length).toBeGreaterThan(0)
  })

  it('parses SearXNG JSON results', () => {
    const results = parseSearxngJson(fixture('searxng.json'))
    expect(results.length).toBe(3)
    expect(results[0]).toMatchObject({ engine: 'searxng', title: 'RTX 5060 Ti 16GB review' })
    expect(results[0].url).toBe('https://example.org/rtx-5060-ti-review')
  })

  it('returns an empty list for a captcha page', () => {
    expect(parseBingHtml(fixture('captcha.html'))).toEqual([])
  })

  it('returns an empty list for empty input', () => {
    expect(parseBingHtml('')).toEqual([])
    expect(parseSearxngJson('{}')).toEqual([])
  })
})

describe('searchWeb degraded chain', () => {
  it('falls back to Bing when SearXNG returns no results', async () => {
    const fetchImpl = (async (input: string | URL) => {
      const url = String(input)
      if (url.includes('searx.example')) return new Response('{"results":[]}')
      return new Response(fixture('bing.html'))
    }) as typeof fetch
    const results = await searchWeb(
      { query: 'rtx 5060 ti' },
      {
        fetchImpl,
        env: { AIONUI_WEBSEARCH_SEARXNG_URL: 'https://searx.example/search' },
        retries: 1,
      }
    )
    expect(results[0].engine).toBe('bing')
  })

  it('retries a failed request', async () => {
    let calls = 0
    const fetchImpl = (async () => {
      calls += 1
      if (calls === 1) throw new Error('network')
      return new Response(fixture('bing.html'))
    }) as typeof fetch
    const results = await searchWeb({ query: 'rtx' }, { fetchImpl, env: {}, retries: 2 })
    expect(results.length).toBeGreaterThan(0)
    expect(calls).toBe(2)
  })

  it('raises search_unavailable when every backend fails', async () => {
    const fetchImpl = (async () => {
      throw new Error('down')
    }) as typeof fetch
    await expect(searchWeb({ query: 'x' }, { fetchImpl, env: {}, retries: 1 })).rejects.toMatchObject({
      code: 'search_unavailable',
    })
  })
})
