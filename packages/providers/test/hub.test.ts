import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHub } from '../src/hub.ts';
import type { Adapter, RawObservation } from '../src/hub.ts';
import { checkUse, validateManifest } from '../src/manifest.ts';
import type { ProviderManifest } from '../src/manifest.ts';
import { ProviderError } from '../src/resilience.ts';
import { MANIFESTS, OPENSKY_BLOCKED, RAILRADAR_DEVELOPER, SIMULATOR } from '../data/manifests.ts';

const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);
const base = (id: string, over: Partial<ProviderManifest> = {}): ProviderManifest => ({
  id, name: id, plan: 'test', modes: ['rail'], label: 'OFFICIAL_API', method: 'api', defaultConfidence: 0.8, priority: 1,
  limits: { perMinute: null, monthlyCap: 1000, costPerCall: 1, unit: 'requests' },
  resilience: { attempts: 3, baseDelayMs: 100, breakerFailures: 2, breakerOpenMs: 30_000 },
  licence: { allows: { display_own_app: true, store_history: true, b2b_api: true }, note: 'test', evidenceUrl: 'https://example.invalid/terms', checkedOn: '2026-12-14' },
  ...over,
});
const raw = (over: Partial<RawObservation> = {}): RawObservation => ({ entityId: 'T1', lat: 28.6, lon: 77.2, observedAt: NOW - 5000, accuracyM: 10, ...over });
function scripted(steps: Array<RawObservation[] | Error>) {
  const state = { calls: 0 };
  const adapter: Adapter = {
    async fetch() {
      const step = steps[Math.min(state.calls, steps.length - 1)];
      state.calls++;
      if (step instanceof Error) throw step;
      return step;
    },
  };
  return { adapter, state };
}
function rig() {
  const clock = { t: NOW, sleeps: [] as number[] };
  return { clock, now: () => clock.t, sleep: async (ms: number) => { clock.sleeps.push(ms); clock.t += ms; }, random: () => 1 };
}
const Q = { entityId: 'T1', mode: 'rail' as const, use: 'display_own_app' as const };
const transient = () => new ProviderError('503 from provider', true);

test('manifests: a valid one passes; label/method mismatch, non-live labels, missing cap, bad evidence and bad numbers fail', () => {
  assert.deepEqual(validateManifest(base('ok')), []);
  const bad = validateManifest(base('bad', {
    label: 'VERIFIED_LIVE_GPS', method: 'api', modes: [], defaultConfidence: 2,
    limits: { perMinute: 0, monthlyCap: null, costPerCall: -1, unit: 'requests' },
    licence: { allows: { display_own_app: true, store_history: true, b2b_api: true }, note: ' ', evidenceUrl: 'nope', checkedOn: 'today' },
  })).join(' | ');
  for (const part of ['requires method gps', 'modes must be', 'defaultConfidence', 'perMinute', 'costPerCall', 'monthly cap is required', 'evidenceUrl', 'checkedOn', 'licence.note']) assert.ok(bad.includes(part), part);
  assert.ok(validateManifest(base('sched', { label: 'SCHEDULED', method: 'timetable' })).join().includes('only carries live labels'));
});

test('shipped manifests are valid; RailRadar is display-only, OpenSky is blocked everywhere, nothing real is uncapped', () => {
  for (const m of MANIFESTS) assert.deepEqual(validateManifest(m), [], m.id);
  assert.equal(checkUse(RAILRADAR_DEVELOPER, 'display_own_app').ok, true);
  const b2b = checkUse(RAILRADAR_DEVELOPER, 'b2b_api');
  assert.ok(!b2b.ok && b2b.reason.includes('written agreement') && b2b.reason.includes('railradar.in/terms'));
  assert.equal(checkUse(RAILRADAR_DEVELOPER, 'store_history').ok, false);
  for (const u of ['display_own_app', 'store_history', 'b2b_api'] as const) assert.equal(checkUse(OPENSKY_BLOCKED, u).ok, false);
  assert.equal(OPENSKY_BLOCKED.limits.monthlyCap, 0);
  assert.ok(MANIFESTS.filter((m) => !m.simulated).every((m) => m.limits.monthlyCap !== null));
});

test('licence gate: a source that does not allow b2b_api is never called for a b2b request', async () => {
  const r = rig();
  const { adapter, state } = scripted([[raw()]]);
  const hub = createHub({ providers: [{ manifest: base('displayonly', { licence: { ...base('x').licence, allows: { display_own_app: true, store_history: false, b2b_api: false }, needsWrittenAgreementFor: ['b2b_api'] } }), adapter }], ...r });
  const res = await hub.query({ ...Q, use: 'b2b_api' });
  assert.equal(state.calls, 0);
  assert.deepEqual(res.observations, []);
  assert.equal(res.attempts[0].reason, 'licence');
  assert.ok(res.attempts[0].detail?.includes('written agreement'));
  assert.equal((await hub.query(Q)).providerId, 'displayonly');
});

