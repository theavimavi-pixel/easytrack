import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAuth } from '../src/auth.ts';
import { createTenancy } from '../src/tenancy.ts';

let t = 1_800_000_000_000;
const inbox: Record<string, string> = {};
const mkAuth = () => createAuth({ now: () => t, secret: 'test-secret', sendCode: (e, c) => { inbox[e] = c; } });
const other = (c: string) => (c === '000000' ? '000001' : '000000');

test('sign-in: right code gives a session, sign-out revokes it, codes are single-use', () => {
  const a = mkAuth();
  a.requestCode('  Asha@Example.com ');
  const code = inbox['asha@example.com'];
  const token = a.verifyCode('asha@example.com', code);
  assert.ok(a.authenticate(token));
  assert.throws(() => a.verifyCode('asha@example.com', code), /invalid_code/);
  a.signOut(token);
  assert.equal(a.authenticate(token), null);
  assert.equal(a.authenticate({ not: 'a string' }), null);
});

test('same email always maps to the same user id', () => {
  const a = mkAuth();
  a.requestCode('b@example.com');
  const u1 = a.authenticate(a.verifyCode('b@example.com', inbox['b@example.com']))!.userId;
  a.requestCode('b@example.com');
  const u2 = a.authenticate(a.verifyCode('b@example.com', inbox['b@example.com']))!.userId;
  assert.equal(u1, u2);
});

test('5 wrong attempts burn the code: even the right code fails afterwards', () => {
  const a = mkAuth();
  a.requestCode('c@example.com');
  const code = inbox['c@example.com'];
  for (let i = 0; i < 5; i++) assert.throws(() => a.verifyCode('c@example.com', other(code)), /invalid_code/);
  assert.throws(() => a.verifyCode('c@example.com', code), /invalid_code/);
});

test('codes expire after 10 minutes and sessions after 12 hours', () => {
  const a = mkAuth();
  a.requestCode('d@example.com');
  t += 11 * 60_000;
  assert.throws(() => a.verifyCode('d@example.com', inbox['d@example.com']), /invalid_code/);
  a.requestCode('d@example.com');
  const token = a.verifyCode('d@example.com', inbox['d@example.com']);
  t += 13 * 3_600_000;
  assert.equal(a.authenticate(token), null);
});

test('rate limit: the 4th code request within 15 minutes is refused; bad emails are refused', () => {
  const a = mkAuth();
  for (let i = 0; i < 3; i++) a.requestCode('e@example.com');
  assert.throws(() => a.requestCode('e@example.com'), /rate_limited/);
  assert.throws(() => a.requestCode('not-an-email'), /invalid_email/);
});

test('roles: viewer is read-only, member cannot manage people, admin cannot touch owners, last owner is protected', () => {
  const ten = createTenancy();
  const owner = ten.createOrg('owner1');
  ten.setRole(owner, 'admin1', 'admin');
  ten.setRole(owner, 'member1', 'member');
  ten.setRole(owner, 'viewer1', 'viewer');
  const admin = ten.principalFor('admin1', owner.orgId);
  const item = ten.watchlist(owner).add('TRAIN-1');
  assert.throws(() => ten.watchlist(ten.principalFor('viewer1', owner.orgId)).add('X'), /forbidden/);
  assert.equal(ten.watchlist(ten.principalFor('viewer1', owner.orgId)).get(item.id).entityId, 'TRAIN-1');
  assert.throws(() => ten.setRole(ten.principalFor('member1', owner.orgId), 'viewer1', 'admin'), /forbidden/);
  assert.throws(() => ten.setRole(admin, 'admin1', 'owner'), /forbidden/);
  assert.throws(() => ten.setRole(admin, 'owner1', 'viewer'), /forbidden/);
  assert.throws(() => ten.removeMember(admin, 'owner1'), /forbidden/);
  assert.throws(() => ten.removeMember(owner, 'owner1'), /last_owner/);
  assert.throws(() => ten.setRole(owner, 'owner1', 'admin'), /last_owner/);
});

test('cross-tenant isolation: no read, write, delete or guess across organisations', () => {
  const ten = createTenancy();
  const alice = ten.createOrg('alice'); // org 1
  const bob = ten.createOrg('bob'); // org 2
  const secret = ten.watchlist(bob).add('BOB-ONLY');
  ten.watchlist(alice).add('ALICE-ONLY');
  assert.deepEqual(ten.watchlist(alice).list().map((i) => i.entityId), ['ALICE-ONLY']);
  assert.throws(() => ten.watchlist(alice).get(secret.id), /not_found/); // IDOR attempt by id
  assert.throws(() => ten.watchlist(alice).remove(secret.id), /not_found/);
  assert.equal(ten.watchlist(bob).list().length, 1); // still there
  assert.throws(() => ten.principalFor('alice', bob.orgId), /forbidden/); // cannot switch into another org
  assert.throws(() => ten.watchlist({ userId: 'alice', orgId: bob.orgId }).list(), /forbidden/); // forged principal
  assert.throws(() => ten.watchlist({ userId: 'alice', orgId: bob.orgId, role: 'owner' } as never).add('X'), /forbidden/); // forged role
});

test('a user in two orgs only sees the org they are acting in; removal revokes access immediately', () => {
  const ten = createTenancy();
  const org1 = ten.createOrg('owner1');
  const org2 = ten.createOrg('owner2');
  ten.setRole(org1, 'both', 'member');
  ten.setRole(org2, 'both', 'viewer');
  ten.watchlist(org1).add('ONE');
  ten.watchlist(org2).add('TWO');
  const inOne = ten.principalFor('both', org1.orgId);
  const inTwo = ten.principalFor('both', org2.orgId);
  assert.deepEqual(ten.watchlist(inOne).list().map((i) => i.entityId), ['ONE']);
  assert.deepEqual(ten.watchlist(inTwo).list().map((i) => i.entityId), ['TWO']);
  assert.throws(() => ten.watchlist(inTwo).add('X'), /forbidden/); // viewer in org 2
  ten.removeMember(org1, 'both');
  assert.throws(() => ten.watchlist(inOne).list(), /forbidden/); // old principal object is now useless
});
