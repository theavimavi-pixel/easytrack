// GTFS-static importer: turns an operator's feed into our Network + FareTable, or refuses with a clear error.
// Nothing is invented: distances need a stated unit, fares need an INR matrix, and non-official feeds stay "unverified".
import { validateNetwork } from './model.ts';
import type { Line, Network, Provenance, Station } from './model.ts';
import { validateFareTable } from './fare.ts';
import type { FareTable } from './fare.ts';

type Row = Record<string, string>;

/** RFC 4180 CSV: quoted fields, doubled quotes, CRLF or LF, optional BOM. Returns rows keyed by header. */
export function parseCsv(text: string): Row[] {
  const src = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const endRow = () => {
    row.push(field);
    field = '';
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && src[i + 1] === '\n') i++; endRow(); }
    else field += c;
  }
  if (field !== '' || row.length > 0) endRow();
  if (rows.length === 0) return [];
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

export interface GtfsMeta {
  networkId: string; name: string; operator: string;
  source: Provenance;
  official: boolean; // true only for a feed published by the operator or its authority itself
  distanceUnit?: 'km' | 'm'; // GTFS leaves the unit of shape_dist_traveled open, so it must be stated
  routeTypes?: number[]; // default 0, 1, 2 (tram, metro, rail)
  mergeStations?: string[][]; // groups of stop ids that are one physical station (first id wins), for feeds with a stop per line
}
export interface GtfsResult {
  network: Network; fares: FareTable | null; warnings: string[];
  feed: { start: string | null; end: string | null };
}

const hex6 = /^[0-9a-fA-F]{6}$/;
const isoDate = (d: string): string | null => (/^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : null);
const seconds = (t: string): number | null => {
  const m = /^(\d{1,3}):([0-5]\d):([0-5]\d)$/.exec(t.trim());
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
};
const num = (s: string | undefined): number | null => (s !== undefined && s !== '' && Number.isFinite(Number(s)) ? Number(s) : null);
const nextDay = (iso: string): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

