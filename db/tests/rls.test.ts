// Real-Postgres tests: Row-Level Security, Trust Contract CHECK constraints, Postgres repositories
// (auth, hashed sessions, admin TOTP MFA, tenancy + RLS, DPDP export/deletion), and append-only audit log.
// Runs only when DATABASE_URL is set AND ETN_TEST_DB_RESET=1, because it DROPS live/identity/tenant/audit schemas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createPostgresAuditLog, createPostgresAuth, createPostgresTenancy } from '../../packages/identity/src/postgres-store.ts';
import { totpCode } from '../../packages/identity/src/totp.ts';

const URL_ = process.env.DATABASE_URL;
const skip = !URL_ || process.env.ETN_TEST_DB_RESET !== '1' ? 'set DATABASE_URL and ETN_TEST_DB_RESET=1 (drops schemas!) to run' : false;
const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const U = '33333333-3333-3333-3333-333333333333';

const psql = (sql: string): string =>
  execFileSync('psql', [String(URL_), '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-At', '-c', sql], { encoding: 'utf8' }).trim();
const last = (s: string): string => s.split('\n').pop() ?? '';
const asOrg = (org: string | null, stmt: string): string =>
  last(psql(`BEGIN; SET LOCAL ROLE etn_app; ${org ? `SELECT set_config('app.org_id','${org}',true);` : ''} ${stmt}; COMMIT;`));

if (!skip) {
  psql('DROP SCHEMA IF EXISTS live, tenant, identity, audit CASCADE');
  for (const f of readdirSync('db/migrations').sort()) psql(readFileSync(`db/migrations/${f}`, 'utf8'));
  psql(`INSERT INTO identity.users(id,email) VALUES ('${U}','a@example.com');
        INSERT INTO identity.organisations(id,name) VALUES ('${A}','A'),('${B}','B');
        INSERT INTO tenant.watch_item(org_id,entity_id,created_by) VALUES ('${A}','x1','${U}'),('${A}','x2','${U}'),('${B}','y1','${U}')`);
}

test('RLS: each organisation sees only its own rows', { skip }, () => {
  assert.equal(asOrg(A, 'SELECT count(*) FROM tenant.watch_item'), '2');
  assert.equal(asOrg(B, 'SELECT count(*) FROM tenant.watch_item'), '1');
});

test('RLS fails closed: no organisation context means no rows', { skip }, () => {
  assert.equal(asOrg(null, 'SELECT count(*) FROM tenant.watch_item'), '0');
});

test('RLS: org A cannot insert, update or delete org B rows', { skip }, () => {
  assert.throws(() => asOrg(A, `INSERT INTO tenant.watch_item(org_id,entity_id,created_by) VALUES ('${B}','evil','${U}')`), /row-level security/);
  assert.equal(asOrg(A, `WITH u AS (UPDATE tenant.watch_item SET entity_id='hacked' WHERE org_id='${B}' RETURNING 1) SELECT count(*) FROM u`), '0');
  assert.equal(asOrg(A, `WITH d AS (DELETE FROM tenant.watch_item WHERE org_id='${B}' RETURNING 1) SELECT count(*) FROM d`), '0');
  assert.equal(last(psql(`SELECT count(*) FROM tenant.watch_item WHERE org_id='${B}' AND entity_id='y1'`)), '1');
});

test('Trust Contract CHECK constraints: valid GPS row inserts; mismatched method, missing fix, and unavailable with position are refused', { skip }, () => {
  const valid = psql(`INSERT INTO live.observation (entity_id, mode, location, observed_at, source_id, method, accuracy_m, confidence, verification)
    VALUES ('rail:123', 'rail', ST_SetSRID(ST_MakePoint(76.30, 10.01), 4326)::geography, '2026-12-24T10:00:00Z', 'sim-gps', 'gps', 15, 0.9, 'VERIFIED_LIVE_GPS')
    RETURNING entity_id`);
  assert.equal(last(valid), 'rail:123');
  assert.throws(() => psql(`INSERT INTO live.observation (entity_id, mode, location, observed_at, source_id, method, accuracy_m, confidence, verification)
    VALUES ('rail:bad1', 'rail', ST_SetSRID(ST_MakePoint(76.30, 10.01), 4326)::geography, '2026-12-24T10:01:00Z', 'sim-gps', 'timetable', 15, 0.9, 'VERIFIED_LIVE_GPS')`), /label_matches_method/);
  assert.throws(() => psql(`INSERT INTO live.observation (entity_id, mode, location, observed_at, source_id, method, accuracy_m, confidence, verification)
    VALUES ('rail:bad2', 'rail', NULL, '2026-12-24T10:02:00Z', 'sim-gps', 'gps', NULL, 0.9, 'VERIFIED_LIVE_GPS')`), /verified_needs_fix/);
  assert.throws(() => psql(`INSERT INTO live.observation (entity_id, mode, location, observed_at, source_id, method, accuracy_m, confidence, verification)
    VALUES ('rail:bad3', 'rail', ST_SetSRID(ST_MakePoint(76.30, 10.01), 4326)::geography, '2026-12-24T10:03:00Z', 'sim-none', 'none', NULL, 0.0, 'DATA_UNAVAILABLE')`), /unavailable_has_no_position/);
});

