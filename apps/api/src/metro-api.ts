// Pure request handler for /v1/metro/*. No HTTP objects, so it is easy to test and to wrap in NestJS later.
import type { Network } from '../../../packages/metro/src/model.ts';
import { findRoutes } from '../../../packages/metro/src/route.ts';
import { fareFor } from '../../../packages/metro/src/fare.ts';
import type { FareTable } from '../../../packages/metro/src/fare.ts';
import { rankStations } from '../../../packages/metro/src/search.ts';

export interface MetroCatalogue { networks: readonly Network[]; fareTables: readonly FareTable[]; showUnverifiedFares?: boolean }
export interface Reply { status: number; body: unknown }

const MAX = 64;
const fail = (status: number, error: string, extra: object = {}): Reply => ({ status, body: { error, ...extra } });

const summary = (n: Network) => ({
  id: n.id, name: n.name, operator: n.operator, stations: n.stations.length,
  lines: n.lines.map((l) => ({ id: l.id, name: l.name, colour: l.colour })),
  verification: n.verification,
  dataValidUntil: n.dataValidUntil ?? null,
  source: { url: n.source.sourceUrl, retrievedOn: n.source.retrievedOn, licence: n.source.licence },
});

function resolve(net: Network, raw: string): { id: string } | Reply {
  const ref = raw.slice(0, MAX).trim();
  if (net.stations.some((s) => s.id === ref)) return { id: ref };
  const hits = rankStations(net, ref, 5);
  if (hits.length === 0) return fail(404, 'unknown_station', { ref });
  const [a, b] = hits;
  if (a.score <= 1 && (!b || b.score > a.score)) return { id: a.station.id };
  return fail(400, 'ambiguous_station', { ref, candidates: hits.map((h) => ({ id: h.station.id, name: h.station.name })) });
}

export function handleMetro(path: string, q: URLSearchParams, cat: MetroCatalogue, today: string): Reply | null {
  if (path === '/v1/metro/networks') return { status: 200, body: { networks: cat.networks.map(summary) } };
  if (path !== '/v1/metro/stations' && path !== '/v1/metro/route' && path !== '/v1/metro/network') return null;
  const net = cat.networks.find((n) => n.id === (q.get('network') ?? ''));
  if (!net) return fail(404, 'unknown_network');

  if (path === '/v1/metro/network') {
    return {
      status: 200,
      body: {
        network: summary(net),
        stations: net.stations.map((s) => ({ id: s.id, name: s.name, aliases: s.aliases ?? [], lat: s.lat, lon: s.lon })),
        lines: net.lines.map((l) => ({ id: l.id, name: l.name, colour: l.colour, stationIds: l.stationIds })),
      },
    };
  }

  if (path === '/v1/metro/stations') {
    const hits = rankStations(net, (q.get('q') ?? '').slice(0, MAX));
    return { status: 200, body: { network: net.id, stations: hits.map((h) => ({ id: h.station.id, name: h.station.name, lat: h.station.lat, lon: h.station.lon })) } };
  }

  const from = resolve(net, q.get('from') ?? '');
  if ('status' in from) return from;
  const to = resolve(net, q.get('to') ?? '');
  if ('status' in to) return to;
  const mode = q.get('mode') ?? 'shortest';
  if (mode !== 'shortest' && mode !== 'fewest_interchanges') return fail(400, 'invalid_mode');
  const alternatives = Number(q.get('alternatives') ?? '0');
  if (!Number.isInteger(alternatives) || alternatives < 0 || alternatives > 3) return fail(400, 'invalid_alternatives');
  const date = q.get('date') ?? today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(400, 'invalid_date');

  const routes = findRoutes(net, from.id, to.id, { mode, alternatives });
  if (routes.length === 0) return fail(422, 'no_route');
  const names = new Map(net.stations.map((s) => [s.id, s.name]));
  const lines = new Map(net.lines.map((l) => [l.id, l]));
  const st = (id: string) => ({ id, name: names.get(id) ?? id });
  const notices: string[] = [];
  if (net.dataValidUntil && today > net.dataValidUntil) notices.push(`The operator’s published data ran until ${net.dataValidUntil}; it may be out of date.`);
  if (net.verification.stations !== 'official') notices.push('Station data is not yet verified against the operator’s official data.');
  if (net.verification.fares !== 'official') notices.push('Fares are withheld until verified against the operator’s official fare chart.');
  if (net.verification.timings !== 'official') notices.push('Journey time and first/last train are not available yet.');

  return {
    status: 200,
    body: {
      network: { id: net.id, name: net.name, verification: net.verification },
      from: st(from.id), to: st(to.id), mode, date, notices,
      routes: routes.map((r) => ({
        stops: r.stops, interchanges: r.interchanges, distanceKm: r.distanceKm,
        durationMin: net.verification.timings === 'official' ? r.durationMin : null,
        legs: r.legs.map((l) => ({
          line: { id: l.lineId, name: lines.get(l.lineId)?.name ?? l.lineId, colour: lines.get(l.lineId)?.colour ?? null },
          from: st(l.stationIds[0]), to: st(l.stationIds[l.stationIds.length - 1]), stops: l.stops, stations: l.stationIds.map(st),
        })),
        fare: fareFor(net.id, r, cat.fareTables, date, { includeUnverified: cat.showUnverifiedFares === true }),
      })),
    },
  };
}
