// The provider hub. Order of checks for every provider, every query: mode, licence, simulated, breaker, then per attempt
// rate limit and budget. A skipped provider costs nothing. Labels come from the manifest, never from the adapter.
import { validateObservation } from '../../contracts/src/trust.ts';
import type { Mode, Observation } from '../../contracts/src/trust.ts';
import { checkUse, validateManifest } from './manifest.ts';
import type { ProviderManifest, Use } from './manifest.ts';
import { ProviderError, createBreaker, createBudget, createLimiter, withRetry, withTimeout } from './resilience.ts';

export interface RawObservation { entityId: string; lat: number | null; lon: number | null; observedAt: number; accuracyM?: number | null; confidence?: number }
export interface Adapter { fetch(q: { entityId: string; mode: Mode }): Promise<RawObservation[]> }
export type Reason = 'ok' | 'wrong_mode' | 'licence' | 'simulated_not_allowed' | 'breaker_open' | 'rate_limited' | 'budget' | 'error' | 'invalid' | 'no_data';
export interface Attempt { providerId: string; reason: Reason; detail?: string; calls?: number; dropped?: number }
export interface QueryResult { observations: Observation[]; providerId: string | null; attempts: Attempt[] }

export interface HubConfig {
  providers: Array<{ manifest: ProviderManifest; adapter: Adapter }>;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  allowSimulated?: boolean;
  timeoutMs?: number;
}

export function createHub(cfg: HubConfig) {
  const now = cfg.now ?? Date.now;
  const sleep = cfg.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const random = cfg.random ?? Math.random;
  const timeoutMs = cfg.timeoutMs ?? 8000;

  const errors = cfg.providers.flatMap((p) => validateManifest(p.manifest));
  const ids = cfg.providers.map((p) => p.manifest.id);
  if (new Set(ids).size !== ids.length) errors.push('duplicate provider ids');
  if (errors.length > 0) throw new Error(`invalid provider configuration: ${errors.join('; ')}`);

  const states = cfg.providers
    .map((p) => ({
      manifest: p.manifest, adapter: p.adapter,
      breaker: createBreaker({ failures: p.manifest.resilience.breakerFailures, openMs: p.manifest.resilience.breakerOpenMs, now }),
      limiter: createLimiter(p.manifest.limits.perMinute, now),
      budget: createBudget(p.manifest.limits.monthlyCap, p.manifest.limits.costPerCall, now),
      successes: 0, failures: 0, lastSuccessAt: null as number | null, lastFailureAt: null as number | null,
    }))
    .sort((a, b) => a.manifest.priority - b.manifest.priority || (a.manifest.id < b.manifest.id ? -1 : 1));
  type State = (typeof states)[number];
  const won = (s: State) => { s.breaker.success(); s.successes++; s.lastSuccessAt = now(); };
  const lost = (s: State) => { s.breaker.failure(); s.failures++; s.lastFailureAt = now(); };

  return {
    /** Fetch live observations for one entity for one stated use. Returns nothing (never a guess) if every provider is skipped or fails. */
    async query(q: { entityId: string; mode: Mode; use: Use }): Promise<QueryResult> {
      const attempts: Attempt[] = [];
      for (const s of states) {
        const m = s.manifest;
        if (!m.modes.includes(q.mode)) { attempts.push({ providerId: m.id, reason: 'wrong_mode' }); continue; }
        const gate = checkUse(m, q.use);
        if (!gate.ok) { attempts.push({ providerId: m.id, reason: 'licence', detail: gate.reason }); continue; }
        if (m.simulated && !cfg.allowSimulated) { attempts.push({ providerId: m.id, reason: 'simulated_not_allowed' }); continue; }
        if (!s.breaker.peek()) { attempts.push({ providerId: m.id, reason: 'breaker_open' }); continue; }
        s.breaker.take();
        let calls = 0;
        try {
          const raw = await withRetry(async () => {
            if (!s.limiter.peek()) throw new ProviderError('rate limit reached', false, 'rate_limited');
            if (!s.budget.peek()) throw new ProviderError('monthly budget reached', false, 'budget');
            s.limiter.take();
            s.budget.take();
            calls++;
            return withTimeout(s.adapter.fetch({ entityId: q.entityId, mode: q.mode }), timeoutMs);
          }, { attempts: m.resilience.attempts, baseDelayMs: m.resilience.baseDelayMs, sleep, random });

          const observations: Observation[] = [];
          let dropped = 0;
          for (const r of raw) {
            const o: Observation = {
              entityId: r.entityId, mode: q.mode, lat: r.lat, lon: r.lon, observedAt: r.observedAt, receivedAt: now(),
              sourceId: m.id, method: m.method, accuracyM: r.accuracyM ?? null,
              confidence: Math.min(m.defaultConfidence, r.confidence ?? m.defaultConfidence), label: m.label,
            };
            if (r.entityId === q.entityId && validateObservation(o, now()).ok) observations.push(o);
            else dropped++;
          }
          if (raw.length === 0) { won(s); attempts.push({ providerId: m.id, reason: 'no_data', calls }); continue; }
          if (observations.length === 0) { lost(s); attempts.push({ providerId: m.id, reason: 'invalid', calls, dropped }); continue; }
          won(s);
          attempts.push({ providerId: m.id, reason: 'ok', calls, dropped });
          return { observations, providerId: m.id, attempts };
        } catch (e) {
          const kind = e instanceof ProviderError ? e.kind : undefined;
          if (kind && calls === 0) { s.breaker.release(); attempts.push({ providerId: m.id, reason: kind }); continue; }
          lost(s);
          attempts.push({ providerId: m.id, reason: 'error', calls, detail: kind ? `${kind} after ${calls} call(s)` : String(e instanceof Error ? e.message : e).slice(0, 200) });
        }
      }
      return { observations: [], providerId: null, attempts };
    },

    isSimulated: (providerId: string): boolean => states.some((s) => s.manifest.id === providerId && s.manifest.simulated === true),

    health() {
      return states.map((s) => ({
        id: s.manifest.id, plan: s.manifest.plan, unit: s.manifest.limits.unit, breaker: s.breaker.state(), budget: s.budget.snapshot(),
        successes: s.successes, failures: s.failures, lastSuccessAt: s.lastSuccessAt, lastFailureAt: s.lastFailureAt,
      }));
    },
  };
}

export type Hub = ReturnType<typeof createHub>;
