import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLive } from '../../contracts/src/trust.ts';
import { createHub } from '../../providers/src/hub.ts';
import type { ProviderManifest } from '../../providers/src/manifest.ts';
import {
  DELHI_OTD_BUS_GTFS_RT,
  FLIGHTAWARE_AEROAPI_STANDARD,
  LOGISTICS_AIS140_OWNER_CONSENT,
  OPENSKY_BLOCKED,
  RAILRADAR_DEVELOPER,
} from '../../providers/data/manifests.ts';
import { createTenantService, hashApiKey } from '../src/tenants.ts';
import { createUsageBillingService } from '../src/billing.ts';
import { createB2bGateway } from '../src/b2b-gateway.ts';
import { assertPredictionLabel, createPredictionObservation } from '../src/predictions.ts';

const OWNED_B2B_MANIFEST: ProviderManifest = {
  id: 'etn-owned-operator-feed',
  name: 'EasyTrackNow Owned Direct Feed (test fixture)',
  plan: 'Owned/Licensed Direct Feed (fixture)',
  modes: ['metro'],
  label: 'OFFICIAL_API',
  method: 'api',
  defaultConfidence: 0.9,
  priority: 1,
  limits: { perMinute: 60, monthlyCap: 1000, costPerCall: 1, unit: 'requests' },
  resilience: { attempts: 1, baseDelayMs: 10, breakerFailures: 3, breakerOpenMs: 30_000 },
  licence: {
    allows: { display_own_app: true, store_history: true, b2b_api: true },
    note: 'Test fixture representing data EasyTrackNow owns or is explicitly licensed to redistribute.',
    evidenceUrl: 'https://easytracknow.in/legal/owned-data-fixture',
    checkedOn: '2026-12-24',
    needsWrittenAgreementFor: [],
  },
};

test('enterprise tenants & API keys: hash-only storage, timing-safe auth, revocation, and cross-tenant isolation', () => {
  const tenants = createTenantService(() => 1_700_000_000_000);
  tenants.createTenant({
    id: 'tenant_alpha',
    name: 'Alpha Logistics Pvt Ltd',
    monthlyQuota: 100,
    ratePerCallPaise: 50,
    active: true,
  });
  tenants.createTenant({
    id: 'tenant_beta',
    name: 'Beta Transit Corp',
    monthlyQuota: 100,
    ratePerCallPaise: 50,
    active: true,
  });

  const issued = tenants.issueApiKey({ tenantId: 'tenant_alpha', label: 'prod-key' });
  assert.ok(issued.rawKey.startsWith('etn_b2b_'));

  // Public listing never exposes raw key or hash
  const listed = tenants.listKeysForTenant('tenant_alpha');
  assert.equal(listed.length, 1);
  assert.equal('keyHashHex' in listed[0], false);
  assert.notEqual(listed[0].prefix, issued.rawKey);
  assert.equal(hashApiKey(issued.rawKey).length, 64);

  // Valid key authenticates
  const okAuth = tenants.authenticateApiKey(issued.rawKey);
  assert.equal(okAuth.ok, true);
  if (okAuth.ok) assert.equal(okAuth.tenant.id, 'tenant_alpha');

  // Cross-tenant revoke is denied
  assert.deepEqual(
    tenants.revokeApiKey({ tenantId: 'tenant_beta', keyId: issued.meta.keyId }),
    { ok: false, reason: 'cross_tenant_access_denied' },
  );

  // Owner revoke succeeds and immediately blocks authentication
  assert.deepEqual(
    tenants.revokeApiKey({ tenantId: 'tenant_alpha', keyId: issued.meta.keyId }),
    { ok: true },
  );
  assert.deepEqual(tenants.authenticateApiKey(issued.rawKey), {
    ok: false,
    reason: 'api_key_revoked',
  });
});

