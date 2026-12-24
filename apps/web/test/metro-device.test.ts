import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRouteStore, formatDistance, formatHash, haversineKm, nearestStations, parseHash } from '../metro-device.js';

const aluva = { lat: 10.1098, lon: 76.3496 }, pettah = { lat: 9.951161, lon: 76.331004 };
const stations = [
  { id: 'aluva', name: 'Aluva', lat: 10.1098, lon: 76.3496 }, { id: 'pettah', name: 'Pettah', lat: 9.951161, lon: 76.331004 },
  { id: 'palarivattom', name: 'Palarivattom', lat: 10.0089639, lon: 76.30385 }, { id: 'nowhere', name: 'Nowhere', lat: null, lon: null },
];

test('distance: known pair, zero, symmetry', () => {
  const km = haversineKm(aluva, pettah);
  assert.ok(km > 17.5 && km < 18.0, `Aluva to Pettah straight line was ${km}`);
  assert.equal(haversineKm(aluva, aluva), 0);
  assert.ok(Math.abs(haversineKm(aluva, pettah) - haversineKm(pettah, aluva)) < 1e-9);
});

test('nearest stations are ordered, limited, and skip stations without coordinates', () => {
  const found = nearestStations(stations, { lat: 10.0089, lon: 76.3038 }, 2);
  assert.deepEqual(found.map((f: { station: { id: string } }) => f.station.id), ['palarivattom', 'pettah']);
  assert.ok(found[0].km < 0.1);
  assert.equal(nearestStations(stations, aluva, 10).some((f: { station: { id: string } }) => f.station.id === 'nowhere'), false);
  assert.deepEqual(nearestStations([], aluva), []);
});

test('distance text: metres under 1 km, one decimal under 10 km, whole km after', () => {
  assert.deepEqual([formatDistance(0.352), formatDistance(0.004), formatDistance(1.25), formatDistance(9.96), formatDistance(12.4)], ['350 m', '0 m', '1.3 km', '10.0 km', '12 km']);
});

test('share link: round trip, names with spaces and dots, and untrusted input is cleaned', () => {
  const state = { network: 'kochi', from: 'M. G. Road', to: 'Town Hall', mode: 'fewest_interchanges', alts: true };
  assert.deepEqual(parseHash(formatHash(state)) as unknown as Record<string, unknown>, state);
  assert.equal(formatHash({ network: 'kochi', from: 'A', to: 'B', mode: 'shortest' }), '#network=kochi&from=A&to=B');
  const junk = parseHash('#from=' + 'x'.repeat(500) + '&to=B&mode=<script>&alts=yes&evil=1') as { from?: string; to?: string; mode?: string; alts?: boolean };
  assert.deepEqual([junk.from?.length, junk.to, junk.mode, junk.alts, 'evil' in junk], [64, 'B', undefined, undefined, false]);
  assert.deepEqual(parseHash('') as unknown as Record<string, unknown>, {});
});

function fakeStorage(): { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void; data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: (k) => { data.delete(k); } };
}
const names = (list: unknown[]): string[] => (list as Array<{ from: { name: string } }>).map((r) => r.from.name);
const ref = (a: string, b: string, mode = 'shortest') => ({ network: 'kochi', mode, from: { id: a.toLowerCase(), name: a }, to: { id: b.toLowerCase(), name: b } });

test('saved routes and recent searches: add, de-duplicate, newest first, cap, remove, clear', () => {
  let t = 1000;
  const store = createRouteStore(fakeStorage(), () => ++t);
  assert.equal(store.save(ref('Aluva', 'Pettah')), true);
  assert.equal(store.save(ref('Kaloor', 'Edapally')), true);
  assert.equal(store.save(ref('Aluva', 'Pettah')), true); // again: moves to the front, no duplicate
  assert.deepEqual(names(store.saved()), ['Aluva', 'Kaloor']);
  assert.equal(store.isSaved(ref('Kaloor', 'Edapally')), true);
  assert.equal(store.isSaved(ref('Kaloor', 'Edapally', 'fewest_interchanges')), false); // a different route type is a different route
  for (let i = 0; i < 12; i++) store.remember(ref(`S${i}`, 'End'));
  assert.equal(store.recent().length, 8);
  assert.equal(names(store.recent())[0], 'S11');
  assert.equal(store.unsave(ref('Aluva', 'Pettah')), true);
  assert.deepEqual(names(store.saved()), ['Kaloor']);
  assert.equal(store.clear(), true);
  assert.deepEqual([store.saved(), store.recent()], [[], []]);
});

test('storage is untrusted: corrupt JSON, wrong shapes and oversized text never break or leak through', () => {
  const s = fakeStorage();
  s.data.set('etn.metro.saved.v1', '{not json');
  s.data.set('etn.metro.recent.v1', JSON.stringify([ref('Aluva', 'Pettah'), { from: 'x' }, null, 5, { ...ref('A', 'B'), mode: 'teleport' }, { ...ref('x'.repeat(300), 'B') }]));
  const store = createRouteStore(s);
  assert.deepEqual(store.saved(), []);
  const recent = store.recent();
  assert.equal(recent.length, 2);
  assert.equal(names(recent)[1].length, 64);
  assert.equal(store.save({ network: 'kochi', mode: 'shortest', from: { id: '', name: '' }, to: ref('A', 'B').to }), false);
});

test('blocked storage (private mode, quota, no storage object) fails quietly', () => {
  const blocked = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); }, removeItem: () => { throw new Error('denied'); } };
  for (const storage of [blocked, null]) {
    const store = createRouteStore(storage as never);
    assert.deepEqual([store.saved(), store.recent(), store.save(ref('A', 'B')), store.remember(ref('A', 'B')), store.clear(), store.isSaved(ref('A', 'B'))], [[], [], false, false, false, false]);
  }
});
