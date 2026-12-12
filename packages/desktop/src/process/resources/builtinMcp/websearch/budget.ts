/**
 * Per-connection search/fetch budgets and duplicate-query guard.
 *
 * The MCP server lives for the length of a session; these counters live with
 * it. A sliding 10-minute window caps how much of the network the agent can
 * spend, and the seen-query set stops paraphrased loops from re-hitting the
 * same search.
 */

export type BudgetCode = 'budget_exceeded' | 'duplicate_query'

export class BudgetError extends Error {
  readonly code: BudgetCode
  constructor(code: BudgetCode, message: string) {
    super(message)
    this.name = 'BudgetError'
    this.code = code
  }
}

const WINDOW_MS = 10 * 60 * 1000
const MAX_SEARCHES = 30
const MAX_FETCHES = 20

function sweep(entries: number[], now: number): number[] {
  return entries.filter((at) => now - at < WINDOW_MS)
}

export interface Budget {
  takeSearch: () => void
  takeFetch: () => void
}

export function createBudget(now: () => number = Date.now): Budget {
  let searches: number[] = []
  let fetches: number[] = []

  return {
    takeSearch: () => {
      const at = now()
      searches = sweep(searches, at)
      if (searches.length >= MAX_SEARCHES) {
        throw new BudgetError('budget_exceeded', `more than ${MAX_SEARCHES} searches in ${WINDOW_MS / 60000} minutes`)
      }
      searches.push(at)
    },
    takeFetch: () => {
      const at = now()
      fetches = sweep(fetches, at)
      if (fetches.length >= MAX_FETCHES) {
        throw new BudgetError('budget_exceeded', `more than ${MAX_FETCHES} fetches in ${WINDOW_MS / 60000} minutes`)
      }
      fetches.push(at)
    },
  }
}

function normalizeQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * Duplicate-query guard. Entries persist for the MCP connection's lifetime:
 * a long session that re-asks the same question is still a loop worth stopping.
 */
export class SeenQueries {
  private readonly seenKeys = new Set<string>()

  seen(query: string): boolean {
    return this.seenKeys.has(normalizeQuery(query))
  }

  record(query: string): void {
    this.seenKeys.add(normalizeQuery(query))
  }

  checkAndRecord(query: string): void {
    if (this.seen(query)) {
      throw new BudgetError('duplicate_query', `this query was already searched: ${normalizeQuery(query)}`)
    }
    this.record(query)
  }
}