test('enterprise billing: enforces monthly quota fail-closed and produces idempotent INR paise invoices', () => {
  const tenants = createTenantService(() => 1_700_000_000_000);
  tenants.createTenant({
    id: 'tenant_meter',
    name: 'Metered Partner',
    monthlyQuota: 2,
    ratePerCallPaise: 125,
    active: true,
  });
  const billing = createUsageBillingService((id) => tenants.getTenant(id), () => 1_700_000_000_000);

  assert.deepEqual(billing.recordUsage({ tenantId: 'tenant_meter', periodYYYYMM: '2026-12' }), {
    allowed: true,
    unitsUsed: 1,
    remainingQuota: 1,
  });
  assert.deepEqual(billing.recordUsage({ tenantId: 'tenant_meter', periodYYYYMM: '2026-12' }), {
    allowed: true,
    unitsUsed: 2,
    remainingQuota: 0,
  });
  assert.deepEqual(billing.recordUsage({ tenantId: 'tenant_meter', periodYYYYMM: '2026-12' }), {
    allowed: false,
    reason: 'monthly_quota_exceeded',
  });

  const summary = billing.getUsageSummary({ tenantId: 'tenant_meter', periodYYYYMM: '2026-12' });
  assert.equal(summary.totalPaise, 250);

  const inv1 = billing.generateInvoiceSnapshot({
    tenantId: 'tenant_meter',
    periodYYYYMM: '2026-12',
    idempotencyKey: 'inv-2026-12-meter',
  });
  const inv2 = billing.generateInvoiceSnapshot({
    tenantId: 'tenant_meter',
    periodYYYYMM: '2026-12',
    idempotencyKey: 'inv-2026-12-meter',
  });
  assert.equal(inv1.invoiceId, inv2.invoiceId);
  assert.equal(inv1.totalPaise, 250);
  assert.equal(inv1.currency, 'INR');
  assert.equal(Object.isFrozen(inv1), true);
  assert.throws(
    () =>
      billing.generateInvoiceSnapshot({
        tenantId: 'tenant_meter',
        periodYYYYMM: '2026-11',
        idempotencyKey: 'inv-2026-12-meter',
      }),
    /idempotencyKey conflict/,
  );
});

test('B2B API licence gate: display-only/unconfirmed sources are NEVER called; owned B2B source succeeds', async () => {
  const nowMs = 1_700_000_000_000;
  let forbiddenCalls = 0;
  let ownedCalls = 0;

  const hub = createHub({
    now: () => nowMs,
    providers: [
      {
        manifest: RAILRADAR_DEVELOPER,
        adapter: {
          async fetch() {
            forbiddenCalls++;
            return [];
          },
        },
      },
      {
        manifest: FLIGHTAWARE_AEROAPI_STANDARD,
        adapter: {
          async fetch() {
            forbiddenCalls++;
            return [];
          },
        },
      },
      {
        manifest: DELHI_OTD_BUS_GTFS_RT,
        adapter: {
          async fetch() {
            forbiddenCalls++;
            return [];
          },
        },
      },
      {
        manifest: LOGISTICS_AIS140_OWNER_CONSENT,
        adapter: {
          async fetch() {
            forbiddenCalls++;
            return [];
          },
        },
      },
      {
        manifest: OPENSKY_BLOCKED,
        adapter: {
          async fetch() {
            forbiddenCalls++;
            return [];
          },
        },
      },
      {
        manifest: OWNED_B2B_MANIFEST,
        adapter: {
          async fetch(q) {
            ownedCalls++;
            return [{ entityId: q.entityId, lat: 10.02, lon: 76.31, observedAt: nowMs - 1000, confidence: 0.9 }];
          },
        },
      },
    ],
  });

  const tenants = createTenantService(() => nowMs);
  tenants.createTenant({
    id: 'tenant_b2b',
    name: 'B2B Consumer',
    monthlyQuota: 10,
    ratePerCallPaise: 100,
    active: true,
  });
  const { rawKey } = tenants.issueApiKey({ tenantId: 'tenant_b2b', label: 'main' });
  const billing = createUsageBillingService((id) => tenants.getTenant(id), () => nowMs);
  const gateway = createB2bGateway({
    tenants,
    billing,
    hub,
    currentPeriodYYYYMM: () => '2026-12',
  });

  // Rail, flight, bus, logistics must NEVER call display-only/blocked providers
  for (const [mode, entityId] of [
    ['rail', '12951'],
    ['flight', 'AI101'],
    ['bus', 'DL1PC0001'],
    ['logistics', 'TRUCK_01'],
  ] as const) {
    const res = await gateway.queryEntity({ apiKey: rawKey, entityId, mode });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.result.observations.length, 0);
      assert.ok(res.result.attempts.some((a) => a.reason === 'licence'));
    }
  }
  assert.equal(forbiddenCalls, 0);

  // Owned B2B-licensed metro source succeeds
  const metroRes = await gateway.queryEntity({ apiKey: rawKey, entityId: 'KMRL-01', mode: 'metro' });
  assert.equal(metroRes.ok, true);
  if (metroRes.ok) {
    assert.equal(metroRes.result.observations.length, 1);
    assert.equal(metroRes.result.providerId, 'etn-owned-operator-feed');
    assert.equal(metroRes.result.observations[0].label, 'OFFICIAL_API');
  }
  assert.equal(ownedCalls, 1);
});

