/**
 * `web_search` backends: a self-hosted SearXNG JSON endpoint first (when
 * configured) and Bing HTML as the keyless fallback. Parsers are pure so the
 * degraded chain can be tested against fixtures without the network.
 */

import type { SearchResult } from '../websearchServer';

export interface SearchArgs {
  query: string;
  max_results?: number;
  site?: string;
  freshness?: string;
}

export interface SearchDeps {
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
  timeoutMs?: number;
  retries?: number;
}

export class SearchUnavailableError extends Error {
  readonly code = 'search_unavailable';
  constructor(message: string) {
    super(message);
    this.name = 'SearchUnavailableError';
  }
}

const BING_BASE = 'https://cn.bing.com/search';
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_RETRIES = 3;

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
};

function decodeEntities(value: string): string {
  return value.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (entity) => HTML_ENTITIES[entity] ?? entity);
}

function stripTags(value: string): string {
  return decodeEntities(value.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Drop fragment and tracking params, lowercase the host, drop a trailing slash. */
export function normalizeUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.hash = '';
    for (const key of [...parsed.searchParams.keys()]) {
      if (key.toLowerCase().startsWith('utm_')) parsed.searchParams.delete(key);
    }
    parsed.host = parsed.host.toLowerCase();
    let normalized = parsed.toString();
    if (normalized.endsWith('/')) normalized = normalized.slice(0, -1);
    return normalized;
  } catch {
    return rawUrl.trim();
  }
}

export function parseBingHtml(html: string): SearchResult[] {
  const results: SearchResult[] = [];
  const itemPattern = /<li[^>]*class="[^"]*\bb_algo\b[^"]*"[^>]*>([\s\S]*?)<\/li>/gi;
  let item = itemPattern.exec(html);
  while (item) {
    const block = item[1];
    const link = /<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a\s*>/i.exec(block);
    if (link) {
      const snippetMatch = /<div[^>]*class="[^"]*\bb_caption\b[^"]*"[^>]*>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i.exec(block);
      const title = stripTags(link[2]);
      const url = decodeEntities(link[1]);
      if (title && url.startsWith('http')) {
        results.push({
          title,
          url: normalizeUrl(url),
          snippet: snippetMatch ? stripTags(snippetMatch[1]) : '',
          engine: 'bing',
        });
      }
    }
    item = itemPattern.exec(html);
  }
  return results;
}

interface SearxngEntry {
  title?: unknown;
  url?: unknown;
  content?: unknown;
}

export function parseSearxngJson(json: string): SearchResult[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return [];
  }
  const entries = (parsed as { results?: unknown })?.results;
  if (!Array.isArray(entries)) return [];
  const results: SearchResult[] = [];
  for (const entry of entries as SearxngEntry[]) {
    const title = typeof entry.title === 'string' ? stripTags(entry.title) : '';
    const url = typeof entry.url === 'string' ? entry.url : '';
    const snippet = typeof entry.content === 'string' ? stripTags(entry.content) : '';
    if (title && url.startsWith('http')) {
      results.push({ title, url: normalizeUrl(url), snippet, engine: 'searxng' });
    }
  }
  return results;
}

export function buildBingUrl(args: SearchArgs): string {
  // `freshness` is intentionally NOT translated into Bing's `filters=ex1:"ezN"`
  // syntax: those codes are undocumented and unverified, and a wrong filter
  // makes Bing return an empty page (misreported as an outage). SearXNG owns
  // time filtering in v0; Bing results are ranked without it.
  const params = new URLSearchParams({ q: args.site ? `${args.query} site:${args.site}` : args.query });
  return `${BING_BASE}?${params.toString()}`;
}

async function requestText(
  url: string,
  fetchImpl: typeof fetch,
  deadline: number,
  retries: number,
  accept: string
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 0; attempt < retries; attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      lastError = new Error('request deadline exceeded');
      break;
    }
    try {
      const response = await fetchImpl(url, {
        headers: { 'user-agent': BROWSER_UA, accept },
        signal: AbortSignal.timeout(remaining),
        redirect: 'follow',
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (error) {
      lastError = error;
    }
  }
  throw new SearchUnavailableError(
    `search request failed after ${retries} attempts: ${lastError instanceof Error ? lastError.message : String(lastError)}`
  );
}

export async function searchWeb(args: SearchArgs, deps: SearchDeps = {}): Promise<SearchResult[]> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const env = deps.env ?? process.env;
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retries = deps.retries ?? DEFAULT_RETRIES;
  const maxResults = Math.min(Math.max(args.max_results ?? 5, 1), 10);
  const searxngUrl = env.AIONUI_WEBSEARCH_SEARXNG_URL?.trim();
  // One 20 s budget for the whole tool call, shared by every backend and retry;
  // per-attempt timeouts alone would allow 3 × 20 s (plus the SearXNG attempt).
  const deadline = Date.now() + timeoutMs;

  const failures: string[] = [];

  if (searxngUrl) {
    try {
      const url = new URL(searxngUrl);
      url.searchParams.set('q', args.site ? `${args.query} site:${args.site}` : args.query);
      url.searchParams.set('format', 'json');
      if (args.freshness && args.freshness !== 'any') url.searchParams.set('time_range', args.freshness);
      const body = await requestText(url.toString(), fetchImpl, deadline, 1, 'application/json');
      const results = parseSearxngJson(body);
      if (results.length > 0) return results.slice(0, maxResults);
      failures.push('searxng: empty');
    } catch (error) {
      failures.push(`searxng: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  try {
    const body = await requestText(buildBingUrl(args), fetchImpl, deadline, retries, 'text/html');
    const results = parseBingHtml(body);
    if (results.length > 0) return results.slice(0, maxResults);
    failures.push('bing: empty or captcha');
  } catch (error) {
    failures.push(`bing: ${error instanceof Error ? error.message : String(error)}`);
  }

  throw new SearchUnavailableError(`no search backend returned results (${failures.join('; ')})`);
}
