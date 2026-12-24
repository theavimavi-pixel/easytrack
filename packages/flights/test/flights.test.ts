import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLIGHTAWARE_AEROAPI_STANDARD, OPENSKY_BLOCKED } from '../../providers/data/manifests.ts';
import { createHub } from '../../providers/src/hub.ts';
import { createFlightAwareAdapter } from '../src/flightaware-adapter.ts';

test('FlightAware AeroAPI enforces HTTPS and licence gates B2B/store_history; OpenSky remains blocked', async () => {
  assert.throws(
    () => createFlightAwareAdapter({ apiKey: 'dummy-test-key', baseUrl: 'http://aeroapi.flightaware.com/aeroapi' }),
    /flightaware_base_url_must_be_https/,
  );

  const clock = Date.parse('2026-12-24T10:00:30Z');
  let calls = 0;

  const adapter = createFlightAwareAdapter({
    apiKey: 'dummy-test-flight-key',
    fetchFn: async () => {
      calls++;
      return new Response(
        JSON.stringify({
          flights: [{ last_position: { latitude: 28.5562, longitude: 77.1000, timestamp: '2026-12-24T10:00:00Z' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  const hub = createHub({
    providers: [
      { manifest: OPENSKY_BLOCKED, adapter },
      { manifest: FLIGHTAWARE_AEROAPI_STANDARD, adapter },
    ],
    now: () => clock,
    sleep: async () => {},
  });

  // B2B and store_history MUST never call FlightAware or OpenSky
  const b2b = await hub.query({ entityId: 'flight:AI101', mode: 'flight', use: 'b2b_api' });
  assert.equal(calls, 0);
  assert.equal(b2b.observations.length, 0);

  const hist = await hub.query({ entityId: 'flight:AI101', mode: 'flight', use: 'store_history' });
  assert.equal(calls, 0);
  assert.equal(hist.observations.length, 0);

  // display_own_app calls FlightAware (not OpenSky) and assigns OFFICIAL_API from manifest
  const disp = await hub.query({ entityId: 'flight:AI101', mode: 'flight', use: 'display_own_app' });
  assert.equal(calls, 1);
  assert.equal(disp.providerId, 'flightaware-aeroapi-standard');
  assert.equal(disp.observations[0]?.label, 'OFFICIAL_API');
  assert.equal(disp.observations[0]?.confidence, 0.85);
});

test('FlightAware AeroAPI hard monthly cap stops calls at the limit', async () => {
  const clock = Date.parse('2026-12-24T10:00:30Z');
  let calls = 0;

  const adapter = createFlightAwareAdapter({
    apiKey: 'dummy-test-flight-key',
    fetchFn: async () => {
      calls++;
      return new Response(
        JSON.stringify({
          flights: [{ last_position: { latitude: 28.5562, longitude: 77.1000, timestamp: '2026-12-24T10:00:00Z' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  const cappedManifest = {
    ...FLIGHTAWARE_AEROAPI_STANDARD,
    limits: { ...FLIGHTAWARE_AEROAPI_STANDARD.limits, monthlyCap: 1 },
  };
  const hub = createHub({ providers: [{ manifest: cappedManifest, adapter }], now: () => clock, sleep: async () => {} });

  const first = await hub.query({ entityId: 'flight:AI101', mode: 'flight', use: 'display_own_app' });
  assert.equal(first.observations.length, 1);
  assert.equal(calls, 1);

  const second = await hub.query({ entityId: 'flight:AI101', mode: 'flight', use: 'display_own_app' });
  assert.equal(second.observations.length, 0);
  assert.equal(calls, 1);
  assert.equal(second.attempts[0]?.reason, 'budget');
});
