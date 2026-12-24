// Metro data model. Every network carries provenance; fares and timings are never shown unless verified.
export type Verification = 'official' | 'secondary' | 'unverified';
export interface Provenance { sourceUrl: string; retrievedOn: string; licence: string; note?: string }
export interface Station { id: string; name: string; aliases?: readonly string[]; lat: number | null; lon: number | null }
export interface Line {
  id: string; name: string; colour: string;
  stationIds: readonly string[]; // in running order
  segmentKm: ReadonlyArray<number | null>; // km between consecutive stations; null = not published
  segmentMinutes?: ReadonlyArray<number | null>;
}
export interface Network {
  id: string; name: string; operator: string; synthetic?: boolean;
  stations: readonly Station[]; lines: readonly Line[];
  source: Provenance;
  verification: { stations: Verification; fares: Verification; timings: Verification };
  dataValidUntil?: string | null; // last date the operator's published data covers (YYYY-MM-DD)
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LEVELS: readonly string[] = ['official', 'secondary', 'unverified'];

export function validateProvenance(p: Provenance, where: string): string[] {
  const e: string[] = [];
  if (!/^https?:\/\/\S+$/.test(p.sourceUrl)) e.push(`${where}: sourceUrl must be an http(s) URL`);
  if (!DATE.test(p.retrievedOn)) e.push(`${where}: retrievedOn must be YYYY-MM-DD`);
  if (!p.licence || p.licence.trim() === '') e.push(`${where}: licence required`);
  return e;
}

export function validateNetwork(n: Network): string[] {
  const e = validateProvenance(n.source, `network ${n.id}`);
  for (const k of ['stations', 'fares', 'timings'] as const) if (!LEVELS.includes(n.verification[k])) e.push(`verification.${k} invalid`);
  if (n.dataValidUntil !== undefined && n.dataValidUntil !== null && !DATE.test(n.dataValidUntil)) e.push('dataValidUntil must be YYYY-MM-DD or null');
  const ids = new Set<string>();
  for (const s of n.stations) {
    if (ids.has(s.id)) e.push(`duplicate station id ${s.id}`);
    ids.add(s.id);
    if ((s.lat === null) !== (s.lon === null)) e.push(`station ${s.id}: lat and lon must both be set or both null`);
    if (s.lat !== null && s.lon !== null && (s.lat < -90 || s.lat > 90 || s.lon < -180 || s.lon > 180)) e.push(`station ${s.id}: coordinates out of range`);
  }
  const used = new Set<string>();
  const lineIds = new Set<string>();
  for (const l of n.lines) {
    if (lineIds.has(l.id)) e.push(`duplicate line id ${l.id}`);
    lineIds.add(l.id);
    const m = l.stationIds.length;
    if (m < 2) e.push(`line ${l.id}: needs at least 2 stations`);
    if (new Set(l.stationIds).size !== m) e.push(`line ${l.id}: a station appears twice`);
    for (const id of l.stationIds) {
      if (!ids.has(id)) e.push(`line ${l.id}: unknown station ${id}`);
      used.add(id);
    }
    for (const [name, arr] of [['segmentKm', l.segmentKm], ['segmentMinutes', l.segmentMinutes]] as const) {
      if (arr === undefined) continue;
      if (arr.length !== m - 1) e.push(`line ${l.id}: ${name} must have ${m - 1} entries`);
      if (arr.some((v) => v !== null && !(Number.isFinite(v) && v > 0))) e.push(`line ${l.id}: ${name} values must be null or positive`);
    }
  }
  for (const s of n.stations) if (!used.has(s.id)) e.push(`station ${s.id}: not on any line`);
  return e;
}
