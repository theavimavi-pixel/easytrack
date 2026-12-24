// DEV ONLY. Fake vehicles on a fake corridor. Every id starts with SIM- and every source with sim:
import type { Observation } from '../../../packages/contracts/src/trust.ts';

export const ROUTE: ReadonlyArray<readonly [number, number]> = [[28.61, 77.2], [28.63, 77.23], [28.65, 77.26], [28.67, 77.3]];
const LOOP_MS = 60_000;
const THIRD_STOPS_AFTER_MS = 20_000; // SIM-TRAIN-3 goes silent, to demonstrate stale -> unavailable

function along(p: number): [number, number] {
  const seg = (ROUTE.length - 1) * (p % 1);
  const i = Math.min(Math.floor(seg), ROUTE.length - 2);
  const f = seg - i;
  const a = ROUTE[i], b = ROUTE[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

export function simulateTick(tMs: number, nowMs: number): Observation[] {
  const p = (tMs % LOOP_MS) / LOOP_MS;
  const common = { receivedAt: nowMs, observedAt: nowMs };
  const [la1, lo1] = along(p);
  const [la2, lo2] = along((p + 0.3) % 1);
  const [la3, lo3] = along((p + 0.6) % 1);
  const out: Observation[] = [
    { ...common, entityId: 'SIM-TRAIN-1', mode: 'metro', lat: la1, lon: lo1, sourceId: 'sim:gps', method: 'gps', accuracyM: 8, confidence: 0.95, label: 'VERIFIED_LIVE_GPS' },
    { ...common, entityId: 'SIM-TRAIN-2', mode: 'rail', lat: la2, lon: lo2, sourceId: 'sim:crowd', method: 'crowdsourced', accuracyM: 50, confidence: 0.6, label: 'THIRD_PARTY_CROWDSOURCED' },
  ];
  if (tMs < THIRD_STOPS_AFTER_MS) {
    out.push({ ...common, entityId: 'SIM-TRAIN-3', mode: 'bus', lat: la3, lon: lo3, sourceId: 'sim:api', method: 'api', accuracyM: null, confidence: 0.8, label: 'OFFICIAL_API' });
  }
  return out;
}

export function startSimulator(ingest: (o: Observation) => unknown, now: () => number, everyMs = 2000): () => void {
  const t0 = now();
  const id = setInterval(() => { for (const o of simulateTick(now() - t0, now())) ingest(o); }, everyMs);
  return () => clearInterval(id);
}
