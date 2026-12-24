import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.ts';
import { handleMetro } from '../src/metro-api.ts';
import type { MetroCatalogue } from '../src/metro-api.ts';
import { KOCHI, KOCHI_FARES } from '../../../packages/metro/data/kochi.ts';

const cat: MetroCatalogue = { networks: [KOCHI], fareTables: [KOCHI_FARES] };
const get = (path: string, query: string, c: MetroCatalogue = cat) => handleMetro(path, new URLSearchParams(query), c, '2026-12-13');
type R = { status: number; body: any };
const ok = (path: string, query: string, c?: MetroCatalogue): R => get(path, query, c) as R;

test('catalogue lists real networks only, with verification and source', () => {
  const r = ok('/v1/metro/networks', '');
  assert.deepEqual(r.body.networks.map((n: { id: string }) => n.id), ['kochi']);
  assert.equal(r.body.networks[0].verification.fares, 'unverified');
  assert.match(r.body.networks[0].source.url, /^https:/);
});

test('station search and route happy path (fare withheld, notices present, no invented duration)', () => {
  assert.equal(ok('/v1/metro/stations', 'network=kochi&q=lissie').body.stations[0].name, 'Town Hall');
  const r = ok('/v1/metro/route', 'network=kochi&from=Aluva&to=pettah');
  assert.equal(r.status, 200);
  const route = r.body.routes[0];
  assert.deepEqual([route.stops, route.interchanges, route.distanceKm, route.durationMin], [21, 0, 24.843, null]);
  assert.deepEqual([route.fare.amount, route.fare.status], [null, 'WITHHELD_UNVERIFIED']);
  assert.equal(route.legs[0].stations.length, 22);
  assert.ok(r.body.notices.length === 3);
});

test('unverified fares appear only when explicitly enabled, and are labelled', () => {
  const r = ok('/v1/metro/route', 'network=kochi&from=palarivattom&to=edapally', { ...cat, showUnverifiedFares: true });
  assert.deepEqual([r.body.routes[0].fare.amount, r.body.routes[0].fare.status], [20, 'UNVERIFIED_ESTIMATE']);
});

test('input validation: unknown network/station, ambiguity, bad mode, alternatives and date, unreachable', () => {
  assert.equal(ok('/v1/metro/route', 'network=nope&from=a&to=b').status, 404);
  assert.equal(ok('/v1/metro/route', 'network=kochi&from=zzz&to=aluva').status, 404);
  const amb = ok('/v1/metro/route', 'network=kochi&from=a&to=pettah');
  assert.equal(amb.status, 400);
  assert.equal(amb.body.error, 'ambiguous_station');
  assert.ok(amb.body.candidates.length > 1);
  assert.equal(ok('/v1/metro/route', 'network=kochi&from=aluva&to=pettah&mode=fastest').status, 400);
  assert.equal(ok('/v1/metro/route', 'network=kochi&from=aluva&to=pettah&alternatives=9').status, 400);
  assert.equal(ok('/v1/metro/route', 'network=kochi&from=aluva&to=pettah&date=tomorrow').status, 400);
  assert.equal(get('/v1/metro/other', ''), null);
});

test('served over HTTP with the default catalogue; non-GET still refused', async () => {
  const app = createApp({ now: () => 1_800_000_000_000 });
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  try {
    const res = await fetch(`${base}/v1/metro/route?network=kochi&from=aluva&to=town%20hall`);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).routes[0].stops, 13);
    assert.equal((await fetch(`${base}/v1/metro/networks`, { method: 'POST' })).status, 405);
    assert.equal((await fetch(`${base}/v1/metro/route?network=kochi&from=aluva&to=pettah&mode=fastest`)).status, 400);
  } finally { app.server.closeAllConnections(); app.server.close(); }
});

test('network geometry endpoint returns stations (with coordinates or null) and ordered lines', () => {
  const r = ok('/v1/metro/network', 'network=kochi');
  assert.equal(r.status, 200);
  assert.equal(r.body.stations.length, 25);
  assert.equal(r.body.lines[0].stationIds.length, 25);
  assert.equal(r.body.stations.filter((s: { lat: number | null }) => s.lat === null).length, 3);
  assert.deepEqual(r.body.stations.find((s: { id: string }) => s.id === 'town-hall').aliases, ['Lissie']);
  assert.equal(ok('/v1/metro/network', 'network=nope').status, 404);
});
