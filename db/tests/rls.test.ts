// Real-Postgres test of Row-Level Security and Trust Contract CHECK constraints.
// Runs only when DATABASE_URL is set AND ETN_TEST_DB_RESET=1,
// because it DROPS the live/identity/tenant schemas. Uses the psql CLI (no npm packages needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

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
  psql('DROP SCHEMA IF EXISTS live, tenant, identity CASCADE');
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
