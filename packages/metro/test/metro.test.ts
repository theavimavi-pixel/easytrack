import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateNetwork } from '../src/model.ts';
import type { Network } from '../src/model.ts';
import { findRoutes } from '../src/route.ts';
import { fareFor, validateFareTable } from '../src/fare.ts';
import type { FareTable } from '../src/fare.ts';
import { searchStations } from '../src/search.ts';
import { KOCHI, KOCHI_FARES } from '../data/kochi.ts';
import { FIXTURE } from '../data/fixture.ts';

const TODAY = '2026-12-13';
const one = (net: Network, a: string, b: string, o = {}) => findRoutes(net, a, b, o)[0];

test('seed data and fare table pass validation', () => {
  assert.deepEqual(validateNetwork(KOCHI), []);
  assert.deepEqual(validateNetwork(FIXTURE), []);
  assert.deepEqual(validateFareTable(KOCHI_FARES), []);
});

test('validation rejects missing provenance, unknown stations, duplicates and wrong segment counts', () => {
  const bad: Network = {
    ...FIXTURE,
    source: { sourceUrl: 'not-a-url', retrievedOn: 'yesterday', licence: ' ' },
    stations: [...FIXTURE.stations, FIXTURE.stations[0]],
    lines: [...FIXTURE.lines, { id: 'L9', name: 'L9', colour: '#000000', stationIds: ['x', 'nope'], segmentKm: [1, 1] }],
  };
  const errors = validateNetwork(bad).join(' | ');
  for (const part of ['sourceUrl', 'retrievedOn', 'licence', 'duplicate station id x', 'unknown station nope', 'segmentKm must have 1 entries']) assert.ok(errors.includes(part), part);
});

test('fixture: shortest takes the transfer, fewest_interchanges avoids it', () => {
  const s = one(FIXTURE, 'x', 'y', { mode: 'shortest', transferPenalty: 3 });
  assert.deepEqual(s.legs.map((l) => l.lineId), ['L1', 'L2']);
  assert.deepEqual([s.stops, s.interchanges, s.distanceKm, s.durationMin], [6, 1, 6, 12]);
  const f = one(FIXTURE, 'x', 'y', { mode: 'fewest_interchanges' });
  assert.deepEqual(f.legs.map((l) => l.lineId), ['L3']);
  assert.deepEqual([f.stops, f.interchanges], [12, 0]);
});

test('alternatives are distinct and include the other route', () => {
  const rs = findRoutes(FIXTURE, 'x', 'y', { alternatives: 2, transferPenalty: 3 });
  assert.ok(rs.length >= 2);
  const sigs = rs.map((r) => r.legs.map((l) => l.lineId).join('+'));
  assert.equal(new Set(sigs).size, sigs.length);
  assert.ok(sigs.includes('L3'));
});

test('same station, unknown station, unreachable station, and symmetry', () => {
  assert.equal(one(FIXTURE, 'x', 'x').stops, 0);
  assert.throws(() => findRoutes(FIXTURE, 'x', 'nope'), /unknown_station/);
  assert.deepEqual(findRoutes(FIXTURE, 'x', 'i1'), []);
  const a = one(FIXTURE, 'x', 'y', { transferPenalty: 3 }), b = one(FIXTURE, 'y', 'x', { transferPenalty: 3 });
  assert.deepEqual([a.stops, a.interchanges], [b.stops, b.interchanges]);
});

test('Kochi: Aluva to Pettah is 21 stops, no interchange, 24.843 km; unpublished distances give null', () => {
  const r = one(KOCHI, 'aluva', 'pettah');
  assert.deepEqual([r.stops, r.interchanges, r.distanceKm, r.durationMin], [21, 0, 24.843, null]);
  assert.equal(one(KOCHI, 'aluva', 'sn-junction').distanceKm, null);
});

