import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDevStack, devProviders } from '../src/dev-stack.ts';
import { createAuth } from '../../../packages/identity/src/auth.ts';
import { createAccounts } from '../src/accounts.ts';
import { createApp } from '../src/app.ts';
import { createPoller } from '../src/live.ts';
import { createHub } from '../../../packages/providers/src/hub.ts';
import type { Adapter } from '../../../packages/providers/src/hub.ts';
import { ProviderError } from '../../../packages/providers/src/resilience.ts';
import { SIMULATOR } from '../../../packages/providers/data/manifests.ts';

const T0 = Date.UTC(2026, 11, 16, 6, 0, 0);
const byId = (stack: ReturnType<typeof createDevStack>) => Object.fromEntries(stack.app.entities().map((e) => [e.entityId, e]));

test('the poller feeds the store through the hub; every label comes from its provider manifest and is flagged simulated', async () => {
  let t = T0;
  const stack = createDevStack({ now: () => t });
  const s = await stack.poller.tick();
  assert.deepEqual([s.polled, s.accepted, s.empty], [3, 3, 0]);
  const e = byId(stack);
  assert.deepEqual([e['SIM-TRAIN-1'].label, e['SIM-TRAIN-2'].label, e['SIM-TRAIN-3'].label], ['VERIFIED_LIVE_GPS', 'THIRD_PARTY_CROWDSOURCED', 'OFFICIAL_API']);
  assert.deepEqual([e['SIM-TRAIN-1'].sourceId, e['SIM-TRAIN-1'].simulated], ['sim-gps', true]);
  assert.ok(Object.values(e).every((x) => x.simulated));
  t += 1000;
  assert.equal((await stack.poller.tick()).accepted, 3); // newer data replaces older
});

test('without polling, data goes stale and then unavailable (demo limit 10 s)', async () => {
  let t = T0;
  const stack = createDevStack({ now: () => t });
  await stack.poller.tick();
  t += 30_000;
  let e = byId(stack)['SIM-TRAIN-1'];
  assert.deepEqual([e.label, e.stale, e.liveClaimAllowed], ['VERIFIED_LIVE_GPS', true, false]);
  t += 60_000;
  e = byId(stack)['SIM-TRAIN-1'];
  assert.deepEqual([e.label, e.lat, e.liveClaimAllowed], ['DATA_UNAVAILABLE', null, false]);
});

test('a source that goes quiet is "no data", not a failure; its last position then goes stale', async () => {
  let t = T0;
  const stack = createDevStack({ now: () => t });
  let last = await stack.poller.tick();
  for (let i = 1; i <= 5; i++) { t = T0 + i * 5000; last = await stack.poller.tick(); }
  assert.deepEqual([last.accepted, last.empty], [2, 1]); // SIM-TRAIN-3 stopped after 20 s
  assert.equal(stack.hub.health().find((h) => h.id === 'sim-api')?.failures, 0);
  t = T0 + 30_000;
  const e = byId(stack)['SIM-TRAIN-3'];
  assert.deepEqual([e.stale, e.liveClaimAllowed], [true, false]);
});

test('licence gate end to end: polling for b2b_api ingests nothing, polling for display does', async () => {
  const t = T0;
  const stack = createDevStack({ now: () => t });
  const b2b = createPoller({ hub: stack.hub, ingest: stack.app.ingest, targets: () => [{ entityId: 'SIM-TRAIN-1', mode: 'metro' }], use: 'b2b_api' });
  const s = await b2b.tick();
  assert.deepEqual([s.accepted, s.empty, stack.app.entities().length], [0, 1, 0]);
  assert.equal((await stack.poller.tick()).accepted, 3);
});

test('outside the dev stack, simulated providers are refused: nothing reaches the store', async () => {
  const t = T0;
  const hub = createHub({ providers: devProviders(() => t), now: () => t }); // allowSimulated is off by default
  const app = createApp({ now: () => t, hub });
  const poller = createPoller({ hub, ingest: app.ingest, targets: () => [{ entityId: 'SIM-TRAIN-1', mode: 'metro' }], use: 'display_own_app' });
  const s = await poller.tick();
  assert.deepEqual([s.accepted, app.entities().length], [0, 0]);
});

test('overlapping rounds are skipped instead of piling up provider calls', async () => {
  const t = T0;
  let release = () => {};
  const gate = new Promise<void>((r) => { release = r; });
  const slow: Adapter = { fetch: async () => { await gate; return [{ entityId: 'SIM-TRAIN-2', lat: 10, lon: 76, observedAt: t - 1000, accuracyM: 50 }]; } };
  const m = { ...SIMULATOR, id: 'sim-slow', modes: ['rail' as const], label: 'THIRD_PARTY_CROWDSOURCED' as const, method: 'crowdsourced' as const };
  const hub = createHub({ providers: [{ manifest: m, adapter: slow }], now: () => t, allowSimulated: true });
  const app = createApp({ now: () => t, hub });
  const poller = createPoller({ hub, ingest: app.ingest, targets: () => [{ entityId: 'SIM-TRAIN-2', mode: 'rail' }], use: 'display_own_app' });
  const first = poller.tick();
  assert.equal((await poller.tick()).polled, 0);
  release();
  assert.equal((await first).accepted, 1);
});

test('health endpoints: ok when all sources work, degraded when one is paused, detail has no secrets', async () => {
  const t = T0;
  const failing: Adapter = { fetch: async () => { throw new ProviderError('down', false); } };
  const m = { ...SIMULATOR, id: 'sim-broken', modes: ['rail' as const], resilience: { attempts: 1, baseDelayMs: 0, breakerFailures: 2, breakerOpenMs: 60_000 } };
  const hub = createHub({ providers: [{ manifest: m, adapter: failing }], now: () => t, allowSimulated: true });
  const codes: Record<string, string> = {};
  const auth = createAuth({ secret: 'test-secret', now: () => t, sendCode: (e, c) => { codes[e] = c; } });
  auth.requestCode('ops@example.test');
  const cookie = `etn_session=${auth.verifyCode('ops@example.test', codes['ops@example.test'])}`;
  const accounts = createAccounts({ auth, adminEmails: ['ops@example.test'], now: () => t });
  const app = createApp({ now: () => t, hub, accounts });
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  try {
    const q = { entityId: 'X', mode: 'rail' as const, use: 'display_own_app' as const };
    assert.deepEqual(await (await fetch(`${base}/v1/health`)).json(), { status: 'ok', providers: { total: 1, degraded: 0 } });
    await hub.query(q);
    await hub.query(q);
    assert.deepEqual(await (await fetch(`${base}/v1/health`)).json(), { status: 'degraded', providers: { total: 1, degraded: 1 } });
    const detail = (await (await fetch(`${base}/v1/health/providers`, { headers: { cookie } })).json()).providers[0];
    assert.deepEqual([detail.id, detail.breaker, detail.failures, detail.budget.cap, detail.unit], ['sim-broken', 'open', 2, null, 'requests']);
    assert.deepEqual(Object.keys(detail).sort(), ['breaker', 'budget', 'failures', 'id', 'lastFailureAt', 'lastSuccessAt', 'plan', 'successes', 'unit']);
    for (const p of ['/status', '/status.js', '/status-view.js']) assert.equal((await fetch(`${base}${p}`)).status, 200, p);
  } finally { app.server.closeAllConnections(); app.server.close(); }
});
