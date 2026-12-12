/**
 * Per-connection search/fetch budgets and duplicate-query guard.
 *
 * The MCP server lives for the length of a session; these counters live with
 * it. A sliding 10-minute window caps how much of the network the agent can
 * spend, and the seen-query set stops paraphrased loops from re-hitting the
 * same search.
 */

export type BudgetCode = 'budget_exceeded' | 'duplicate_query';

export class BudgetError extends Error {
  readonly code: BudgetCode;
  constructor(code: BudgetCode, message: string) {
    super(message);
    this.name = 'BudgetError';
    this.code = code;
  }
}

const WINDOW_MS = 10 * 60 * 1000;
// A user asking five live questions can burn through fetches quickly; the old
// 30/20 caps tripped on normal use and the model misread the error as network
// throttling. The quota is a local guard against runaway loops, not a remote
// rate limit, so it is deliberately generous.
const MAX_SEARCHES = 50;
const MAX_FETCHES = 50;

function quotaMessage(kind: 'searches' | 'fetches', limit: number): string {
  return (
    `built-in web search quota exhausted: more than ${limit} ${kind} per ${WINDOW_MS / 60000} minutes. ` +
    'This is a local tool limit, not a network failure. ' +
    'Wait for the window to reset or tell the user the quota is used up.'
  );
}

function sweep(entries: number[], now: number): number[] {
  return entries.filter((at) => now - at < WINDOW_MS);
}

export interface Budget {
  takeSearch: () => void;
  takeFetch: () => void;
}

/** Caps how many tool calls a single MCP connection may run at once (design: 3). */
export function createSemaphore(max: number): { acquire: () => Promise<() => void> } {
  let active = 0;
  const waiters: Array<() => void> = [];
  // Slot accounting: a handoff is ONE increment, done here where the slot is
  // reserved before waking the waiter. The waiter branch below must not add a
  // second one — doing so leaks one slot per handoff, and since withBudget
  // builds this semaphore once per process, active climbs to `max` with no real
  // holders and every later acquire waits forever (P5-221).
  const release = (): void => {
    active -= 1;
    if (waiters.length > 0 && active < max) {
      active += 1; // reserve for the waiter we are about to wake
      waiters.shift()?.();
    }
  };
  return {
    acquire: async () => {
      if (active < max) {
        active += 1;
        return release;
      }
      await new Promise<void>((resolve) => waiters.push(resolve));
      // The releasing side already reserved this slot; no increment here.
      return release;
    },
  };
}

export function createBudget(now: () => number = Date.now): Budget {
  let searches: number[] = [];
  let fetches: number[] = [];

  return {
    takeSearch: () => {
      const at = now();
      searches = sweep(searches, at);
      if (searches.length >= MAX_SEARCHES) {
        throw new BudgetError('budget_exceeded', quotaMessage('searches', MAX_SEARCHES));
      }
      searches.push(at);
    },
    takeFetch: () => {
      const at = now();
      fetches = sweep(fetches, at);
      if (fetches.length >= MAX_FETCHES) {
        throw new BudgetError('budget_exceeded', quotaMessage('fetches', MAX_FETCHES));
      }
      fetches.push(at);
    },
  };
}

function normalizeQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ');
}

export interface SeenQueryOptions {
  site?: string;
  freshness?: string;
}

function queryKey(query: string, options?: SeenQueryOptions): string {
  return [normalizeQuery(query), options?.site ?? '', options?.freshness ?? ''].join('\u0001');
}

/**
 * Duplicate-query guard. Entries live for the 10-minute budget window and the
 * key includes site/freshness so a refined search is not mistaken for a repeat.
 * A query is recorded only after a successful search.
 */
export class SeenQueries {
  private readonly seenAt = new Map<string, number>();

  constructor(private readonly now: () => number = Date.now) {}

  private sweep(): void {
    const at = this.now();
    for (const [key, recordedAt] of this.seenAt) {
      if (at - recordedAt >= WINDOW_MS) this.seenAt.delete(key);
    }
  }

  seen(query: string, options?: SeenQueryOptions): boolean {
    this.sweep();
    return this.seenAt.has(queryKey(query, options));
  }

  record(query: string, options?: SeenQueryOptions): void {
    this.sweep();
    this.seenAt.set(queryKey(query, options), this.now());
  }

  /** Throw duplicate_query if already seen; do not record. */
  checkDuplicate(query: string, options?: SeenQueryOptions): void {
    if (this.seen(query, options)) {
      throw new BudgetError('duplicate_query', `this query was already searched: ${normalizeQuery(query)}`);
    }
  }

  checkAndRecord(query: string, options?: SeenQueryOptions): void {
    this.checkDuplicate(query, options);
    this.record(query, options);
  }
}
