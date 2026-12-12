/**
 * `web_fetch`: download a public page, strip chrome and scripts, return
 * readable text with citation metadata. SSRF guard rejects local and private
 * targets; blocked (captcha/login) pages are reported, never mined.
 */

import type { FetchResult } from '../websearchServer'

export interface FetchArgs {
  url: string
  max_tokens?: number
}

export interface FetchDeps {
  fetchImpl?: typeof fetch
  timeoutMs?: number
  maxBytes?: number
  now?: () => Date
}

export class FetchError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.name = 'FetchError'
    this.code = code
  }
}

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const DEFAULT_TIMEOUT_MS = 20_000
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024
const DEFAULT_MAX_TOKENS = 16_000
const CHARS_PER_TOKEN = 4
const BLOCK_MARKERS = [
  'captcha',
  'verify you are human',
  'select all squares',
  'access denied',
  'enable javascript and cookies',
  'sign in to continue',
]

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split('.').map((part) => Number(part))
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false
  const [a, b] = parts
  if (a === 10) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 169 && b === 254) return true
  if (a === 127) return true
  if (a === 0) return true
  return false
}

export function assertSafeUrl(rawUrl: string): void {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new FetchError('fetch_failed', `invalid url: ${rawUrl}`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new FetchError('fetch_failed', `refusing non-http url: ${parsed.protocol}`)
  }
  const host = parsed.hostname.toLowerCase()
  if (host === 'localhost' || host === '::1' || host === '[::1]' || host === '0.0.0.0') {
    throw new FetchError('fetch_failed', `refusing local host: ${host}`)
  }
  if (isPrivateIpv4(host)) {
    throw new FetchError('fetch_failed', `refusing private address: ${host}`)
  }
}

function extractTitle(html: string): string {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)
  return match ? match[1].replace(/\s+/g, ' ').trim() : ''
}

function toReadableText(html: string): string {
  const withoutChrome = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<(nav|header|footer|aside)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
  return withoutChrome
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

export async function fetchPage(args: FetchArgs, deps: FetchDeps = {}): Promise<FetchResult> {
  assertSafeUrl(args.url)
  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const maxBytes = deps.maxBytes ?? DEFAULT_MAX_BYTES
  const now = deps.now ?? (() => new Date())
  const maxTokens = Math.min(Math.max(args.max_tokens ?? DEFAULT_MAX_TOKENS, 500), 32_000)

  let response: Response
  try {
    response = await fetchImpl(args.url, {
      headers: { 'user-agent': BROWSER_UA, accept: 'text/html,application/xhtml+xml,text/plain' },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'follow',
    })
  } catch (error) {
    throw new FetchError('fetch_failed', error instanceof Error ? error.message : String(error))
  }

  if (!response.ok) {
    throw new FetchError('fetch_failed', `HTTP ${response.status}`)
  }

  const body = await response.text()
  if (body.length > maxBytes) {
    throw new FetchError('fetch_failed', `page exceeds ${maxBytes} bytes`)
  }

  const title = extractTitle(body)
  const text = toReadableText(body)
  const lower = text.toLowerCase()
  if (text.length < 400 && BLOCK_MARKERS.some((marker) => lower.includes(marker))) {
    throw new FetchError('blocked_page', 'the page requires a captcha or sign-in')
  }

  const engine = new URL(args.url).hostname
  const fetchedAt = now().toISOString()
  const truncated = text.slice(0, maxTokens * CHARS_PER_TOKEN)

  return {
    title,
    url: args.url,
    text: truncated,
    fetched_at: fetchedAt,
    engine,
    citation: { title, url: args.url, fetched_at: fetchedAt, engine },
  }
}