export function importGtfs(files: Record<string, string>, meta: GtfsMeta): GtfsResult {
  for (const f of ['stops.txt', 'routes.txt', 'trips.txt', 'stop_times.txt']) if (!(f in files)) throw new Error(`missing required file ${f}`);
  const warnings: string[] = [];
  const stops = parseCsv(files['stops.txt']);
  const stopById = new Map(stops.map((s) => [s.stop_id, s]));
  const mergeTo = new Map<string, string>();
  for (const group of meta.mergeStations ?? []) for (const id of group.slice(1)) mergeTo.set(id, group[0]);
  const stationOf = (stopId: string): string => {
    const parent = stopById.get(stopId)?.parent_station;
    const id = parent ? parent : stopId;
    return mergeTo.get(id) ?? id;
  };

  const wantedTypes = new Set((meta.routeTypes ?? [0, 1, 2]).map(String));
  const allRoutes = parseCsv(files['routes.txt']);
  const routes = allRoutes.filter((r) => wantedTypes.has(r.route_type ?? ''));
  if (routes.length < allRoutes.length) warnings.push(`${allRoutes.length - routes.length} route(s) ignored because their route_type is not one of ${[...wantedTypes].join(', ')}`);
  const routeIds = new Set(routes.map((r) => r.route_id));

  const tripsByRoute = new Map<string, Row[]>();
  const wantedTrips = new Set<string>();
  for (const t of parseCsv(files['trips.txt'])) {
    if (!routeIds.has(t.route_id)) continue;
    wantedTrips.add(t.trip_id);
    tripsByRoute.set(t.route_id, [...(tripsByRoute.get(t.route_id) ?? []), t]);
  }
  const timesByTrip = new Map<string, Row[]>();
  for (const st of parseCsv(files['stop_times.txt'])) {
    if (!wantedTrips.has(st.trip_id)) continue;
    const list = timesByTrip.get(st.trip_id) ?? [];
    list.push(st);
    timesByTrip.set(st.trip_id, list);
  }

  const lines: Line[] = [];
  const used = new Set<string>();
  let allMinutes = true;
  let unitProblem = false;
  for (const r of routes) {
    const patterns = new Set<string>();
    let best: { rows: Row[]; dir: number } | null = null;
    for (const t of tripsByRoute.get(r.route_id) ?? []) {
      const rows = (timesByTrip.get(t.trip_id) ?? []).slice().sort((a, b) => Number(a.stop_sequence) - Number(b.stop_sequence));
      if (rows.length < 2) continue;
      const ids = rows.map((x) => stationOf(x.stop_id));
      const fwd = ids.join('>'), rev = [...ids].reverse().join('>');
      patterns.add(fwd < rev ? fwd : rev); // the opposite direction is the same pattern
      const dir = Number(t.direction_id || 0);
      if (!best || rows.length > best.rows.length || (rows.length === best.rows.length && dir < best.dir)) best = { rows, dir };
    }
    if (!best) { warnings.push(`route ${r.route_id}: no usable trip; skipped`); continue; }
    if (patterns.size > 1) warnings.push(`route ${r.route_id}: ${patterns.size} different stop patterns; only the longest was imported`);
    const seq: Array<{ id: string; row: Row }> = [];
    for (const row of best.rows) {
      const id = stationOf(row.stop_id);
      if (seq.length > 0 && seq[seq.length - 1].id === id) continue; // platform stops of one station
      seq.push({ id, row });
    }
    if (new Set(seq.map((x) => x.id)).size !== seq.length) { warnings.push(`route ${r.route_id}: a station repeats (loop line); skipped`); continue; }
    if (seq.length < 2) { warnings.push(`route ${r.route_id}: fewer than 2 stations; skipped`); continue; }
    const km: Array<number | null> = [];
    const min: Array<number | null> = [];
    for (let i = 0; i < seq.length - 1; i++) {
      const a = seq[i].row, b = seq[i + 1].row;
      const dep = seconds(a.departure_time || a.arrival_time || '');
      const arr = seconds(b.arrival_time || b.departure_time || '');
      min.push(dep !== null && arr !== null && arr > dep ? Math.round(((arr - dep) / 60) * 100) / 100 : null);
      const d0 = num(a.shape_dist_traveled), d1 = num(b.shape_dist_traveled);
      let k: number | null = null;
      if (d0 !== null && d1 !== null && d1 > d0) {
        if (meta.distanceUnit === 'km') k = d1 - d0;
        else if (meta.distanceUnit === 'm') k = (d1 - d0) / 1000;
        else unitProblem = true;
      }
      km.push(k === null ? null : Math.round(k * 1000) / 1000);
    }
    if (min.some((m) => m === null)) allMinutes = false;
    const colour = hex6.test(r.route_color ?? '') ? `#${r.route_color}` : '#6B7C8C';
    lines.push({ id: r.route_id, name: r.route_long_name || r.route_short_name || r.route_id, colour, stationIds: seq.map((x) => x.id), segmentKm: km, segmentMinutes: min });
    for (const x of seq) used.add(x.id);
  }
  if (unitProblem) warnings.push('shape_dist_traveled is present but distanceUnit was not stated; distances were left unpublished');
  if (lines.length === 0) throw new Error('no usable lines found in the feed');

  const stations: Station[] = [...used].map((id) => {
    const s = stopById.get(id);
    const lat = num(s?.stop_lat), lon = num(s?.stop_lon);
    const ok = lat !== null && lon !== null && !(lat === 0 && lon === 0);
    return { id, name: s?.stop_name || id, lat: ok ? lat : null, lon: ok ? lon : null };
  });

  const dates: string[] = [];
  for (const row of parseCsv(files['calendar.txt'] ?? '')) for (const k of ['start_date', 'end_date']) { const d = isoDate(row[k] ?? ''); if (d) dates.push(d); }
  for (const row of parseCsv(files['feed_info.txt'] ?? '')) for (const k of ['feed_start_date', 'feed_end_date']) { const d = isoDate(row[k] ?? ''); if (d) dates.push(d); }
  if (dates.length === 0) for (const row of parseCsv(files['calendar_dates.txt'] ?? '')) { const d = isoDate(row.date ?? ''); if (d) dates.push(d); }
  dates.sort();
  const start = dates[0] ?? null;
  const end = dates.length > 0 ? dates[dates.length - 1] : null;
  if (start === null) warnings.push('the feed has no validity dates');

  let fares: FareTable | null = null;
  if ('fare_attributes.txt' in files && 'fare_rules.txt' in files) {
    const price = new Map<string, number>();
    let inr = true;
    for (const a of parseCsv(files['fare_attributes.txt'])) {
      const p = num(a.price);
      if (p === null || p < 0) continue;
      if ((a.currency_type || 'INR').toUpperCase() !== 'INR') inr = false;
      price.set(a.fare_id, p);
    }
    if (!inr) warnings.push('fares are not in INR; fare table skipped');
    else {
      const zoneStations = new Map<string, Set<string>>();
      for (const s of stops) {
        const st = stationOf(s.stop_id);
        if (!s.zone_id || !used.has(st)) continue;
        const set = zoneStations.get(s.zone_id) ?? new Set<string>();
        set.add(st);
        zoneStations.set(s.zone_id, set);
      }
      const resolve = (zone: string): string[] => {
        const z = zoneStations.get(zone);
        if (z) return [...z];
        return used.has(stationOf(zone)) ? [stationOf(zone)] : [];
      };
      const matrix: Record<string, number> = {};
      let conflicts = 0, unresolved = 0;
      for (const rule of parseCsv(files['fare_rules.txt'])) {
        const p = price.get(rule.fare_id);
        if (p === undefined || !rule.origin_id || !rule.destination_id) continue;
        const from = resolve(rule.origin_id), to = resolve(rule.destination_id);
        if (from.length === 0 || to.length === 0) { unresolved++; continue; }
        for (const a of from) for (const b of to) {
          if (a === b) continue;
          const key = `${a}|${b}`;
          if (key in matrix) { if (matrix[key] !== p) conflicts++; continue; }
          matrix[key] = p;
        }
      }
      if (conflicts > 0) warnings.push(`${conflicts} station pair(s) had conflicting fares; the first was kept`);
      if (unresolved > 0) warnings.push(`${unresolved} fare rule(s) refer to zones or stops that are not on the imported lines`);
      if (Object.keys(matrix).length === 0) warnings.push('the fare rules produced no station-pair fares; no fare table');
      else {
        fares = {
          id: `${meta.networkId}-gtfs-${start ?? 'undated'}`,
          networkId: meta.networkId,
          effectiveFrom: start ?? meta.source.retrievedOn,
          effectiveTo: end ? nextDay(end) : null, // a feed only vouches for its own validity period
          status: meta.official ? 'verified' : 'unverified',
          source: meta.source,
          rule: { kind: 'matrix', fares: matrix },
        };
      }
    }
  } else warnings.push('the feed has no fare_attributes.txt and fare_rules.txt; no fare table');

  const network: Network = {
    id: meta.networkId, name: meta.name, operator: meta.operator, stations, lines, source: meta.source,
    dataValidUntil: end,
    verification: {
      stations: meta.official ? 'official' : 'secondary',
      fares: fares && meta.official ? 'official' : 'unverified',
      timings: allMinutes && meta.official ? 'official' : 'unverified',
    },
  };
  const errors = [...validateNetwork(network), ...(fares ? validateFareTable(fares) : [])];
  if (errors.length > 0) throw new Error(`imported data failed validation: ${errors.join('; ')}`);
  return { network, fares, warnings, feed: { start, end } };
}
