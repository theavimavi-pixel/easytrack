// Small, dependency-free building blocks. Every one takes an injectable clock so tests never wait.
export class ProviderError extends Error {
  retryable: boolean;
  kind?: 'rate_limited' | 'budget'; // set only by our own limits, never by a provider
  constructor(message: string, retryable = false, kind?: 'rate_limited' | 'budget') {
    super(message);
    this.name = 'ProviderError';
    this.retryable = retryable;
    this.kind = kind;
  }
}

/** Closed -> open after N consecutive failures -> half-open after openMs (one trial call) -> closed on success. */
export function createBreaker(o: { failures: number; openMs: number; now: () => number }) {
  let fails = 0;
  let openedAt: number | null = null;
  let trial = false;
  const state = (): 'closed' | 'open' | 'half_open' => (openedAt === null ? 'closed' : o.now() - openedAt >= o.openMs ? 'half_open' : 'open');
  return {
    state,
    peek: (): boolean => { const s = state(); return s === 'closed' || (s === 'half_open' && !trial); },
    take: (): void => { if (state() === 'half_open') trial = true; },
    release: (): void => { trial = false; }, // the trial never went out (our own limit stopped it)
    success: (): void => { fails = 0; openedAt = null; trial = false; },
    failure: (): void => { trial = false; fails++; if (fails >= o.failures || openedAt !== null) openedAt = o.now(); },
  };
}

/** Sliding one-minute window. perMinute null means unlimited. */
export function createLimiter(perMinute: number | null, now: () => number) {
  const hits: number[] = [];
  const prune = () => { const t = now(); while (hits.length > 0 && t - hits[0] >= 60_000) hits.shift(); };
  return {
    peek: (): boolean => { if (perMinute === null) return true; prune(); return hits.length < perMinute; },
    take: (): void => { if (perMinute !== null) hits.push(now()); },
  };
}

/** Spend per UTC calendar month. Providers bill by their own calendar, so set caps with a margin. */
export function createBudget(cap: number | null, costPerCall: number, now: () => number) {
  let month = '';
  let used = 0;
  const roll = () => { const m = new Date(now()).toISOString().slice(0, 7); if (m !== month) { month = m; used = 0; } };
  return {
    peek: (): boolean => { roll(); return cap === null || used + costPerCall <= cap; },
    take: (): void => { roll(); used += costPerCall; },
    snapshot: () => { roll(); return { month, used, cap, remaining: cap === null ? null : Math.max(0, cap - used) }; },
  };
}

/** Retries only errors marked retryable, with exponential backoff and jitter. */
export async function withRetry<T>(fn: () => Promise<T>, o: { attempts: number; baseDelayMs: number; sleep: (ms: number) => Promise<void>; random: () => number }): Promise<T> {
  let last: unknown;
  for (let i = 0; i < o.attempts; i++) {
    try { return await fn(); } catch (e) {
      last = e;
      if (!(e instanceof ProviderError && e.retryable) || i === o.attempts - 1) break;
      await o.sleep(Math.round(o.baseDelayMs * 2 ** i * (0.5 + o.random() / 2)));
    }
  }
  throw last;
}

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new ProviderError('timeout', true)), ms); });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}
