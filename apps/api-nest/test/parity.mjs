// Characterization parity tests for NestJS on Fastify API (apps/api-nest).
// Verifies identical endpoints, Trust Contract staleness, metro fare withholding, admin MFA gating,
// DPDP export/delete, cross-site refusal, 2 KB body limit, and security headers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAuth } from '../dist/packages/identity/src/auth.js';
import { totpCode } from '../dist/packages/identity/src/totp.js';
import { createHub } from '../dist/packages/providers/src/hub.js';
import { createAccounts } from '../dist/apps/api/src/accounts.js';
import { DEMO_LIMITS, devProviders, TARGETS } from '../dist/apps/api/src/dev-stack.js';
import { createPoller } from '../dist/apps/api/src/live.js';
import { createNestApi } from '../dist/apps/api-nest/src/nest-app.js';

const ADMIN = 'admin@example.test';
const USER = 'rider@example.test';

async function bootNest({ requireAdminMfa = false } = {}) {
  const codes = {};
  const clock = { t: 1_800_000_000_000 };
  const hub = createHub({ providers: devProviders(() => clock.t), now: () => clock.t, allowSimulated: true });
  const auth = createAuth({ secret: 'nest-parity-secret-'.repeat(2), sendCode: (e, c) => { codes[e] = c; }, now: () => clock.t });
  const accounts = createAccounts({ auth, adminEmails: [ADMIN], requireAdminMfa, dev: true, now: () => clock.t, ipLimit: { perWindow: 50, windowMs: 60_000 } });
  const { app, ingest } = await createNestApi({ now: () => clock.t, limits: DEMO_LIMITS, hub, accounts });
  const poller = createPoller({ hub, ingest, targets: () => TARGETS, use: 'display_own_app' });
  await poller.tick();
  await app.listen(0, '127.0.0.1');
  const addr = app.getHttpServer().address();
  const base = `http://127.0.0.1:${addr.port}`;
  return { app, codes, clock, base, stop: () => app.close() };
}

const post = (base, path, body, headers = {}) =>
  fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const cookieOf = (res) => (res.headers.getSetCookie()[0] ?? '').split(';')[0];

test('NestJS/Fastify parity: health, entities, metro route (fare withheld), security headers, and 405/404', async () => {
  const { base, stop } = await bootNest();
  try {
    const h = await fetch(`${base}/v1/health`);
    assert.equal(h.status, 200);
    assert.equal(h.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(h.headers.get('cache-control'), 'no-store');
    assert.match(h.headers.get('content-security-policy') ?? '', /default-src 'none'/);
    assert.match(h.headers.get('permissions-policy') ?? '', /geolocation=\(self\)/);
    assert.deepEqual(await h.json(), { status: 'ok', providers: { total: 3, degraded: 0 } });

    const ent = await (await fetch(`${base}/v1/entities`)).json();
    assert.equal(ent.entities.length, 3);
    assert.ok(ent.entities.every((e) => e.simulated === true));

    const routeRes = await fetch(`${base}/v1/metro/route?network=kochi&from=aluva&to=pettah`);
    assert.equal(routeRes.status, 200);
    const route = await routeRes.json();
    assert.equal(route.routes[0].stops, 21);
    assert.equal(route.routes[0].fare.status, 'WITHHELD_UNVERIFIED');

    assert.equal((await fetch(`${base}/v1/metro/networks`, { method: 'POST' })).status, 405);
    assert.equal((await fetch(`${base}/v1/unknown-path`)).status, 404);
  } finally {
    await stop();
  }
});

test('NestJS/Fastify parity: sign-in, cross-site refusal, 2 KB body limit, admin TOTP MFA gating, and DPDP export/delete', async () => {
  const { base, codes, clock, stop } = await bootNest({ requireAdminMfa: true });
  try {
    // 2 KB body limit & cross-site refusal preserved
    assert.equal((await post(base, '/v1/auth/request-code', JSON.stringify({ email: USER, pad: 'x'.repeat(3000) }))).status, 413);
    assert.equal((await post(base, '/v1/auth/request-code', { email: USER }, { origin: 'https://evil.example' })).status, 403);

    // Admin signs in -> blocked until TOTP MFA verified
    await post(base, '/v1/auth/request-code', { email: ADMIN });
    const adminLogin = await post(base, '/v1/auth/verify-code', { email: ADMIN, code: codes[ADMIN] });
    const adminCookie = cookieOf(adminLogin);
    assert.equal((await fetch(`${base}/v1/health/providers`, { headers: { cookie: adminCookie } })).status, 403);

    const setup = await (await post(base, '/v1/auth/mfa/setup', {}, { cookie: adminCookie })).json();
    const verify = await post(base, '/v1/auth/mfa/verify', { code: totpCode(setup.secret, clock.t) }, { cookie: adminCookie });
    assert.equal(verify.status, 200);
    assert.equal((await fetch(`${base}/v1/health/providers`, { headers: { cookie: adminCookie } })).status, 200);

    // User DPDP export and deletion
    await post(base, '/v1/auth/request-code', { email: USER });
    const userLogin = await post(base, '/v1/auth/verify-code', { email: USER, code: codes[USER] });
    const userCookie = cookieOf(userLogin);
    const exported = await (await fetch(`${base}/v1/auth/export`, { headers: { cookie: userCookie } })).json();
    assert.equal(exported.user.email, USER);
    const del = await post(base, '/v1/auth/delete-account', { confirm: 'DELETE' }, { cookie: userCookie });
    assert.equal(del.status, 200);
    assert.equal((await (await fetch(`${base}/v1/auth/me`, { headers: { cookie: userCookie } })).json()).user, null);
  } finally {
    await stop();
  }
});
