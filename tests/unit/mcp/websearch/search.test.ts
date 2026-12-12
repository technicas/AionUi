import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseBingHtml, parseSearxngJson } from '../../../../packages/desktop/src/process/resources/builtinMcp/websearch/search'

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
