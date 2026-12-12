import { describe, expect, it } from 'vitest';
import {
  createBudget,
  createSemaphore,
  SeenQueries,
} from '../../../../packages/desktop/src/process/resources/builtinMcp/websearch/budget';
import type { BudgetError } from '../../../../packages/desktop/src/process/resources/builtinMcp/websearch/budget';
import { withBudget } from '../../../../packages/desktop/src/process/resources/builtinMcp/websearchServer';

function fakeClock(start = 1_000_000) {
  let now = start;
  return { now: () => now, advance: (ms: number) => (now += ms) };
}

describe('search/fetch budget', () => {
  it('allows 50 searches in the window', () => {
    const budget = createBudget(fakeClock().now);
    for (let i = 0; i < 50; i += 1) budget.takeSearch();
  });

  it('rejects the 51st search with a quota message', () => {
    const budget = createBudget(fakeClock().now);
    for (let i = 0; i < 50; i += 1) budget.takeSearch();
    try {
      budget.takeSearch();
      throw new Error('expected budget_exceeded');
    } catch (error) {
      expect((error as BudgetError).code).toBe('budget_exceeded');
      const message = (error as Error).message;
      expect(message).toContain('local tool limit');
      expect(message).toContain('not a network failure');
    }
  });

  it('allows 50 fetches and rejects the 51st', () => {
    const budget = createBudget(fakeClock().now);
    for (let i = 0; i < 50; i += 1) budget.takeFetch();
    try {
      budget.takeFetch();
      throw new Error('expected budget_exceeded');
    } catch (error) {
      expect((error as BudgetError).code).toBe('budget_exceeded');
      expect((error as Error).message).toContain('local tool limit');
      expect((error as Error).message).toContain('not a network failure');
    }
  });

  it('does not regress the old 20-fetch limit', () => {
    const budget = createBudget(fakeClock().now);
    for (let i = 0; i < 21; i += 1) budget.takeFetch();
  });

  it('resets after the 10 minute window', () => {
    const clock = fakeClock();
    const budget = createBudget(clock.now);
    for (let i = 0; i < 50; i += 1) budget.takeSearch();
    clock.advance(10 * 60 * 1000 + 1);
    expect(() => budget.takeSearch()).not.toThrow();
  });
});

describe('seen queries', () => {
  it('detects a normalized duplicate', () => {
    const seen = new SeenQueries();
    expect(seen.seen('RTX 5060 Ti')).toBe(false);
    seen.record('RTX 5060 Ti');
    expect(seen.seen('rtx   5060 ti')).toBe(true);
    try {
      seen.checkAndRecord('rtx 5060 ti');
      throw new Error('expected duplicate_query');
    } catch (error) {
      expect((error as BudgetError).code).toBe('duplicate_query');
    }
  });

  it('distinct queries pass', () => {
    const seen = new SeenQueries();
    seen.record('rtx 5060 ti');
    expect(seen.seen('rtx 4070 ti super')).toBe(false);
  });
});

describe('budgeted handlers', () => {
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

  it('rejects a repeated query before calling the backend', async () => {
    const budgeted = withBudget(handlers);
    await budgeted.search({ query: 'RTX 5060 Ti' });
    await expect(budgeted.search({ query: 'rtx 5060 ti' })).rejects.toMatchObject({ code: 'duplicate_query' });
  });

  it('does not record a query whose search failed', async () => {
    let attempts = 0;
    const budgeted = withBudget({
      ...handlers,
      search: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error('transient network failure');
        return [];
      },
    });
    await expect(budgeted.search({ query: 'same query' })).rejects.toThrow('transient');
    await expect(budgeted.search({ query: 'same query' })).resolves.toEqual([]);
  });

  it('treats site and freshness variants as different queries', () => {
    const seen = new SeenQueries();
    seen.record('rtx 5060 ti', { site: 'nvidia.com' });
    expect(seen.seen('rtx 5060 ti', { site: 'nvidia.com' })).toBe(true);
    expect(seen.seen('rtx 5060 ti', { site: 'tomshardware.com' })).toBe(false);
    expect(seen.seen('rtx 5060 ti')).toBe(false);
  });
});

describe('concurrency cap', () => {
  it('never runs more than 3 tool calls at once', async () => {
    let active = 0;
    let maxActive = 0;
    const gate = () =>
      new Promise<void>((resolve) => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        setTimeout(() => {
          active -= 1;
          resolve();
        }, 5);
      });
    const budgeted = withBudget({
      search: async () => {
        await gate();
        return [];
      },
      fetch: async () => {
        await gate();
        return {
          title: '',
          url: '',
          text: '',
          fetched_at: '',
          engine: '',
          citation: { title: '', url: '', fetched_at: '', engine: '' },
        };
      },
    });

    await Promise.all(Array.from({ length: 6 }, (_, index) => budgeted.search({ query: `q${index}` })));
    expect(maxActive).toBeLessThanOrEqual(3);
  });
});

describe('semaphore slot handoff', () => {
  const withTimeout = <T>(promise: Promise<T>, label: string): Promise<T> =>
    Promise.race([
      promise,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`TIMEOUT: ${label}`)), 500)),
    ]);

  it('completes multiple rounds of over-capacity bursts without hanging', async () => {
    const semaphore = createSemaphore(3);
    let active = 0;
    let peak = 0;
    const runRound = (round: number) =>
      withTimeout(
        Promise.all(
          Array.from({ length: 6 }, async () => {
            const release = await semaphore.acquire();
            active += 1;
            peak = Math.max(peak, active);
            await new Promise((resolve) => setTimeout(resolve, 5));
            active -= 1;
            release();
          })
        ),
        `round ${round}`
      );

    await runRound(1);
    await runRound(2);
    await runRound(3);

    expect(peak).toBeLessThanOrEqual(3);
    const release = await withTimeout(semaphore.acquire(), 'post-burst acquire');
    release();
  });

  it('serves two rounds of concurrent budgeted searches', async () => {
    const budgeted = withBudget({
      search: async () => [],
      fetch: async () => ({
        title: '',
        url: '',
        text: '',
        fetched_at: '',
        engine: '',
        citation: { title: '', url: '', fetched_at: '', engine: '' },
      }),
    });
    const run = (prefix: string) =>
      withTimeout(
        Promise.all(Array.from({ length: 6 }, (_, index) => budgeted.search({ query: `${prefix}-${index}` }))),
        `${prefix} burst`
      );

    await run('round-one');
    await run('round-two');
  });
});
