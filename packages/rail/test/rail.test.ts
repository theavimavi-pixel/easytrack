import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RAILRADAR_DEVELOPER } from '../../providers/data/manifests.ts';
import { createHub } from '../../providers/src/hub.ts';
import { FIXTURE_RAIL_CATALOGUE } from '../data/fixture-timetable.ts';
import { validateTimetableCatalogue } from '../src/model.ts';
import { createRailRadarAdapter, validateRailRadarPath } from '../src/railradar-adapter.ts';
import type { RailRadarMeta } from '../src/railradar-adapter.ts';
import { searchTrains, trainsBetweenStations } from '../src/search.ts';
import { createWatchedRailService } from '../src/watched-poller.ts';

// Recorded fixture payloads (no live network call in tests).
const RECORDED_FIXTURES: Record<string, unknown> = {
  '/v1/trains/12951/live': {
    trainNumber: '12951',
    lat: 25.2233,
    lon: 75.8814,
    observedAt: '2026-12-24T10:00:00Z',
    currentStationCode: 'KOTA',
    delayMinutes: 12,
    confidence: 0.95, // adapter attempts higher confidence; hub must cap at manifest defaultConfidence (0.6)
  },
  '/v1/trains/12002/live': {
    trainNumber: '12002',
    lat: 27.1579,
    lon: 77.9904,
    observedAt: '2026-12-24T10:00:00Z',
    currentStationCode: 'AGC',
    delayMinutes: 0,
  },
};

test('timetable provenance guard: fixture catalogue is valid and unverified; official timetable requires confirmedLicence=true', () => {
  assert.deepEqual(validateTimetableCatalogue(FIXTURE_RAIL_CATALOGUE), []);
  assert.equal(FIXTURE_RAIL_CATALOGUE.verification, 'unverified');
  assert.equal(FIXTURE_RAIL_CATALOGUE.source.confirmedLicence, false);

  const badOfficial = { ...FIXTURE_RAIL_CATALOGUE, verification: 'official' as const };
  const errs = validateTimetableCatalogue(badOfficial);
  assert.ok(errs.some((e) => e.includes('confirmedLicence')));
});

test('train search by number, name, and station + trains between stations (no booking)', () => {
  const byNum = searchTrains(FIXTURE_RAIL_CATALOGUE, '12951');
  assert.equal(byNum.length, 1);
  assert.equal(byNum[0]?.matchedBy, 'number');

  const byName = searchTrains(FIXTURE_RAIL_CATALOGUE, 'shatabdi');
  assert.equal(byName.length, 1);
  assert.equal(byName[0]?.trainNumber, '12002');
  assert.equal(byName[0]?.matchedBy, 'name');

  const byStation = searchTrains(FIXTURE_RAIL_CATALOGUE, 'KOTA');
  assert.equal(byStation.length, 1);
  assert.equal(byStation[0]?.matchedBy, 'station');

  const between = trainsBetweenStations(FIXTURE_RAIL_CATALOGUE, 'MMCT', 'NDLS');
  assert.equal(between.length, 1);
  assert.equal(between[0]?.trainNumber, '12951');
  assert.equal(between[0]?.stopsBetween, 3);
  assert.equal(between[0]?.distanceKm, 1384);
  assert.equal(between[0]?.bookingAvailable, false);

  // Reverse direction must NOT match a northbound-only fixture train.
  assert.deepEqual(trainsBetweenStations(FIXTURE_RAIL_CATALOGUE, 'NDLS', 'MMCT'), []);
});

test('RailRadar adapter hard-blocks PNR, seat, availability, and fare endpoints and enforces HTTPS', () => {
  assert.throws(() => validateRailRadarPath('/v1/pnr/1234567890'), /railradar_forbidden_endpoint/);
  assert.throws(() => validateRailRadarPath('/v1/trains/12951/seat'), /railradar_forbidden_endpoint/);
  assert.throws(() => validateRailRadarPath('/v1/trains/12951/availability'), /railradar_forbidden_endpoint/);
  assert.throws(() => validateRailRadarPath('/v1/trains/12951/fare'), /railradar_forbidden_endpoint/);
  assert.equal(validateRailRadarPath('/v1/trains/12951/live'), '/v1/trains/12951/live');

  assert.throws(
    () => createRailRadarAdapter({ apiKey: 'test-placeholder-key', baseUrl: 'http://api.railradar.in' }),
    /railradar_base_url_must_be_https/,
  );
});

