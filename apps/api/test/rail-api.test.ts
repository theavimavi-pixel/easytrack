import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { RAILRADAR_DEVELOPER } from '../../../packages/providers/data/manifests.ts';
import { createHub } from '../../../packages/providers/src/hub.ts';
import { FIXTURE_RAIL_CATALOGUE } from '../../../packages/rail/data/fixture-timetable.ts';
import { createRailRadarAdapter } from '../../../packages/rail/src/railradar-adapter.ts';
import type { RailRadarMeta } from '../../../packages/rail/src/railradar-adapter.ts';
import { createWatchedRailService } from '../../../packages/rail/src/watched-poller.ts';
import { createApp } from '../src/app.ts';

test('HTTP /v1/rail/* end-to-end on fixtures: search, between, display_own_app status, and B2B licence block', async (t) => {
  const clock = Date.parse('2026-12-24T10:00:30Z');
  let railRadarCalls = 0;
  const metaMap = new Map<string, RailRadarMeta>();

  const adapter = createRailRadarAdapter({
    apiKey: 'dummy-test-railradar-key',
    onMeta: (id, m) => metaMap.set(id, m),
    fetchFn: async () => {
      railRadarCalls++;
      return new Response(
        JSON.stringify({
          trainNumber: '12951',
          lat: 25.2233,
          lon: 75.8814,
          observedAt: '2026-12-24T10:00:00Z',
          currentStationCode: 'KOTA',
          delayMinutes: 10,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  const hub = createHub({ providers: [{ manifest: RAILRADAR_DEVELOPER, adapter }], now: () => clock, sleep: async () => {} });
  const railService = createWatchedRailService({
    hub,
    catalogue: FIXTURE_RAIL_CATALOGUE,
    now: () => clock,
    metaLookup: (id) => metaMap.get(id),
  });
  railService.watch('12951');

  const app = createApp({ now: () => clock, hub, rail: { catalogue: FIXTURE_RAIL_CATALOGUE, service: railService } });
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise<void>((r) => app.server.close(() => r())));
  const base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;

  // 1. Search by name
  const searchRes = await fetch(`${base}/v1/rail/trains?q=rajdhani`);
  assert.equal(searchRes.status, 200);
  const searchBody = (await searchRes.json()) as { trains: Array<{ trainNumber: string }>; bookingAvailable: boolean };
  assert.equal(searchBody.trains[0]?.trainNumber, '12951');
  assert.equal(searchBody.bookingAvailable, false);

  // 2. Trains between stations
  const betweenRes = await fetch(`${base}/v1/rail/between?from=MMCT&to=NDLS`);
  assert.equal(betweenRes.status, 200);
  const betweenBody = (await betweenRes.json()) as { trains: Array<{ trainNumber: string }>; bookingAvailable: boolean };
  assert.equal(betweenBody.trains[0]?.trainNumber, '12951');
  assert.equal(betweenBody.bookingAvailable, false);

  // 3. B2B status path MUST NEVER call RailRadar
  const b2bRes = await fetch(`${base}/v1/rail/status?train=12951&use=b2b_api`);
  assert.equal(b2bRes.status, 200);
  const b2bBody = (await b2bRes.json()) as { label: string; lat: number | null };
  assert.equal(railRadarCalls, 0);
  assert.equal(b2bBody.label, 'DATA_UNAVAILABLE');
  assert.equal(b2bBody.lat, null);

  // 4. display_own_app calls RailRadar once and serves THIRD_PARTY_CROWDSOURCED
  const dispRes = await fetch(`${base}/v1/rail/status?train=12951&use=display_own_app`);
  assert.equal(dispRes.status, 200);
  const dispBody = (await dispRes.json()) as { label: string; currentStationCode: string; delayMinutes: number; bookingAvailable: boolean };
  assert.equal(railRadarCalls, 1);
  assert.equal(dispBody.label, 'THIRD_PARTY_CROWDSOURCED');
  assert.equal(dispBody.currentStationCode, 'KOTA');
  assert.equal(dispBody.delayMinutes, 10);
  assert.equal(dispBody.bookingAvailable, false);

  // 5. Non-GET refused with 405
  const postRes = await fetch(`${base}/v1/rail/trains`, { method: 'POST' });
  assert.equal(postRes.status, 405);
});
