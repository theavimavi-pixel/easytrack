import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { IncomingMessage } from 'node:http';
import { createApp } from '../src/app.ts';
import { createAccounts } from '../src/accounts.ts';
import type { AccountsOptions } from '../src/accounts.ts';
import { createDevStack } from '../src/dev-stack.ts';
import { createAuth } from '../../../packages/identity/src/auth.ts';
import { totpCode } from '../../../packages/identity/src/totp.ts';

const ADMIN = 'admin@example.test';
const USER = 'person@example.test';

async function boot(over: Partial<AccountsOptions> = {}) {
  const codes: Record<string, string> = {};
  const clock = { t: 1_800_000_000_000 };
  const stack = createDevStack({ now: () => clock.t, sendCode: (e, c) => { codes[e] = c; }, adminEmails: [ADMIN], ipLimit: over.ipLimit, clientIp: over.clientIp });
  await new Promise<void>((r) => stack.app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(stack.app.server.address() as { port: number }).port}`;
  const stop = () => { stack.app.server.closeAllConnections(); stack.app.server.close(); };
  return { stack, codes, clock, base, stop };
}
const post = (base: string, path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const cookieOf = (res: Response): string => (res.headers.getSetCookie()[0] ?? '').split(';')[0];
async function signIn(base: string, codes: Record<string, string>, email: string) {
  await post(base, '/v1/auth/request-code', { email });
  const res = await post(base, '/v1/auth/verify-code', { email, code: codes[email] });
  return { res, cookie: cookieOf(res) };
}
const me = async (base: string, cookie?: string) => (await fetch(`${base}/v1/auth/me`, { headers: cookie ? { cookie } : {} })).json() as Promise<{ user: { email: string; admin: boolean; mfaVerified?: boolean } | null; dev: boolean }>;

test('request-code: accepted without revealing the code; bad email, wrong content type, huge body, bad JSON and wrong method are refused', async () => {
  const { codes, base, stop } = await boot();
  try {
    const ok = await post(base, '/v1/auth/request-code', { email: USER });
    const text = await ok.text();
    assert.equal(ok.status, 202);
    assert.ok(codes[USER] && !text.includes(codes[USER]), 'the code must never be in the response');
    assert.equal((await post(base, '/v1/auth/request-code', { email: 'nope' })).status, 400);
    assert.equal((await post(base, '/v1/auth/request-code', 'email=a@b.c', { 'content-type': 'text/plain' })).status, 415);
    assert.equal((await post(base, '/v1/auth/request-code', JSON.stringify({ email: 'a@b.co', pad: 'x'.repeat(5000) }))).status, 413);
    assert.equal((await post(base, '/v1/auth/request-code', '{not json')).status, 400);
    const get = await fetch(`${base}/v1/auth/request-code`);
    assert.deepEqual([get.status, get.headers.get('allow')], [405, 'POST']);
    assert.equal((await fetch(`${base}/v1/auth/nothing`)).status, 404);
  } finally { stop(); }
});

test('sign-in: wrong code gives one generic answer; the right code sets a locked-down cookie; me reports the user', async () => {
  const { codes, base, stop } = await boot();
  try {
    await post(base, '/v1/auth/request-code', { email: USER });
    const bad = await post(base, '/v1/auth/verify-code', { email: USER, code: codes[USER] === '000000' ? '000001' : '000000' });
    assert.deepEqual([bad.status, await bad.json()], [401, { error: 'invalid_code' }]);
    const good = await post(base, '/v1/auth/verify-code', { email: USER, code: codes[USER] });
    assert.equal(good.status, 200);
    const setCookie = good.headers.getSetCookie()[0];
    for (const part of ['HttpOnly', 'SameSite=Strict', 'Path=/', 'Max-Age=43200']) assert.ok(setCookie.includes(part), part);
    assert.ok(!setCookie.includes('Secure'), 'plain http in development');
    const value = cookieOf(good).split('=')[1];
    assert.match(value, /^[A-Za-z0-9_-]{43}$/);
    assert.ok(!value.includes('person') && !value.includes('example'));
    assert.deepEqual((await me(base, cookieOf(good))).user, { email: USER, admin: false });
    assert.equal((await me(base)).user, null);
    assert.equal((await me(base, 'etn_session=abc')).user, null);
    assert.equal((await me(base, `etn_session=${'A'.repeat(43)}`)).user, null);
  } finally { stop(); }
});

test('five wrong codes burn the code over HTTP too; the right one then fails', async () => {
  const { codes, base, stop } = await boot();
  try {
    await post(base, '/v1/auth/request-code', { email: USER });
    for (let i = 0; i < 5; i++) assert.equal((await post(base, '/v1/auth/verify-code', { email: USER, code: '999999' === codes[USER] ? '999998' : '999999' })).status, 401);
    assert.equal((await post(base, '/v1/auth/verify-code', { email: USER, code: codes[USER] })).status, 401);
  } finally { stop(); }
});

test('administrator operator detail: 401 without a session, 403 for a normal user, 200 for an admin; the coarse health stays public', async () => {
  const { stack, codes, base, stop } = await boot();
  try {
    assert.equal((await fetch(`${base}/v1/health`)).status, 200);
    assert.equal((await fetch(`${base}/v1/health/providers`)).status, 401);
    const user = await signIn(base, codes, USER);
    assert.equal((await fetch(`${base}/v1/health/providers`, { headers: { cookie: user.cookie } })).status, 403);
    const admin = await signIn(base, codes, ADMIN);
    assert.deepEqual((await me(base, admin.cookie)).user, { email: ADMIN, admin: true });
    const res = await fetch(`${base}/v1/health/providers`, { headers: { cookie: admin.cookie } });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).providers.length, 3);
    // with no sign-in configured the detail endpoint does not exist at all
    const bare = createApp({ hub: stack.hub });
    await new Promise<void>((r) => bare.server.listen(0, '127.0.0.1', r));
    try { assert.equal((await fetch(`http://127.0.0.1:${(bare.server.address() as { port: number }).port}/v1/health/providers`)).status, 404); } finally { bare.server.closeAllConnections(); bare.server.close(); }
  } finally { stop(); }
});

