import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { assertSafeUrl, fetchPage } from '../../../../packages/desktop/src/process/resources/builtinMcp/websearch/fetch'

const fixture = (name: string): string => readFileSync(join(__dirname, 'fixtures', name), 'utf8')

describe('web_fetch safety', () => {
  it.each([
    'file:///C:/Windows/win.ini',
    'http://localhost:3000/',
    'http://127.0.0.1/',
    'http://10.0.0.1/',
    'http://192.168.0.1/',
    'http://169.254.169.254/latest/meta-data',
    'http://[::1]/',
    'http://[::ffff:127.0.0.1]:8080/',
    'http://[fc00::1]/',
    'http://[fe80::1]/',
  ])('rejects %s', (url) => {
    expect(() => assertSafeUrl(url)).toThrow()
  })

  it('accepts a public https url', () => {
    expect(() => assertSafeUrl('https://example.com/page')).not.toThrow()
  })

  it('rejects a public hostname that resolves to a private address', async () => {
    const lookup = async () => [{ address: '127.0.0.1', family: 4 }]
    await expect(
      fetchPage({ url: 'https://localtest.me/' }, { lookupImpl: lookup as never })
    ).rejects.toMatchObject({ code: 'fetch_failed' })
  })

  it('refuses a redirect that points at a private address', async () => {
    const fetchImpl = (async (input: string | URL) => {
      const url = String(input)
      if (url === 'https://example.com/start') {
        return new Response('', { status: 302, headers: { location: 'http://127.0.0.1/secret' } })
      }
      return new Response('secret', { status: 200 })
    }) as typeof fetch
    const lookupImpl = async () => [{ address: '93.184.216.34', family: 4 }]
    await expect(
      fetchPage({ url: 'https://example.com/start' }, { fetchImpl, lookupImpl: lookupImpl as never })
    ).rejects.toMatchObject({
      code: 'fetch_failed',
    })
  })
  it('reports a captcha page as blocked_page', async () => {
    const fetchImpl = (async () => new Response(fixture('captcha.html'), { status: 200 })) as typeof fetch
    const lookupImpl = async () => [{ address: '93.184.216.34', family: 4 }]
    await expect(
      fetchPage({ url: 'https://example.com/captcha' }, { fetchImpl, lookupImpl: lookupImpl as never })
    ).rejects.toMatchObject({ code: 'blocked_page' })
  })
})

describe('web_fetch extraction', () => {
  it('strips scripts and chrome, truncates, and returns citation metadata', async () => {
    const fetchImpl = (async () =>
      new Response(fixture('article.html'), { status: 200, headers: { 'content-type': 'text/html' } })) as typeof fetch
    const lookupImpl = async () => [{ address: '93.184.216.34', family: 4 }]
    const result = await fetchPage(
      { url: 'https://example.com/review', max_tokens: 200 },
      { fetchImpl, lookupImpl: lookupImpl as never }
    )

    expect(result.text).not.toContain('<script')
    expect(result.text).not.toContain('Home | News')
    expect(result.text.length).toBeLessThanOrEqual(200 * 4)
    expect(result.title).toBe('RTX 5060 Ti review')
    expect(result.citation).toMatchObject({
      title: 'RTX 5060 Ti review',
      url: 'https://example.com/review',
      engine: expect.any(String),
      fetched_at: expect.any(String),
    })
  })
})