test('station search handles aliases, punctuation and prefixes', () => {
  assert.equal(searchStations(KOCHI, 'lissie')[0].name, 'Town Hall');
  assert.equal(searchStations(KOCHI, 'mg road')[0].name, 'M. G. Road');
  assert.equal(searchStations(KOCHI, 'jln')[0].name, 'J. L. N. Stadium');
  assert.equal(searchStations(KOCHI, 'maha')[0].name, "Maharaja's College");
  assert.deepEqual(searchStations(KOCHI, 'zzz'), []);
  assert.deepEqual(searchStations(KOCHI, '  '), []);
});

test('unverified fares are withheld by default and labelled when explicitly requested', () => {
  const r = one(KOCHI, 'palarivattom', 'edapally');
  const hidden = fareFor('kochi', r, [KOCHI_FARES], TODAY);
  assert.deepEqual([hidden.amount, hidden.status], [null, 'WITHHELD_UNVERIFIED']);
  const est = fareFor('kochi', r, [KOCHI_FARES], TODAY, { includeUnverified: true });
  assert.deepEqual([est.amount, est.status], [20, 'UNVERIFIED_ESTIMATE']);
});

test('slab arithmetic reproduces these 8 third-party examples (a consistency check, NOT verification; see the mismatch test below)', () => {
  const cases: Array<[string, string, number]> = [
    ['palarivattom', 'changampuzha-park', 10], ['palarivattom', 'edapally', 20], ['palarivattom', 'pathadipalam', 20],
    ['palarivattom', 'cochin-university', 20], ['kaloor', 'companypady', 40], ['muttom', 'town-hall', 40],
    ['aluva', 'town-hall', 50], ['kaloor', 'ernakulam-south', 20],
  ];
  for (const [a, b, fare] of cases) assert.equal(fareFor('kochi', one(KOCHI, a, b), [KOCHI_FARES], TODAY, { includeUnverified: true }).amount, fare, `${a}-${b}`);
});

test('fares are unavailable when there is no table, no distance, or the same station', () => {
  const r = one(KOCHI, 'aluva', 'pettah');
  assert.equal(fareFor('kochi', r, [KOCHI_FARES], '2010-01-01', { includeUnverified: true }).status, 'UNAVAILABLE');
  assert.equal(fareFor('nowhere', r, [KOCHI_FARES], TODAY, { includeUnverified: true }).status, 'UNAVAILABLE');
  assert.match(String(fareFor('kochi', one(KOCHI, 'aluva', 'sn-junction'), [KOCHI_FARES], TODAY, { includeUnverified: true }).reason), /distance/);
  assert.equal(fareFor('kochi', one(KOCHI, 'aluva', 'aluva'), [KOCHI_FARES], TODAY).status, 'UNAVAILABLE');
});

test('a verified table returns VERIFIED, and bad fare tables are rejected', () => {
  const verified: FareTable = { ...KOCHI_FARES, id: 'v', status: 'verified' };
  assert.deepEqual([fareFor('kochi', one(KOCHI, 'palarivattom', 'edapally'), [verified], TODAY).amount, fareFor('kochi', one(KOCHI, 'palarivattom', 'edapally'), [verified], TODAY).status], [20, 'VERIFIED']);
  const bad: FareTable = { ...KOCHI_FARES, source: { sourceUrl: '', retrievedOn: '', licence: '' }, rule: { kind: 'distance_slabs', slabs: [{ upToKm: 5, fare: 20 }, { upToKm: 2, fare: 10 }] } };
  const errors = validateFareTable(bad).join(' | ');
  assert.ok(errors.includes('sourceUrl') && errors.includes('slabs must increase'));
});

test('the unverified Kochi slab table is NOT reliable: a third-party copy of the official chart disagrees at the 2 km edge', () => {
  // That copy lists both pairs at 20; the slab model says 10. This test documents the known error so nobody mistakes the table for truth.
  for (const [a, b] of [['pulinchodu', 'ambattukavu'], ['companypady', 'muttom']]) {
    const r = one(KOCHI, a, b);
    assert.ok(r.distanceKm !== null && r.distanceKm < 2);
    assert.equal(fareFor('kochi', r, [KOCHI_FARES], TODAY, { includeUnverified: true }).amount, 10);
    assert.equal(fareFor('kochi', r, [KOCHI_FARES], TODAY).status, 'WITHHELD_UNVERIFIED');
  }
});