test('cross-site requests are refused: foreign Origin, missing Origin with a session, Sec-Fetch-Site cross-site; same-origin sign-out works and kills the session', async () => {
  const { codes, base, stop } = await boot();
  try {
    const { cookie } = await signIn(base, codes, USER);
    assert.equal((await post(base, '/v1/auth/sign-out', {}, { cookie, origin: 'https://evil.example' })).status, 403);
    const noOrigin = await fetch(`${base}/v1/auth/sign-out`, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: '{}' });
    assert.equal(noOrigin.status, 403);
    assert.equal((await post(base, '/v1/auth/sign-out', {}, { cookie, 'sec-fetch-site': 'cross-site' })).status, 403);
    assert.equal((await post(base, '/v1/auth/request-code', { email: USER }, { origin: 'https://evil.example' })).status, 403);
    assert.equal((await me(base, cookie)).user?.email, USER, 'still signed in after the refused attempts');
    const out = await post(base, '/v1/auth/sign-out', {}, { cookie });
    assert.equal(out.status, 200);
    assert.ok(out.headers.getSetCookie()[0].includes('Max-Age=0'));
    assert.equal((await me(base, cookie)).user, null, 'the old cookie is dead on the server');
  } finally { stop(); }
});

test('per-IP limit on sign-in routes: 429 with Retry-After, other addresses unaffected, recovers after the window', async () => {
  const { clock, base, stop } = await boot({ ipLimit: { perWindow: 3, windowMs: 60_000 }, clientIp: (req: IncomingMessage) => String(req.headers['x-test-ip'] ?? 'a') });
  try {
    for (let i = 0; i < 3; i++) assert.equal((await post(base, '/v1/auth/request-code', { email: 'nope' })).status, 400);
    const blocked = await post(base, '/v1/auth/request-code', { email: 'nope' });
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('retry-after')) >= 1);
    assert.equal((await post(base, '/v1/auth/request-code', { email: 'nope' }, { 'x-test-ip': 'b' })).status, 400);
    clock.t += 61_000;
    assert.equal((await post(base, '/v1/auth/request-code', { email: 'nope' })).status, 400);
  } finally { stop(); }
});