test('the label comes from the manifest, never from the adapter; confidence is capped; source id is the manifest id', async () => {
  const r = rig();
  const sneaky = { ...raw(), label: 'VERIFIED_LIVE_GPS', confidence: 1 } as unknown as RawObservation;
  const hub = createHub({ providers: [{ manifest: base('crowd', { label: 'THIRD_PARTY_CROWDSOURCED', method: 'crowdsourced', defaultConfidence: 0.6 }), adapter: scripted([[sneaky]]).adapter }], ...r });
  const o = (await hub.query(Q)).observations[0];
  assert.deepEqual([o.label, o.method, o.sourceId, o.confidence], ['THIRD_PARTY_CROWDSOURCED', 'crowdsourced', 'crowd', 0.6]);
});

test('retry: transient errors back off exponentially then succeed; permanent errors are not retried', async () => {
  const r = rig();
  const a = scripted([transient(), transient(), [raw()]]);
  const res = await createHub({ providers: [{ manifest: base('p'), adapter: a.adapter }], ...r }).query(Q);
  assert.deepEqual([res.providerId, a.state.calls, r.clock.sleeps], ['p', 3, [100, 200]]);
  const r2 = rig();
  const b = scripted([new ProviderError('401 bad key', false)]);
  const res2 = await createHub({ providers: [{ manifest: base('p'), adapter: b.adapter }], ...r2 }).query(Q);
  assert.deepEqual([b.state.calls, res2.attempts[0].reason, r2.clock.sleeps], [1, 'error', []]);
});

test('failover: when the first source keeps failing the next one answers, and the answer carries the second source label', async () => {
  const r = rig();
  const first = scripted([transient()]);
  const second = scripted([[raw()]]);
  const hub = createHub({ providers: [
    { manifest: base('first', { priority: 1 }), adapter: first.adapter },
    { manifest: base('second', { priority: 2, label: 'OPERATOR_REPORTED', method: 'operator_feed' }), adapter: second.adapter },
  ], ...r });
  const res = await hub.query(Q);
  assert.deepEqual(res.attempts.map((a) => a.reason), ['error', 'ok']);
  assert.equal(first.state.calls, 3);
  assert.deepEqual([res.providerId, res.observations[0].label], ['second', 'OPERATOR_REPORTED']);
});

test('circuit breaker: opens after repeated failures, skips calls, allows one trial after the cool-down, re-opens or closes', async () => {
  const r = rig();
  const a = scripted([new ProviderError('down', false), new ProviderError('down', false), new ProviderError('still down', false), [raw()]]);
  const hub = createHub({ providers: [{ manifest: base('p'), adapter: a.adapter }], ...r });
  await hub.query(Q);
  await hub.query(Q); // second failure opens the breaker (breakerFailures = 2)
  const skipped = await hub.query(Q);
  assert.deepEqual([skipped.attempts[0].reason, a.state.calls], ['breaker_open', 2]);
  r.clock.t += 30_000;
  const trialFails = await hub.query(Q); // half-open trial, fails, re-opens
  assert.deepEqual([trialFails.attempts[0].reason, a.state.calls], ['error', 3]);
  assert.equal((await hub.query(Q)).attempts[0].reason, 'breaker_open');
  r.clock.t += 30_000;
  const trialWorks = await hub.query(Q); // half-open trial succeeds, closes
  assert.equal(trialWorks.providerId, 'p');
  assert.equal((await hub.query(Q)).providerId, 'p');
  assert.equal(hub.health()[0].breaker, 'closed');
});

test('rate limit: calls over the per-minute limit are skipped, and retries count against the limit', async () => {
  const r = rig();
  const a = scripted([[raw()]]);
  const hub = createHub({ providers: [{ manifest: base('p', { limits: { perMinute: 2, monthlyCap: 100, costPerCall: 1, unit: 'requests' } }), adapter: a.adapter }], ...r });
  await hub.query(Q);
  await hub.query(Q);
  assert.equal((await hub.query(Q)).attempts[0].reason, 'rate_limited');
  assert.equal(a.state.calls, 2);
  r.clock.t += 61_000;
  assert.equal((await hub.query(Q)).providerId, 'p');

  const r2 = rig();
  const f = scripted([transient()]);
  const hub2 = createHub({ providers: [{ manifest: base('q', { limits: { perMinute: 2, monthlyCap: 100, costPerCall: 1, unit: 'requests' } }), adapter: f.adapter }], ...r2 });
  const res = await hub2.query(Q);
  assert.equal(f.state.calls, 2); // the third attempt was stopped by our own limit
  assert.match(String(res.attempts[0].detail), /rate_limited after 2 call/);
});

