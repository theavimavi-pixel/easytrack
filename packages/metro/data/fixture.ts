// SYNTHETIC test network (not a real city). Designed so that the fastest route needs a transfer
// while a longer route needs none. Never registered in the API catalogue.
import type { Network, Station } from '../src/model.ts';

const ids = ['x', 'p1', 'p2', 't', 'q1', 'q2', 'y', ...Array.from({ length: 11 }, (_, i) => `g${i + 1}`), 'i1', 'i2'];
const stations: Station[] = ids.map((id) => ({ id, name: id.toUpperCase(), lat: null, lon: null }));
const line = (id: string, stationIds: string[]) => ({
  id, name: id, colour: '#888888', stationIds,
  segmentKm: stationIds.slice(1).map(() => 1), segmentMinutes: stationIds.slice(1).map(() => 2),
});

export const FIXTURE: Network = {
  id: 'fixture', name: 'Synthetic test network', operator: 'none', synthetic: true,
  stations,
  lines: [
    line('L1', ['x', 'p1', 'p2', 't']),
    line('L2', ['t', 'q1', 'q2', 'y']),
    line('L3', ['x', ...Array.from({ length: 11 }, (_, i) => `g${i + 1}`), 'y']),
    line('L4', ['i1', 'i2']),
  ],
  source: { sourceUrl: 'https://example.invalid/test-fixture', retrievedOn: '2026-12-13', licence: 'synthetic test data, not real' },
  verification: { stations: 'unverified', fares: 'unverified', timings: 'unverified' },
};
