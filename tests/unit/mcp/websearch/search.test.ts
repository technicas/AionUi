import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildBingUrl,
  parseBingHtml,
  parseSearxngJson,
  searchWeb,
} from '../../../../packages/desktop/src/process/resources/builtinMcp/websearch/search';

const fixture = (name: string): string => readFileSync(join(__dirname, 'fixtures', name), 'utf8');

describe('web_search parsers', () => {
  it('parses Bing result items into title, url and snippet', () => {
    const results = parseBingHtml(fixture('bing.html'));
    expect(results.length).toBeGreaterThanOrEqual(3);
    expect(results[0]).toMatchObject({ engine: 'bing' });
    expect(results[0].title.length).toBeGreaterThan(0);
    expect(results[0].url.startsWith('https://')).toBe(true);
    expect(results[0].snippet.length).toBeGreaterThan(0);
  });

  it('parses Bing results whose closing anchor tag spans a line break', () => {
    const html = [
      '<ol><li class="b_algo">',
      '<h2><a href="https://example.org/a"',
      '  >First result</a',
      '>',
      '</h2><div class="b_caption"><p>Snippet</p></div></li></ol>',
    ].join('\n');
    const results = parseBingHtml(html);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ title: 'First result', snippet: 'Snippet' });
    expect(results[0]?.url.startsWith('https://example.org/a')).toBe(true);
  });

  it('parses SearXNG JSON results', () => {
    const results = parseSearxngJson(fixture('searxng.json'));
    expect(results.length).toBe(3);
    expect(results[0]).toMatchObject({ engine: 'searxng', title: 'RTX 5060 Ti 16GB review' });
    expect(results[0].url).toBe('https://example.org/rtx-5060-ti-review');
  });

  it('returns an empty list for a captcha page', () => {
    expect(parseBingHtml(fixture('captcha.html'))).toEqual([]);
  });

  it('returns an empty list for empty input', () => {
    expect(parseBingHtml('')).toEqual([]);
    expect(parseSearxngJson('{}')).toEqual([]);
  });
});

describe('searchWeb degraded chain', () => {
  it('falls back to Bing when SearXNG returns no results', async () => {
    const fetchImpl = (async (input: string | URL) => {
      const url = String(input);
      if (url.includes('searx.example')) return new Response('{"results":[]}');
      return new Response(fixture('bing.html'));
    }) as typeof fetch;
    const results = await searchWeb(
      { query: 'rtx 5060 ti' },
      {
        fetchImpl,
        env: { AIONUI_WEBSEARCH_SEARXNG_URL: 'https://searx.example/search' },
        retries: 1,
      }
    );
    expect(results[0].engine).toBe('bing');
  });

  it('retries a failed request', async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      if (calls === 1) throw new Error('network');
      return new Response(fixture('bing.html'));
    }) as typeof fetch;
    const results = await searchWeb({ query: 'rtx' }, { fetchImpl, env: {}, retries: 2 });
    expect(results.length).toBeGreaterThan(0);
    expect(calls).toBe(2);
  });

  it('raises search_unavailable when every backend fails', async () => {
    const fetchImpl = (async () => {
      throw new Error('down');
    }) as typeof fetch;
    await expect(searchWeb({ query: 'x' }, { fetchImpl, env: {}, retries: 1 })).rejects.toMatchObject({
      code: 'search_unavailable',
    });
  });
});

describe('search deadline and freshness', () => {
  it('does not send an unverified freshness filter to Bing', () => {
    const url = buildBingUrl({ query: 'rtx 5060 ti', freshness: 'day' });
    expect(url).not.toContain('filters=');
    expect(url).toContain('rtx+5060+ti');
  });

  it('maps freshness to SearXNG time_range', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (input: string | URL) => {
      calls.push(String(input));
      return new Response('{"results":[{"title":"A","url":"https://example.com/a","content":"x"}]}');
    }) as typeof fetch;
    await searchWeb(
      { query: 'rtx', freshness: 'month' },
      { fetchImpl, env: { AIONUI_WEBSEARCH_SEARXNG_URL: 'https://searx.example/search' }, retries: 1 }
    );
    expect(calls[0]).toContain('time_range=month');
  });

  it('shares one deadline across all retry attempts', async () => {
    const fetchImpl = ((_input: string | URL, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      })) as typeof fetch;
    const started = Date.now();
    await expect(
      searchWeb({ query: 'deadline' }, { fetchImpl, env: {}, retries: 3, timeoutMs: 120 })
    ).rejects.toMatchObject({ code: 'search_unavailable' });
    expect(Date.now() - started).toBeLessThan(300);
  });
});
