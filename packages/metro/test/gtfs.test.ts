import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importGtfs, parseCsv } from '../src/gtfs.ts';
import type { GtfsMeta } from '../src/gtfs.ts';
import { findRoutes } from '../src/route.ts';
import { fareFor } from '../src/fare.ts';
import { handleMetro } from '../../../apps/api/src/metro-api.ts';
import { makeGtfs } from './gtfs-fixture.ts';

const meta = (over: Partial<GtfsMeta> = {}): GtfsMeta => ({
  networkId: 'synth', name: 'Synthetic GTFS', operator: 'nobody', official: true, distanceUnit: 'km',
  source: { sourceUrl: 'https://example.invalid/feed.zip', retrievedOn: '2026-12-14', licence: 'synthetic test data' }, ...over,
});

test('CSV parser: quotes, doubled quotes, CRLF, BOM, blank lines and short rows', () => {
  const rows = parseCsv('\uFEFFa,b,c\r\n1,"x, y","say ""hi"""\r\n\r\n2,only\r\n');
  assert.deepEqual(rows, [{ a: '1', b: 'x, y', c: 'say "hi"' }, { a: '2', b: 'only', c: '' }]);
  assert.deepEqual(parseCsv(''), []);
});

test('import: stations come from parent stations, lines keep running order, interchange is detected', () => {
  const r = importGtfs(makeGtfs(), meta());
  assert.deepEqual(r.network.stations.map((s) => s.id).sort(), ['A', 'B', 'C', 'D', 'E']);
  assert.equal(r.network.stations.find((s) => s.id === 'C')?.name, 'Gamma, Central');
  assert.deepEqual(r.network.lines.map((l) => [l.id, l.name, l.colour, l.stationIds.join('')]), [['R1', 'Red Line', '#FF0000', 'ABC'], ['R2', 'Green Line', '#00AA00', 'CDE']]);
  assert.deepEqual(r.network.lines[0].segmentMinutes, [2.5, 3.5]);
  assert.deepEqual(r.network.lines[0].segmentKm, [1.2, 1.3]);
  assert.deepEqual(r.warnings, []);
});

test('import: routes and fares work end to end, and a feed only vouches for its own dates', () => {
  const r = importGtfs(makeGtfs(), meta());
  assert.deepEqual(r.network.verification, { stations: 'official', fares: 'official', timings: 'official' });
  assert.equal(r.network.dataValidUntil, '2026-12-31');
  const route = findRoutes(r.network, 'A', 'E')[0];
  assert.deepEqual([route.stops, route.interchanges, route.distanceKm, route.durationMin], [4, 1, 4.6, 12]);
  const fares = r.fares ? [r.fares] : [];
  assert.deepEqual([fareFor('synth', route, fares, '2026-06-01').amount, fareFor('synth', route, fares, '2026-06-01').status], [40, 'VERIFIED']);
  assert.equal(fareFor('synth', findRoutes(r.network, 'E', 'A')[0], fares, '2026-06-01').amount, 40); // reverse direction uses the same pair
  const late = fareFor('synth', route, fares, '2027-02-01');
  assert.equal(late.status, 'UNAVAILABLE');
  assert.match(String(late.reason), /ended on 2027-01-01/);
});

test('import: a non-official feed stays unverified and its fares are withheld', () => {
  const r = importGtfs(makeGtfs(), meta({ official: false }));
  assert.deepEqual(r.network.verification, { stations: 'secondary', fares: 'unverified', timings: 'unverified' });
  const route = findRoutes(r.network, 'A', 'E')[0];
  assert.equal(fareFor('synth', route, r.fares ? [r.fares] : [], '2026-06-01').status, 'WITHHELD_UNVERIFIED');
});

test('import: distances need a stated unit; metres are converted', () => {
  const noUnit = importGtfs(makeGtfs(), meta({ distanceUnit: undefined }));
  assert.equal(findRoutes(noUnit.network, 'A', 'C')[0].distanceKm, null);
  assert.ok(noUnit.warnings.some((w) => w.includes('distanceUnit')));
  const files = makeGtfs({ 'stop_times.txt': makeGtfs()['stop_times.txt'].replace(/,(0|1\.2|2\.5|1\.3|1\.0|2\.1|1\.1)$/gm, (_m, v) => `,${Number(v) * 1000}`) });
  assert.equal(findRoutes(importGtfs(files, meta({ distanceUnit: 'm' })).network, 'A', 'C')[0].distanceKm, 2.5);
});

test('import: missing files, loops, other stop patterns, non-INR and conflicting fares are reported, never guessed', () => {
  const noTimes = { ...makeGtfs() };
  delete noTimes['stop_times.txt'];
  assert.throws(() => importGtfs(noTimes, meta()), /missing required file stop_times.txt/);

  const loop = makeGtfs({ 'stop_times.txt': makeGtfs()['stop_times.txt'] + '\nT1,08:09:00,08:09:00,A1,4,3.0' });
  assert.ok(importGtfs(loop, meta()).warnings.some((w) => w.includes('loop line')));

  const shortTurn = makeGtfs({ 'trips.txt': makeGtfs()['trips.txt'] + '\nR1,WK,T1x,0', 'stop_times.txt': makeGtfs()['stop_times.txt'] + '\nT1x,10:00:00,10:00:00,A1,1,0\nT1x,10:03:00,10:03:00,B1,2,1.2' });
  assert.ok(importGtfs(shortTurn, meta()).warnings.some((w) => w.includes('2 different stop patterns')));

  const usd = makeGtfs({ 'fare_attributes.txt': 'fare_id,price,currency_type\nF10,10,USD' });
  const u = importGtfs(usd, meta());
  assert.equal(u.fares, null);
  assert.ok(u.warnings.some((w) => w.includes('not in INR')));

  const clash = makeGtfs({ 'fare_rules.txt': makeGtfs()['fare_rules.txt'] + '\nF20,za,zb' });
  assert.ok(importGtfs(clash, meta()).warnings.some((w) => w.includes('conflicting fares')));
});

test('import: separate stop ids per line are merged only when you say so', () => {
  const split = makeGtfs({
    'stops.txt': makeGtfs()['stops.txt'].replace('C2,Gamma Green Platform,10.02,76.00,0,C,zc', 'G2,Gamma Green,10.02,76.00,0,,zc'),
    'stop_times.txt': makeGtfs()['stop_times.txt'].replace(/C2/g, 'G2'),
  });
  const without = importGtfs(split, meta());
  assert.deepEqual(findRoutes(without.network, 'A', 'E'), []); // two unconnected stations: no interchange is assumed
  const merged = importGtfs(split, meta({ mergeStations: [['C', 'G2']] }));
  assert.equal(findRoutes(merged.network, 'A', 'E')[0].interchanges, 1);
});

test('API notices when the operator data has expired', () => {
  const r = importGtfs(makeGtfs(), meta());
  const cat = { networks: [r.network], fareTables: r.fares ? [r.fares] : [] };
  const q = new URLSearchParams('network=synth&from=A&to=E');
  const inside = handleMetro('/v1/metro/route', q, cat, '2026-06-01')?.body as { notices: string[] };
  assert.ok(!inside.notices.some((n) => n.includes('ran until')));
  const outside = handleMetro('/v1/metro/route', q, cat, '2027-02-01')?.body as { notices: string[]; routes: Array<{ fare: { status: string } }> };
  assert.ok(outside.notices.some((n) => n.includes('ran until 2026-12-31')));
  assert.equal(outside.routes[0].fare.status, 'UNAVAILABLE');
});