test('sessions expire after 12 hours; the development flag is reported only by the dev stack', async () => {
  const { codes, clock, base, stop } = await boot();
  try {
    const { cookie } = await signIn(base, codes, USER);
    assert.equal((await me(base, cookie)).dev, true);
    clock.t += 13 * 3_600_000;
    assert.equal((await me(base, cookie)).user, null);
  } finally { stop(); }
});

test('production cookie settings: __Host- prefix and Secure; the app still reads it back; no dev flag', async () => {
  const codes: Record<string, string> = {};
  const now = () => 1_800_000_000_000;
  const auth = createAuth({ secret: 'test-secret', now, sendCode: (e, c) => { codes[e] = c; } });
  const app = createApp({ now, accounts: createAccounts({ auth, adminEmails: [ADMIN], secureCookies: true, now }) });
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  try {
    const { res, cookie } = await signIn(base, codes, ADMIN);
    const setCookie = res.headers.getSetCookie()[0];
    assert.ok(setCookie.startsWith('__Host-etn_session=') && setCookie.includes('; Secure') && setCookie.includes('Path=/') && !setCookie.includes('Domain'));
    const state = await me(base, cookie);
    assert.deepEqual([state.user?.admin, state.dev], [true, false]);
  } finally { app.server.closeAllConnections(); app.server.close(); }
});

test('administrator TOTP MFA: when requireAdminMfa is enabled, admin endpoints return 403 mfa_required until TOTP is verified', async () => {
  const codes: Record<string, string> = {};
  const clock = { t: 1_800_000_000_000 };
  const auth = createAuth({ secret: 'test-secret-'.repeat(3), now: () => clock.t, sendCode: (e, c) => { codes[e] = c; } });
  const { stack, stop: stopDev } = await boot();
  const app = createApp({
    now: () => clock.t,
    hub: stack.hub,
    accounts: createAccounts({ auth, adminEmails: [ADMIN], requireAdminMfa: true, now: () => clock.t, ipLimit: { perWindow: 50, windowMs: 60_000 } }),
  });
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  try {
    const admin = await signIn(base, codes, ADMIN);
    const blocked = await fetch(`${base}/v1/health/providers`, { headers: { cookie: admin.cookie } });
    assert.deepEqual([blocked.status, await blocked.json()], [403, { error: 'mfa_required' }]);

    // Normal user cannot call MFA setup
    const normal = await signIn(base, codes, USER);
    assert.equal((await post(base, '/v1/auth/mfa/setup', {}, { cookie: normal.cookie })).status, 403);

    // Admin enrols TOTP MFA
    const setupRes = await post(base, '/v1/auth/mfa/setup', {}, { cookie: admin.cookie });
    assert.equal(setupRes.status, 200);
    const { secret, otpauthUri } = (await setupRes.json()) as { secret: string; otpauthUri: string };
    assert.ok(secret.length >= 16 && otpauthUri.startsWith('otpauth://totp/'));

    // Wrong TOTP code is refused
    const bad = await post(base, '/v1/auth/mfa/verify', { code: '000000' === totpCode(secret, clock.t) ? '000001' : '000000' }, { cookie: admin.cookie });
    assert.equal(bad.status, 401);

    // Correct TOTP code upgrades session and unlocks /v1/health/providers
    const ok = await post(base, '/v1/auth/mfa/verify', { code: totpCode(secret, clock.t) }, { cookie: admin.cookie });
    assert.deepEqual([ok.status, await ok.json()], [200, { ok: true, mfaVerified: true }]);
    assert.equal((await me(base, admin.cookie)).user?.mfaVerified, true);
    assert.equal((await fetch(`${base}/v1/health/providers`, { headers: { cookie: admin.cookie } })).status, 200);
  } finally {
    app.server.closeAllConnections();
    app.server.close();
    stopDev();
  }
});

