import type { Network, Station } from './model.ts';

export const compact = (s: string): string =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

export interface Hit { station: Station; score: number } // 0 exact, 1 prefix, 2 word start, 3 contains

export function rankStations(net: Network, query: string, limit = 8): Hit[] {
  const q = compact(query);
  if (q === '') return [];
  const hits: Hit[] = [];
  for (const station of net.stations) {
    let best = Infinity;
    for (const name of [station.name, ...(station.aliases ?? [])]) {
      const c = compact(name);
      const wordStart = name.split(/[\s.\-/]+/).some((w) => compact(w).startsWith(q));
      const score = c === q ? 0 : c.startsWith(q) ? 1 : wordStart ? 2 : c.includes(q) ? 3 : Infinity;
      if (score < best) best = score;
    }
    if (best !== Infinity) hits.push({ station, score: best });
  }
  hits.sort((a, b) => a.score - b.score || a.station.name.localeCompare(b.station.name));
  return hits.slice(0, limit);
}

export const searchStations = (net: Network, query: string, limit = 8): Station[] =>
  rankStations(net, query, limit).map((h) => h.station);
