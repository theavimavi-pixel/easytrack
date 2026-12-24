import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DELHI_OTD_BUS_GTFS_RT } from '../../providers/data/manifests.ts';
import { createHub } from '../../providers/src/hub.ts';
import { createDelhiOtdBusAdapter } from '../src/delhi-otd-adapter.ts';

test('Delhi OTD bus GTFS-RT enforces HTTPS, licence gate, and OPERATOR_REPORTED label', async () => {
  assert.throws(
    () => createDelhiOtdBusAdapter({ apiKey: 'dummy-test-key', feedUrl: 'http://otd.delhi.gov.in/api/realtime/VehiclePositions.json' }),
    /delhi_otd_feed_url_must_be_https/,
  );

  const tsSec = Math.floor(Date.parse('2026-12-24T10:00:00Z') / 1000);
  const clock = Date.parse('2026-12-24T10:00:20Z');
  let calls = 0;

  const adapter = createDelhiOtdBusAdapter({
    apiKey: 'dummy-test-otd-key',
    fetchFn: async () => {
      calls++;
      return new Response(
        JSON.stringify({
          entity: [{
            id: 'DL1PC1234',
            vehicle: {
              vehicle: { id: 'DL1PC1234' },
              position: { latitude: 28.6139, longitude: 77.2090 },
              timestamp: tsSec,
            },
          }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  const hub = createHub({ providers: [{ manifest: DELHI_OTD_BUS_GTFS_RT, adapter }], now: () => clock, sleep: async () => {} });

  // B2B refused without calling Delhi OTD
  const b2b = await hub.query({ entityId: 'bus:DL1PC1234', mode: 'bus', use: 'b2b_api' });
  assert.equal(calls, 0);
  assert.equal(b2b.observations.length, 0);

  // display_own_app returns OPERATOR_REPORTED from manifest
  const disp = await hub.query({ entityId: 'bus:DL1PC1234', mode: 'bus', use: 'display_own_app' });
  assert.equal(calls, 1);
  assert.equal(disp.observations[0]?.label, 'OPERATOR_REPORTED');
  assert.equal(disp.observations[0]?.lat, 28.6139);
});
