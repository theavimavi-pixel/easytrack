// Route engine. State = (station, line) so interchanges are counted exactly. Metric: stops (hops) plus a transfer penalty.
import type { Line, Network } from './model.ts';

export type RouteMode = 'shortest' | 'fewest_interchanges';
export interface Leg { lineId: string; stationIds: string[]; stops: number }
export interface Route {
  stationIds: string[]; legs: Leg[]; stops: number; interchanges: number;
  distanceKm: number | null; // null if any segment distance is not published
  durationMin: number | null; // null if any segment time is not published
}
export interface RouteOptions { mode?: RouteMode; transferPenalty?: number; alternatives?: number }

interface Step { from: string; to: string; lineId: string; km: number | null; min: number | null }
interface Ctx { lines: Map<string, Line>; positions: Map<string, Array<{ line: string }>> }
interface Ban { segments: Set<string>; transfers: Set<string> }
type Found = { route: Route; cost: number };

const BIG = 1_000_000; // makes interchanges dominate stops in 'fewest_interchanges'
const key = (s: string, l: string) => `${s}@${l}`;
const segKey = (a: string, b: string, l: string) => (a < b ? `${a}|${b}@${l}` : `${b}|${a}@${l}`);
const sig = (r: Route) => r.legs.map((l) => `${l.lineId}:${l.stationIds[0]}>${l.stationIds[l.stationIds.length - 1]}`).join('/');
const round3 = (n: number) => Math.round(n * 1000) / 1000;

function makeHeap() {
  const a: Array<[number, string]> = [];
  return {
    push(item: [number, string]) {
      a.push(item);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (a[p][0] <= a[i][0]) break;
        [a[p], a[i]] = [a[i], a[p]];
        i = p;
      }
    },
    pop(): [number, string] | undefined {
      if (a.length === 0) return undefined;
      const top = a[0];
      const last = a.pop() as [number, string];
      if (a.length > 0) {
        a[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < a.length && a[l][0] < a[m][0]) m = l;
          if (r < a.length && a[r][0] < a[m][0]) m = r;
          if (m === i) break;
          [a[m], a[i]] = [a[i], a[m]];
          i = m;
        }
      }
      return top;
    },
  };
}

function build(net: Network): Ctx {
  const lines = new Map<string, Line>();
  const positions = new Map<string, Array<{ line: string }>>();
  for (const l of net.lines) {
    lines.set(l.id, l);
    for (const s of l.stationIds) {
      const list = positions.get(s) ?? [];
      list.push({ line: l.id });
      positions.set(s, list);
    }
  }
  return { lines, positions };
}

function search(ctx: Ctx, from: string, to: string, mode: RouteMode, penalty: number, ban: Ban): Found | null {
  const dist = new Map<string, number>();
  const prev = new Map<string, { from: string; step: Step | null }>();
  const heap = makeHeap();
  const relax = (nk: string, nd: number, fromKey: string, step: Step | null) => {
    if (nd < (dist.get(nk) ?? Infinity)) {
      dist.set(nk, nd);
      prev.set(nk, { from: fromKey, step });
      heap.push([nd, nk]);
    }
  };
  for (const p of ctx.positions.get(from) ?? []) { dist.set(key(from, p.line), 0); heap.push([0, key(from, p.line)]); }
  const transferCost = mode === 'shortest' ? penalty : BIG;
  let goal: string | null = null;
  for (let top = heap.pop(); top; top = heap.pop()) {
    const [d, k] = top;
    if (d > (dist.get(k) ?? Infinity)) continue;
    const at = k.lastIndexOf('@');
    const station = k.slice(0, at), lineId = k.slice(at + 1);
    if (station === to) { goal = k; break; }
    const line = ctx.lines.get(lineId) as Line;
    const idx = line.stationIds.indexOf(station);
    for (const dir of [-1, 1]) {
      const j = idx + dir;
      if (j < 0 || j >= line.stationIds.length) continue;
      const next = line.stationIds[j];
      if (ban.segments.has(segKey(station, next, lineId))) continue;
      const seg = Math.min(idx, j);
      relax(key(next, lineId), d + 1, k, { from: station, to: next, lineId, km: line.segmentKm[seg], min: line.segmentMinutes ? line.segmentMinutes[seg] : null });
    }
    if (!ban.transfers.has(station)) {
      for (const p of ctx.positions.get(station) ?? []) if (p.line !== lineId) relax(key(station, p.line), d + transferCost, k, null);
    }
  }
  if (goal === null) return null;
  const steps: Array<Step | null> = [];
  for (let cur = goal; prev.has(cur); ) { const p = prev.get(cur) as { from: string; step: Step | null }; steps.push(p.step); cur = p.from; }
  steps.reverse();
  const legs: Leg[] = [];
  const stationIds = [from];
  let km: number | null = 0, min: number | null = 0, transfers = 0;
  for (const s of steps) {
    if (s === null) { transfers++; continue; }
    const last = legs[legs.length - 1];
    if (last && last.lineId === s.lineId && last.stationIds[last.stationIds.length - 1] === s.from) { last.stationIds.push(s.to); last.stops++; }
    else legs.push({ lineId: s.lineId, stationIds: [s.from, s.to], stops: 1 });
    stationIds.push(s.to);
    km = km === null || s.km === null ? null : km + s.km;
    min = min === null || s.min === null ? null : min + s.min;
  }
  const route: Route = {
    stationIds, legs, stops: legs.reduce((n, l) => n + l.stops, 0), interchanges: transfers,
    distanceKm: km === null ? null : round3(km), durationMin: min === null ? null : round3(min),
  };
  return { route, cost: dist.get(goal) as number };
}

/** Best route first, then up to `alternatives` different routes (found by banning one segment or one interchange at a time). */
export function findRoutes(net: Network, from: string, to: string, opts: RouteOptions = {}): Route[] {
  const known = new Set(net.stations.map((s) => s.id));
  if (!known.has(from) || !known.has(to)) throw new Error('unknown_station');
  if (from === to) return [{ stationIds: [from], legs: [], stops: 0, interchanges: 0, distanceKm: 0, durationMin: 0 }];
  const ctx = build(net);
  const mode = opts.mode ?? 'shortest';
  const penalty = opts.transferPenalty ?? 3;
  const best = search(ctx, from, to, mode, penalty, { segments: new Set(), transfers: new Set() });
  if (!best) return [];
  const want = Math.max(0, Math.min(opts.alternatives ?? 0, 5));
  const out: Route[] = [best.route];
  if (want > 0) {
    const seen = new Set([sig(best.route)]);
    const cands: Found[] = [];
    const tryBan = (ban: Ban) => {
      const r = search(ctx, from, to, mode, penalty, ban);
      if (r && !seen.has(sig(r.route))) { seen.add(sig(r.route)); cands.push(r); }
    };
    for (const leg of best.route.legs) {
      for (let i = 0; i < leg.stationIds.length - 1; i++) {
        tryBan({ segments: new Set([segKey(leg.stationIds[i], leg.stationIds[i + 1], leg.lineId)]), transfers: new Set() });
      }
    }
    for (let i = 1; i < best.route.legs.length; i++) tryBan({ segments: new Set(), transfers: new Set([best.route.legs[i].stationIds[0]]) });
    cands.sort((a, b) => a.cost - b.cost);
    for (const c of cands.slice(0, want)) out.push(c.route);
  }
  return out;
}