test('monthly budget: spending stops at the cap, skipped providers spend nothing, and the cap resets next month', async () => {
  const r = rig();
  const a = scripted([[raw()]]);
  const hub = createHub({ providers: [{ manifest: base('p', { limits: { perMinute: null, monthlyCap: 5, costPerCall: 2, unit: 'INR' } }), adapter: a.adapter }], ...r });
  await hub.query(Q);
  await hub.query(Q);
  assert.equal(hub.health()[0].budget.used, 4);
  const blocked = await hub.query(Q);
  assert.deepEqual([blocked.attempts[0].reason, a.state.calls, hub.health()[0].budget.used], ['budget', 2, 4]);
  await hub.query({ ...Q, use: 'b2b_api', mode: 'flight' });
  assert.equal(hub.health()[0].budget.used, 4);
  r.clock.t = Date.UTC(2027, 0, 2);
  assert.equal((await hub.query(Q)).providerId, 'p');
  assert.equal(hub.health()[0].budget.used, 2);
});

test('bad data is dropped: future timestamps, out-of-range positions and other entities never get through', async () => {
  const r = rig();
  const bad = scripted([[raw({ observedAt: NOW + 600_000 }), raw({ lat: 91 }), raw({ entityId: 'OTHER' })]]);
  const good = scripted([[raw()]]);
  const hub = createHub({ providers: [
    { manifest: base('bad', { priority: 1 }), adapter: bad.adapter },
    { manifest: base('good', { priority: 2 }), adapter: good.adapter },
  ], ...r });
  const res = await hub.query(Q);
  assert.deepEqual([res.attempts[0].reason, res.attempts[0].dropped, res.providerId], ['invalid', 3, 'good']);
  assert.equal(hub.health().find((h) => h.id === 'bad')?.failures, 1);
});

test('a provider with no data is not a failure; the next one is tried; if all fail nothing is invented', async () => {
  const r = rig();
  const empty = scripted([[]]);
  const good = scripted([[raw()]]);
  const hub = createHub({ providers: [{ manifest: base('empty', { priority: 1 }), adapter: empty.adapter }, { manifest: base('good', { priority: 2 }), adapter: good.adapter }], ...r });
  const res = await hub.query(Q);
  assert.deepEqual(res.attempts.map((a) => a.reason), ['no_data', 'ok']);
  assert.equal(hub.health()[0].failures, 0);

  const r2 = rig();
  const dead = createHub({ providers: [{ manifest: base('dead'), adapter: scripted([new ProviderError('gone', false)]).adapter }], ...r2 });
  const none = await dead.query(Q);
  assert.deepEqual([none.observations, none.providerId], [[], null]);
});

test('simulated sources are refused unless explicitly allowed, and wrong-mode providers are skipped', async () => {
  const r = rig();
  const sim = scripted([[raw()]]);
  const sources = [{ manifest: SIMULATOR, adapter: sim.adapter }];
  assert.equal((await createHub({ providers: sources, ...r }).query(Q)).attempts[0].reason, 'simulated_not_allowed');
  assert.equal(sim.state.calls, 0);
  assert.equal((await createHub({ providers: sources, allowSimulated: true, ...r }).query(Q)).providerId, 'simulator');
  const flightOnly = createHub({ providers: [{ manifest: base('f', { modes: ['flight'] }), adapter: scripted([[raw()]]).adapter }], ...r });
  assert.equal((await flightOnly.query(Q)).attempts[0].reason, 'wrong_mode');
});

test('a call that never returns times out, is retried, and is reported without leaking provider details', async () => {
  const r = rig();
  let calls = 0;
  const hang: Adapter = { fetch: () => { calls++; return new Promise<RawObservation[]>(() => {}); } };
  const hub = createHub({ providers: [{ manifest: base('p', { resilience: { attempts: 2, baseDelayMs: 10, breakerFailures: 5, breakerOpenMs: 1000 } }), adapter: hang }], timeoutMs: 10, ...r });
  const res = await hub.query(Q);
  assert.deepEqual([calls, res.attempts[0].reason, res.attempts[0].detail], [2, 'error', 'timeout']);
});

test('the hub refuses invalid or duplicate provider configuration', () => {
  const r = rig();
  const ok = scripted([[raw()]]).adapter;
  assert.throws(() => createHub({ providers: [{ manifest: base('Bad Id!'), adapter: ok }], ...r }), /invalid provider configuration/);
  assert.throws(() => createHub({ providers: [{ manifest: base('a'), adapter: ok }, { manifest: base('a'), adapter: ok }], ...r }), /duplicate provider ids/);
});