test('RailRadar licence gate + contract test: B2B and store_history NEVER call RailRadar; display_own_app returns THIRD_PARTY_CROWDSOURCED', async () => {
  let clock = Date.parse('2026-12-24T10:00:30Z');
  let fetchCalls = 0;
  const metaMap = new Map<string, RailRadarMeta>();

  const adapter = createRailRadarAdapter({
    apiKey: 'dummy-test-railradar-key',
    onMeta: (id, m) => metaMap.set(id, m),
    fetchFn: async (input) => {
      fetchCalls++;
      const pathname = new URL(String(input)).pathname;
      const body = RECORDED_FIXTURES[pathname];
      if (!body) return new Response(null, { status: 404 });
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    },
  });

  const hub = createHub({
    providers: [{ manifest: RAILRADAR_DEVELOPER, adapter }],
    now: () => clock,
    sleep: async () => {},
  });

  const service = createWatchedRailService({
    hub,
    catalogue: FIXTURE_RAIL_CATALOGUE,
    now: () => clock,
    cacheTtlMs: 60_000,
    metaLookup: (id) => metaMap.get(id),
  });

  service.watch('12951');

  // 1. B2B path MUST NEVER call RailRadar
  const b2b = await service.getRunningStatus('12951', 'b2b_api');
  assert.equal(fetchCalls, 0);
  assert.equal(b2b.label, 'DATA_UNAVAILABLE');
  assert.equal(b2b.lat, null);
  assert.equal(b2b.lon, null);
  assert.match(b2b.notice, /not licensed|No live provider is licensed/i);

  // 2. store_history path MUST NEVER call RailRadar
  const hist = await service.getRunningStatus('12951', 'store_history');
  assert.equal(fetchCalls, 0);
  assert.equal(hist.label, 'DATA_UNAVAILABLE');

  // 3. display_own_app path calls RailRadar once, assigns THIRD_PARTY_CROWDSOURCED from manifest, caps confidence at 0.6
  const disp = await service.getRunningStatus('12951', 'display_own_app');
  assert.equal(fetchCalls, 1);
  assert.equal(disp.label, 'THIRD_PARTY_CROWDSOURCED');
  assert.equal(disp.sourceId, 'railradar-developer');
  assert.equal(disp.confidence, 0.6);
  assert.equal(disp.liveClaimAllowed, true);
  assert.equal(disp.currentStationCode, 'KOTA');
  assert.equal(disp.delayMinutes, 12);
  assert.equal(disp.cached, false);
  assert.equal(disp.bookingAvailable, false);

  // 4. Subsequent B2B call STILL refuses even when display cache is warm
  const b2bAfterWarm = await service.getRunningStatus('12951', 'b2b_api');
  assert.equal(fetchCalls, 1);
  assert.equal(b2bAfterWarm.label, 'DATA_UNAVAILABLE');
  assert.equal(b2bAfterWarm.lat, null);
});

test('watched-train shared cache protects 30,000/month budget and enforces staleness/unavailability', async () => {
  let clock = Date.parse('2026-12-24T10:00:20Z');
  let fetchCalls = 0;

  const adapter = createRailRadarAdapter({
    apiKey: 'dummy-test-railradar-key',
    fetchFn: async (input) => {
      fetchCalls++;
      const pathname = new URL(String(input)).pathname;
      const body = RECORDED_FIXTURES[pathname];
      if (!body) return new Response(null, { status: 404 });
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    },
  });

  const hub = createHub({
    providers: [{ manifest: RAILRADAR_DEVELOPER, adapter }],
    now: () => clock,
    sleep: async () => {},
  });

  const service = createWatchedRailService({
    hub,
    catalogue: FIXTURE_RAIL_CATALOGUE,
    now: () => clock,
    cacheTtlMs: 60_000,
  });

  // Unwatched train is NEVER polled
  const unwatched = await service.getRunningStatus('12002', 'display_own_app');
  assert.equal(fetchCalls, 0);
  assert.equal(unwatched.watched, false);
  assert.equal(unwatched.label, 'DATA_UNAVAILABLE');

  // Watch 12002: 20 consecutive lookups within 60s TTL make only 1 RailRadar call
  service.watch('12002');
  const first = await service.getRunningStatus('12002', 'display_own_app');
  assert.equal(fetchCalls, 1);
  assert.equal(first.cached, false);

  for (let i = 0; i < 19; i++) {
    const shared = await service.getRunningStatus('12002', 'display_own_app');
    assert.equal(shared.cached, true);
    assert.equal(shared.label, 'THIRD_PARTY_CROWDSOURCED');
  }
  assert.equal(fetchCalls, 1);

  // Advance clock by 20 minutes (past rail stale/unavailable threshold) without refreshing:
  // even if cache were still read or observation aged out, viewOf downgrades to DATA_UNAVAILABLE with no position.
  clock += 60 * 60 * 1000;
  const aged = await service.getRunningStatus('12002', 'display_own_app');
  // Adapter returns the same recorded 10:00:00Z timestamp which is now 30 min old (> 5 min rail limit * 3 = 15 min)
  assert.equal(aged.label, 'DATA_UNAVAILABLE');
  assert.equal(aged.lat, null);
  assert.equal(aged.lon, null);
  assert.equal(aged.liveClaimAllowed, false);
});