test('B2B gateway: rejects unauthenticated calls and stops calling upstream once quota is exhausted', async () => {
  const nowMs = 1_700_000_000_000;
  let calls = 0;
  const hub = createHub({
    now: () => nowMs,
    providers: [
      {
        manifest: OWNED_B2B_MANIFEST,
        adapter: {
          async fetch(q) {
            calls++;
            return [{ entityId: q.entityId, lat: 10.02, lon: 76.31, observedAt: nowMs - 1000 }];
          },
        },
      },
    ],
  });

  const tenants = createTenantService(() => nowMs);
  tenants.createTenant({
    id: 'tenant_small',
    name: 'Small Quota',
    monthlyQuota: 1,
    ratePerCallPaise: 50,
    active: true,
  });
  const { rawKey } = tenants.issueApiKey({ tenantId: 'tenant_small', label: 'k1' });
  const billing = createUsageBillingService((id) => tenants.getTenant(id), () => nowMs);
  const gateway = createB2bGateway({
    tenants,
    billing,
    hub,
    currentPeriodYYYYMM: () => '2026-12',
  });

  const unauth = await gateway.queryEntity({ apiKey: 'bad-key', entityId: 'KMRL-01', mode: 'metro' });
  assert.deepEqual(unauth, { ok: false, status: 401, reason: 'invalid_key_format' });

  const first = await gateway.queryEntity({ apiKey: rawKey, entityId: 'KMRL-01', mode: 'metro' });
  assert.equal(first.ok, true);
  assert.equal(calls, 1);

  const second = await gateway.queryEntity({ apiKey: rawKey, entityId: 'KMRL-01', mode: 'metro' });
  assert.deepEqual(second, { ok: false, status: 429, reason: 'monthly_quota_exceeded' });
  assert.equal(calls, 1);
});

test('AI predictions: always labelled PREDICTED with method model and never live', () => {
  const nowMs = 1_700_000_000_000;
  const good = createPredictionObservation({
    entityId: '12951',
    mode: 'rail',
    lat: 28.64,
    lon: 77.22,
    predictedAtMs: nowMs - 5_000,
    nowMs,
    modelSourceId: 'etn_eta_model_v1',
    confidence: 0.99,
  });
  assert.equal(good.ok, true);
  if (good.ok) {
    assert.equal(good.value.label, 'PREDICTED');
    assert.equal(good.value.method, 'model');
    assert.equal(isLive(good.value.label), false);
    assert.equal(good.value.confidence, 0.95);
  }

  // Attempting to relabel a prediction as live or scheduled is rejected
  assert.deepEqual(assertPredictionLabel('OFFICIAL_API'), {
    ok: false,
    reason: 'predictions_must_be_labelled_PREDICTED',
  });
  const bad = createPredictionObservation({
    entityId: '12951',
    mode: 'rail',
    lat: 28.64,
    lon: 77.22,
    predictedAtMs: nowMs - 5_000,
    nowMs,
    modelSourceId: 'etn_eta_model_v1',
    confidence: 0.7,
    requestedLabel: 'VERIFIED_LIVE_GPS',
  });
  assert.equal(bad.ok, false);
});