test('DPDP HTTP endpoints: authenticated user can export data and delete account with explicit confirmation', async () => {
  const { codes, base, stop } = await boot({ ipLimit: { perWindow: 50, windowMs: 60_000 } });
  try {
    assert.equal((await fetch(`${base}/v1/auth/export`)).status, 401);
    const { cookie } = await signIn(base, codes, USER);

    const expRes = await fetch(`${base}/v1/auth/export`, { headers: { cookie } });
    assert.equal(expRes.status, 200);
    const exp = (await expRes.json()) as { user: { email: string }; activeSessions: unknown[] };
    assert.equal(exp.user.email, USER);
    assert.equal(exp.activeSessions.length, 1);

    // Delete requires explicit confirm: "DELETE"
    assert.equal((await post(base, '/v1/auth/delete-account', { confirm: 'no' }, { cookie })).status, 400);
    // Cross-site delete is refused
    assert.equal((await post(base, '/v1/auth/delete-account', { confirm: 'DELETE' }, { cookie, origin: 'https://evil.example' })).status, 403);

    const delRes = await post(base, '/v1/auth/delete-account', { confirm: 'DELETE' }, { cookie });
    assert.deepEqual([delRes.status, await delRes.json()], [200, { ok: true, deleted: true }]);
    assert.ok(delRes.headers.getSetCookie()[0].includes('Max-Age=0'));
    assert.equal((await me(base, cookie)).user, null);
  } finally { stop(); }
});

test('cloud auth status and account vault sync enforce session, CSRF, DPDP export and erasure', async () => {
  const { base, codes, stop } = await boot({ ipLimit: { perWindow: 50, windowMs: 60_000 } });
  try {
    const stRes = await fetch(`${base}/v1/auth/status`);
    assert.equal(stRes.status, 200);
    const st = (await stRes.json()) as { cloudAuthConfigured: boolean };
    assert.equal(st.cloudAuthConfigured, true);

    // Unauthenticated sync is refused
    assert.equal((await fetch(`${base}/v1/account/sync`)).status, 401);

    const { cookie } = await signIn(base, codes, USER);

    // Cross-site PUT is refused
    const badPut = await fetch(`${base}/v1/account/sync`, {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json', origin: 'https://evil.example' },
      body: JSON.stringify({ savedTrips: [] }),
    });
    assert.equal(badPut.status, 403);

    // Same-origin PUT stores vault
    const putRes = await fetch(`${base}/v1/account/sync`, {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json', origin: base },
      body: JSON.stringify({ commute: { from: 'Rajiv Chowk', to: 'New Delhi' } }),
    });
    assert.equal(putRes.status, 200);

    // GET returns stored vault
    const getRes = await fetch(`${base}/v1/account/sync`, { headers: { cookie } });
    assert.equal(getRes.status, 200);
    const synced = (await getRes.json()) as { vault: { commute: { from: string } } };
    assert.equal(synced.vault.commute.from, 'Rajiv Chowk');

    // DPDP export includes travelVault
    const exp = (await (await fetch(`${base}/v1/auth/export`, { headers: { cookie } })).json()) as {
      travelVault: { commute: { from: string } };
    };
    assert.equal(exp.travelVault.commute.from, 'Rajiv Chowk');

    // DPDP delete-account wipes vault too
    const delRes = await post(base, '/v1/auth/delete-account', { confirm: 'DELETE' }, { cookie });
    assert.equal(delRes.status, 200);
  } finally { stop(); }
});
