import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOGISTICS_AIS140_OWNER_CONSENT } from '../../providers/data/manifests.ts';
import { createHub } from '../../providers/src/hub.ts';
import { createAis140Adapter, hasActiveOwnerConsent } from '../src/ais140-adapter.ts';
import type { OwnerConsentRecord } from '../src/ais140-adapter.ts';

test('AIS-140 logistics enforces explicit, unrevoked owner consent before calling provider', async () => {
  const clock = Date.parse('2026-12-24T10:00:10Z');
  let calls = 0;

  const consents = new Map<string, OwnerConsentRecord>([
    ['DEV-ACTIVE', { deviceId: 'DEV-ACTIVE', ownerId: 'fleet-1', granted: true, grantedAt: '2026-12-24T00:00:00Z', revokedAt: null }],
    ['DEV-REVOKED', { deviceId: 'DEV-REVOKED', ownerId: 'fleet-1', granted: true, grantedAt: '2026-12-24T00:00:00Z', revokedAt: '2026-12-24T05:00:00Z' }],
  ]);

  assert.equal(hasActiveOwnerConsent(undefined), false);
  assert.equal(hasActiveOwnerConsent(consents.get('DEV-REVOKED')), false);
  assert.equal(hasActiveOwnerConsent(consents.get('DEV-ACTIVE')), true);

  const adapter = createAis140Adapter({
    apiKey: 'test-key',
    baseUrl: 'https://ais140.example.invalid',
    getConsent: (deviceId) => consents.get(deviceId),
    fetchFn: async () => {
      calls++;
      return new Response(
        JSON.stringify({ lat: 19.0760, lon: 72.8777, accuracyM: 8, observedAt: '2026-12-24T10:00:00Z' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  const hub = createHub({ providers: [{ manifest: LOGISTICS_AIS140_OWNER_CONSENT, adapter }], now: () => clock, sleep: async () => {} });

  // No consent -> refused before HTTP fetch
  const missing = await hub.query({ entityId: 'logistics:DEV-NONE', mode: 'logistics', use: 'display_own_app' });
  assert.equal(calls, 0);
  assert.equal(missing.observations.length, 0);

  // Revoked consent -> refused before HTTP fetch
  const revoked = await hub.query({ entityId: 'logistics:DEV-REVOKED', mode: 'logistics', use: 'display_own_app' });
  assert.equal(calls, 0);
  assert.equal(revoked.observations.length, 0);

  // Active consent -> allowed, assigned VERIFIED_LIVE_GPS from manifest
  const ok = await hub.query({ entityId: 'logistics:DEV-ACTIVE', mode: 'logistics', use: 'display_own_app' });
  assert.equal(calls, 1);
  assert.equal(ok.observations[0]?.label, 'VERIFIED_LIVE_GPS');
  assert.equal(ok.observations[0]?.accuracyM, 8);
});
