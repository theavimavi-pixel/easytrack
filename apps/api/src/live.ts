// Polls the provider hub for the entities people are watching and feeds the answers into the live store.
// One round at a time: if the previous round is still running, the next one is skipped (never a pile-up of provider calls).
import type { Mode, Observation } from '../../../packages/contracts/src/trust.ts';
import type { Hub } from '../../../packages/providers/src/hub.ts';
import type { Use } from '../../../packages/providers/src/manifest.ts';

export interface Target { entityId: string; mode: Mode }
export interface PollSummary { polled: number; accepted: number; duplicate: number; outOfOrder: number; rejected: number; notLive: number; empty: number }
export interface PollerConfig {
  hub: Hub;
  use: Use; // what the data is for; the hub only calls providers whose licence allows it
  targets: () => Target[];
  ingest: (o: Observation) => { outcome: 'accepted' | 'duplicate' | 'out_of_order' | 'rejected' | 'not_live' };
}

const zero = (): PollSummary => ({ polled: 0, accepted: 0, duplicate: 0, outOfOrder: 0, rejected: 0, notLive: 0, empty: 0 });

export function createPoller(cfg: PollerConfig) {
  let running = false;
  async function tick(): Promise<PollSummary> {
    const sum = zero();
    if (running) return sum;
    running = true;
    try {
      for (const t of cfg.targets()) {
        sum.polled++;
        const res = await cfg.hub.query({ entityId: t.entityId, mode: t.mode, use: cfg.use });
        if (res.observations.length === 0) { sum.empty++; continue; }
        for (const o of res.observations) {
          const { outcome } = cfg.ingest(o);
          if (outcome === 'accepted') sum.accepted++;
          else if (outcome === 'duplicate') sum.duplicate++;
          else if (outcome === 'out_of_order') sum.outOfOrder++;
          else if (outcome === 'not_live') sum.notLive++;
          else sum.rejected++;
        }
      }
    } finally { running = false; }
    return sum;
  }
  function start(everyMs: number): () => void {
    const id = setInterval(() => { void tick(); }, everyMs);
    return () => clearInterval(id);
  }
  return { tick, start };
}