test('Postgres auth + admin TOTP MFA: hashed sessions, rate limit, encrypted MFA secret, replay refusal, and sign-out', { skip }, () => {
  const codes: Record<string, string> = {};
  const clock = { t: 1_800_000_000_000 };
  const auth = createPostgresAuth({
    databaseUrl: String(URL_),
    secret: 'pg-test-secret-'.repeat(3),
    sendCode: (e, c) => { codes[e] = c; },
    now: () => clock.t,
  });

  // Request code, verify code -> session stored ONLY as SHA-256 hash
  auth.requestCode('Founder@EasyTrackNow.test');
  const token = auth.verifyCode('founder@easytracknow.test', codes['founder@easytracknow.test']);
  const rawMatches = psql(`SELECT count(*) FROM identity.sessions WHERE token_hash = '${token}'`);
  assert.equal(rawMatches, '0', 'raw session token must never be stored in Postgres');

  const sess = auth.authenticate(token);
  assert.ok(sess && sess.email === 'founder@easytracknow.test' && sess.mfaVerified === false);

  // Admin MFA: secret is encrypted at rest, replay of same 30 s code is refused
  const { secret, otpauthUri } = auth.enrollMfa(sess.userId, sess.email);
  assert.ok(otpauthUri.startsWith('otpauth://totp/'));
  const storedEnc = psql(`SELECT secret_enc FROM identity.admin_mfa WHERE user_id = '${sess.userId}'`);
  assert.ok(!storedEnc.includes(secret), 'TOTP secret must be encrypted at rest');

  const code = totpCode(secret, clock.t);
  assert.equal(auth.verifyMfa(token, code), true);
  assert.equal(auth.authenticate(token)?.mfaVerified, true);
  assert.equal(auth.verifyMfa(token, code), false, 'replaying the same TOTP step must fail');

  // Sign out revokes session in Postgres
  auth.signOut(token);
  assert.equal(auth.authenticate(token), null);

  // Rate limit: 3 codes per 15 min window (1 already sent above -> 2 more allowed, 4th refused)
  auth.requestCode('founder@easytracknow.test');
  auth.requestCode('founder@easytracknow.test');
  assert.throws(() => auth.requestCode('founder@easytracknow.test'), /rate_limited/);
});

test('Postgres tenancy + RLS + DPDP export and account deletion', { skip }, () => {
  const codes: Record<string, string> = {};
  const clock = { t: 1_800_000_100_000 };
  const auth = createPostgresAuth({
    databaseUrl: String(URL_),
    secret: 'pg-test-secret-'.repeat(3),
    sendCode: (e, c) => { codes[e] = c; },
    now: () => clock.t,
  });
  const tenancy = createPostgresTenancy({ databaseUrl: String(URL_) });

  auth.requestCode('alice@example.test');
  const aliceToken = auth.verifyCode('alice@example.test', codes['alice@example.test']);
  const alice = auth.authenticate(aliceToken)!;

  auth.requestCode('bob@example.test');
  const bobToken = auth.verifyCode('bob@example.test', codes['bob@example.test']);
  const bob = auth.authenticate(bobToken)!;

  const orgA = tenancy.createOrg(alice.userId, 'Alpha Transit');
  const orgB = tenancy.createOrg(bob.userId, 'Beta Logistics');

  const itemA = tenancy.watchlist(orgA).add('RAIL-12951');
  assert.equal(tenancy.watchlist(orgA).list().length, 1);
  // Cross-org isolation enforced by RLS + membership checks
  assert.throws(() => tenancy.watchlist(orgB).get(itemA.id), /not_found/);
  assert.throws(() => tenancy.principalFor(bob.userId, orgA.orgId), /forbidden/);

  // Role management + last-owner protection
  tenancy.setRole(orgA, bob.userId, 'viewer');
  const bobInA = tenancy.principalFor(bob.userId, orgA.orgId);
  assert.equal(tenancy.watchlist(bobInA).list().length, 1);
  assert.throws(() => tenancy.watchlist(bobInA).add('RAIL-99999'), /forbidden/);
  assert.throws(() => tenancy.removeMember(orgA, alice.userId), /last_owner/);

  // DPDP export includes user, org membership, watch item created, and audit trail
  const exported = auth.exportUserData(alice.userId);
  assert.equal(exported.user.email, 'alice@example.test');
  assert.equal(exported.organisations.length, 1);
  assert.equal(exported.watchItemsCreated.length, 1);
  assert.equal(exported.watchItemsCreated[0].entityId, 'RAIL-12951');
  assert.ok(exported.auditEvents.some((e) => e.action === 'account.exported'));

  // DPDP delete removes user & sessions, anonymises created_by on watch_item, and preserves audit log
  auth.deleteAccount(alice.userId);
  assert.equal(auth.authenticate(aliceToken), null);
  assert.equal(psql(`SELECT count(*) FROM identity.users WHERE id = '${alice.userId}'`), '0');
  assert.equal(psql(`SELECT count(*) FROM audit.event WHERE actor_user_id = '${alice.userId}' AND action = 'account.deleted'`), '1');
});

test('Append-only audit log: UPDATE and DELETE are refused both for etn_app and for table owner', { skip }, () => {
  const audit = createPostgresAuditLog({ databaseUrl: String(URL_) });
  audit.append({ actorUserId: U, action: 'security.check', metadata: { ok: true } });
  // Trigger blocks UPDATE and DELETE even as table owner
  assert.throws(() => psql(`UPDATE audit.event SET action = 'tampered' WHERE action = 'security.check'`), /append-only/);
  assert.throws(() => psql(`DELETE FROM audit.event WHERE action = 'security.check'`), /append-only/);
  // etn_app also lacks UPDATE/DELETE privileges
  assert.throws(() => psql(`BEGIN; SET LOCAL ROLE etn_app; UPDATE audit.event SET action = 'tampered'; COMMIT;`), /permission denied|append-only/);
  assert.throws(() => psql(`BEGIN; SET LOCAL ROLE etn_app; DELETE FROM audit.event; COMMIT;`), /permission denied|append-only/);
});
