/**
 * `web_fetch`: download a public page, strip chrome and scripts, return
 * readable text with citation metadata. The SSRF guard rejects local, private
 * and link-local targets — including IPv4-mapped IPv6, hostnames that resolve
 * to private addresses, and redirect chains that land on one. Blocked
 * (captcha/login) pages are reported, never mined.
 */

import { promises as dns } from 'node:dns';
import type { FetchResult } from '../websearchServer';

export interface FetchArgs {
  url: string;
  max_tokens?: number;
}

export interface FetchDeps {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
  now?: () => Date;
  lookupImpl?: (hostname: string) => Promise<Array<{ address: string; family: number }>>;
}

export class FetchError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'FetchError';
    this.code = code;
  }
}

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const DEFAULT_MAX_TOKENS = 16_000;
const MAX_REDIRECTS = 5;
const CHARS_PER_TOKEN = 4;
const BLOCK_MARKERS = [
  'captcha',
  'verify you are human',
  'select all squares',
  'access denied',
  'enable javascript and cookies',
  'sign in to continue',
];
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  return false;
}

function stripBrackets(host: string): string {
  return host.replace(/^\[/, '').replace(/\]$/, '');
}

function isPrivateAddress(hostname: string): boolean {
  const host = stripBrackets(hostname).toLowerCase();
  if (host === '::1' || host === '0:0:0:0:0:0:0:1') return true;
  // The unspecified address `::` (any spelling) is not a public destination.
  if (host === '::' || /^0(:0){7}$/.test(host)) return true;
  // IPv4-mapped IPv6: WHATWG normalizes `::ffff:127.0.0.1` to `::ffff:7f00:1`.
  // Reject every mapped form outright — public IPv4-mapped URLs are vanishingly
  // rare and the safe failure is to refuse.
  if (host.startsWith('::ffff:') || host.startsWith('0:0:0:0:0:ffff:')) return true;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(host);
  if (mapped) return isPrivateIpv4(mapped[1]);
  // IPv6 unique-local (fc00::/7) and link-local (fe80::/10)
  if (host.startsWith('fc') || host.startsWith('fd')) return true;
  if (/^fe[89ab]/.test(host)) return true;
  return isPrivateIpv4(host);
}

function isIpLiteral(host: string): boolean {
  return /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':');
}

export function assertSafeUrl(rawUrl: string): void {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new FetchError('fetch_failed', `invalid url: ${rawUrl}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new FetchError('fetch_failed', `refusing non-http url: ${parsed.protocol}`);
  }
  const host = stripBrackets(parsed.hostname).toLowerCase();
  if (host === 'localhost' || host === '0.0.0.0' || isPrivateAddress(host)) {
    throw new FetchError('fetch_failed', `refusing local or private host: ${host}`);
  }
}

async function assertSafeUrlResolved(
  rawUrl: string,
  lookupImpl: (hostname: string) => Promise<Array<{ address: string; family: number }>>
): Promise<void> {
  assertSafeUrl(rawUrl);
  const host = stripBrackets(new URL(rawUrl).hostname).toLowerCase();
  if (isIpLiteral(host)) return;
  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await lookupImpl(host);
  } catch {
    throw new FetchError('fetch_failed', `dns lookup failed: ${host}`);
  }
  if (addresses.length === 0) {
    throw new FetchError('fetch_failed', `dns lookup returned no addresses: ${host}`);
  }
  if (addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new FetchError('fetch_failed', `refusing host that resolves to a private address: ${host}`);
  }
}

function extractTitle(html: string): string {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return match ? match[1].replace(/\s+/g, ' ').trim() : '';
}

function toReadableText(html: string): string {
  const withoutChrome = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<(nav|header|footer|aside)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  return withoutChrome
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Read the response body with a hard byte cap. A streaming read stops as soon
 * as the cap is crossed, so a hostile multi-gigabyte page cannot be buffered in
 * memory before the size check (the design's 5 MB ceiling is a budget, not an
 * after-the-fact assertion).
 */
async function readTextCapped(response: Response, maxBytes: number): Promise<string> {
  const reader = response.body && typeof response.body.getReader === 'function' ? response.body.getReader() : undefined;
  if (!reader) {
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new FetchError('fetch_failed', `page exceeds ${maxBytes} bytes`);
    }
    return text;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch((): void => undefined);
        throw new FetchError('fetch_failed', `page exceeds ${maxBytes} bytes`);
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      /* already released by cancel */
    }
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function fetchPage(args: FetchArgs, deps: FetchDeps = {}): Promise<FetchResult> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const lookupImpl = deps.lookupImpl ?? ((hostname: string) => dns.lookup(hostname, { all: true }));
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = deps.maxBytes ?? DEFAULT_MAX_BYTES;
  const now = deps.now ?? (() => new Date());
  const maxTokens = Math.min(Math.max(args.max_tokens ?? DEFAULT_MAX_TOKENS, 500), 32_000);
  // One 20 s budget for the whole call, redirect chain included; a per-hop
  // timeout would allow 6 × 20 s for a slow redirector.
  const deadline = Date.now() + timeoutMs;

  let currentUrl = args.url;
  let response: Response | undefined;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertSafeUrlResolved(currentUrl, lookupImpl);
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      throw new FetchError('fetch_failed', `request timed out after ${timeoutMs} ms`);
    }
    try {
      response = await fetchImpl(currentUrl, {
        headers: { 'user-agent': BROWSER_UA, accept: 'text/html,application/xhtml+xml,text/plain' },
        signal: AbortSignal.timeout(remaining),
        redirect: 'manual',
      });
    } catch (error) {
      throw new FetchError('fetch_failed', error instanceof Error ? error.message : String(error));
    }
    if (!REDIRECT_STATUSES.has(response.status)) break;
    const location = response.headers.get('location');
    if (!location) throw new FetchError('fetch_failed', `redirect without location from ${currentUrl}`);
    currentUrl = new URL(location, currentUrl).toString();
    response = undefined;
  }
  if (!response) {
    throw new FetchError('fetch_failed', `too many redirects (more than ${MAX_REDIRECTS})`);
  }

  const isBlockStatus = response.status === 401 || response.status === 403 || response.status === 429;
  if (!response.ok && !isBlockStatus) {
    throw new FetchError('fetch_failed', `HTTP ${response.status}`);
  }

  let body: string;
  try {
    body = await readTextCapped(response, maxBytes);
  } catch (error) {
    // The 20 s AbortSignal also aborts a slow body, so an AbortError can surface
    // here. Keep the tool's error contract: every fetch failure carries the
    // stable fetch_failed code rather than leaking a protocol-level error.
    if (error instanceof FetchError) throw error;
    throw new FetchError('fetch_failed', error instanceof Error ? error.message : String(error));
  }

  const title = extractTitle(body);
  const text = toReadableText(body);
  const lower = text.toLowerCase();
  if ((isBlockStatus || text.length < 400) && BLOCK_MARKERS.some((marker) => lower.includes(marker))) {
    throw new FetchError('blocked_page', 'the page requires a captcha or sign-in');
  }
  if (isBlockStatus) {
    throw new FetchError('fetch_failed', `HTTP ${response.status}`);
  }

  const engine = new URL(currentUrl).hostname;
  const fetchedAt = now().toISOString();
  const truncated = text.slice(0, maxTokens * CHARS_PER_TOKEN);

  return {
    title,
    url: currentUrl,
    text: truncated,
    fetched_at: fetchedAt,
    engine,
    citation: { title, url: currentUrl, fetched_at: fetchedAt, engine },
  };
}
