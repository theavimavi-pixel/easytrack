// Fare engine. A fare is only ever shown from a versioned table with provenance; unverified tables are withheld by default.
import { validateProvenance } from './model.ts';
import type { Provenance } from './model.ts';
import type { Route } from './route.ts';

export type FareRule =
  | { kind: 'distance_slabs'; slabs: ReadonlyArray<{ upToKm: number; fare: number }> } // first slab with distance <= upToKm
  | { kind: 'matrix'; fares: Readonly<Record<string, number>> } // key "fromStationId|toStationId"
  | { kind: 'flat'; fare: number };

export interface FareTable {
  id: string; networkId: string;
  effectiveFrom: string; effectiveTo: string | null; // YYYY-MM-DD, effectiveTo exclusive
  status: 'verified' | 'unverified';
  source: Provenance;
  rule: FareRule;
}

export type FareStatus = 'VERIFIED' | 'UNVERIFIED_ESTIMATE' | 'WITHHELD_UNVERIFIED' | 'UNAVAILABLE';
export interface FareResult { amount: number | null; currency: 'INR'; status: FareStatus; tableId: string | null; reason: string | null }

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function validateFareTable(t: FareTable): string[] {
  const e = validateProvenance(t.source, `fare table ${t.id}`);
  if (!DATE.test(t.effectiveFrom)) e.push(`${t.id}: effectiveFrom must be YYYY-MM-DD`);
  if (t.effectiveTo !== null && (!DATE.test(t.effectiveTo) || t.effectiveTo <= t.effectiveFrom)) e.push(`${t.id}: effectiveTo must be a later YYYY-MM-DD or null`);
  if (t.status !== 'verified' && t.status !== 'unverified') e.push(`${t.id}: status invalid`);
  const r = t.rule;
  if (r.kind === 'distance_slabs') {
    if (r.slabs.length === 0) e.push(`${t.id}: no slabs`);
    r.slabs.forEach((s, i) => {
      if (!(s.upToKm > 0) || !(s.fare >= 0)) e.push(`${t.id}: slab ${i} invalid`);
      if (i > 0 && s.upToKm <= r.slabs[i - 1].upToKm) e.push(`${t.id}: slabs must increase in distance`);
    });
  } else if (r.kind === 'flat') {
    if (!(r.fare >= 0)) e.push(`${t.id}: flat fare invalid`);
  } else if (Object.values(r.fares).some((v) => !(v >= 0))) e.push(`${t.id}: matrix fare invalid`);
  return e;
}

const unavailable = (reason: string, tableId: string | null = null): FareResult => ({ amount: null, currency: 'INR', status: 'UNAVAILABLE', tableId, reason });

export function fareFor(networkId: string, route: Route, tables: readonly FareTable[], onDate: string, opts: { includeUnverified?: boolean } = {}): FareResult {
  if (route.stops === 0) return unavailable('origin and destination are the same station');
  const inForce = tables
    .filter((t) => t.networkId === networkId && t.effectiveFrom <= onDate && (t.effectiveTo === null || onDate < t.effectiveTo))
    .sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : -1));
  const t = inForce[0];
  if (!t) {
    const ended = tables
      .filter((x) => x.networkId === networkId && x.effectiveTo !== null && x.effectiveTo <= onDate)
      .sort((a, b) => ((a.effectiveTo as string) < (b.effectiveTo as string) ? 1 : -1))[0];
    return unavailable(ended ? `the latest published fare table ended on ${ended.effectiveTo}` : 'no fare table in force on that date');
  }
  let amount: number | undefined;
  if (t.rule.kind === 'flat') amount = t.rule.fare;
  else if (t.rule.kind === 'matrix') {
    const a = route.stationIds[0], b = route.stationIds[route.stationIds.length - 1];
    amount = t.rule.fares[`${a}|${b}`] ?? t.rule.fares[`${b}|${a}`];
    if (amount === undefined) return unavailable('this station pair is not in the fare table', t.id);
  } else {
    if (route.distanceKm === null) return unavailable('distance is not published for this journey', t.id);
    const d = route.distanceKm;
    amount = t.rule.slabs.find((s) => d <= s.upToKm)?.fare;
    if (amount === undefined) return unavailable('distance is beyond the published fare slabs', t.id);
  }
  if (t.status === 'verified') return { amount, currency: 'INR', status: 'VERIFIED', tableId: t.id, reason: null };
  if (opts.includeUnverified) return { amount, currency: 'INR', status: 'UNVERIFIED_ESTIMATE', tableId: t.id, reason: 'fare table not verified against an official source' };
  return { amount: null, currency: 'INR', status: 'WITHHELD_UNVERIFIED', tableId: t.id, reason: 'fare table not verified against an official source' };
}
