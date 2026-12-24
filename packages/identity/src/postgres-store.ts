// Real PostgreSQL repositories for identity, hashed sessions, administrator TOTP MFA,
// organisation tenancy + Row-Level Security watch lists, DPDP export/deletion, and append-only audit log.
// Zero runtime npm dependencies: executes parameterised SQL via the psql CLI using -v :'var' safe literal binding.
import { execFileSync } from 'node:child_process';
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { normaliseEmail } from './auth.ts';
import type { Permission, Principal, Role, WatchItem } from './tenancy.ts';
import { ROLES } from './tenancy.ts';
import { decryptSecret, encryptSecret, generateTotpSecret, otpauthUri, verifyTotp } from './totp.ts';

const CODE_TTL_MS = 10 * 60_000;
const SESSION_TTL_MS = 12 * 3_600_000;
const MAX_ATTEMPTS = 5;
const MAX_CODES = 3;
const WINDOW_MS = 15 * 60_000;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const GRANTS: Record<Role, readonly Permission[]> = {
  owner: ['data:read', 'data:write', 'members:manage'],
  admin: ['data:read', 'data:write', 'members:manage'],
  member: ['data:read', 'data:write'],
  viewer: ['data:read'],
};

export interface PostgresRepoOptions {
  databaseUrl: string;
  role?: string; // defaults to 'etn_app' (non-owner role enforcing RLS)
}

export interface PostgresAuthOptions extends PostgresRepoOptions {
  secret: string;
  sendCode: (email: string, code: string) => void;
  now?: () => number;
}

export interface AuditEntry {
  id?: string;
  occurredAt?: string;
  actorUserId?: string | null;
  actorEmail?: string | null;
  orgId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface UserDataExport {
  exportedAt: string;
  user: { id: string; email: string; createdAt: string };
  mfa: { enabled: boolean; verifiedAt: string | null };
  activeSessions: Array<{ createdAt: string; expiresAt: string; mfaVerifiedAt: string | null }>;
  organisations: Array<{ orgId: string; name: string; role: Role }>;
  watchItemsCreated: Array<{ id: string; orgId: string; entityId: string; createdAt: string }>;
  auditEvents: Array<{ occurredAt: string; action: string; targetType: string | null; targetId: string | null }>;
}

const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex');

function assertUuid(value: string, label: string): string {
  if (!UUID_RE.test(value)) throw new Error(`invalid_${label}`);
  return value;
}

function runPsqlJson<T>(databaseUrl: string, sql: string, vars: Record<string, string> = {}): T[] {
  const args = [databaseUrl, '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-At'];
  for (const [k, v] of Object.entries(vars)) {
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(k)) throw new Error('invalid_var_name');
    args.push('-v', `${k}=${v}`);
  }
  const out = execFileSync('psql', args, { input: sql, encoding: 'utf8' }).trim();
  if (!out) return [];
  const lines = out.split('\n').filter((l) => l.startsWith('{') || l.startsWith('['));
  if (lines.length === 0) return [];
  return lines.map((l) => JSON.parse(l) as T);
}

export function createPostgresAuditLog(opts: PostgresRepoOptions) {
  const role = opts.role ?? 'etn_app';
  return {
    append(entry: AuditEntry): void {
      if (!entry.action || entry.action.length > 64) throw new Error('invalid_audit_action');
      const actorId = entry.actorUserId ? assertUuid(entry.actorUserId, 'user_id') : '';
      const orgId = entry.orgId ? assertUuid(entry.orgId, 'org_id') : '';
      const emailHash = entry.actorEmail ? sha256(normaliseEmail(entry.actorEmail)) : '';
      runPsqlJson(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         INSERT INTO audit.event (actor_user_id, actor_email_hash, org_id, action, target_type, target_id, metadata)
         VALUES (
           NULLIF(:'actor_id', '')::uuid,
           NULLIF(:'email_hash', ''),
           NULLIF(:'org_id', '')::uuid,
           :'action',
           NULLIF(:'target_type', ''),
           NULLIF(:'target_id', ''),
           :'metadata'::jsonb
         );
         COMMIT;`,
        {
          actor_id: actorId,
          email_hash: emailHash,
          org_id: orgId,
          action: entry.action,
          target_type: entry.targetType ?? '',
          target_id: entry.targetId ?? '',
          metadata: JSON.stringify(entry.metadata ?? {}),
        },
      );
    },
    listForUser(userId: string, limit = 100): Array<{ occurredAt: string; action: string; targetType: string | null; targetId: string | null }> {
      assertUuid(userId, 'user_id');
      return runPsqlJson(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         SELECT json_build_object(
           'occurredAt', occurred_at,
           'action', action,
           'targetType', target_type,
           'targetId', target_id
         )
         FROM audit.event
         WHERE actor_user_id = :'user_id'::uuid
         ORDER BY id DESC
         LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))};
         COMMIT;`,
        { user_id: userId },
      );
    },
  };
}

export function createPostgresAuth(opts: PostgresAuthOptions) {
  const now = opts.now ?? Date.now;
  const role = opts.role ?? 'etn_app';
  const audit = createPostgresAuditLog({ databaseUrl: opts.databaseUrl, role });
  const mac = (email: string, code: string) => createHmac('sha256', opts.secret).update(`${email}:${code}`).digest('hex');

  const iso = (ms: number) => new Date(ms).toISOString();

  return {
    requestCode(rawEmail: string): void {
      const email = normaliseEmail(rawEmail);
      if (!EMAIL_RE.test(email)) throw new Error('invalid_email');
      const t = now();
      const cutoff = iso(t - WINDOW_MS);
      const rows = runPsqlJson<{ count: number }>(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         SELECT json_build_object('count', COALESCE((
           SELECT count(*) FROM unnest(issued_timestamps) AS ts WHERE ts > :'cutoff'::timestamptz
         ), 0))
         FROM identity.email_codes WHERE email = :'email';
         COMMIT;`,
        { email, cutoff },
      );
      if ((rows[0]?.count ?? 0) >= MAX_CODES) throw new Error('rate_limited');

      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      const codeHash = mac(email, code);
      const nowIso = iso(t);
      const expIso = iso(t + CODE_TTL_MS);

      runPsqlJson(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         INSERT INTO identity.email_codes (email, code_hash, expires_at, attempts, issued_timestamps)
         VALUES (:'email', :'code_hash', :'expires_at'::timestamptz, 0, ARRAY[:'now_ts'::timestamptz])
         ON CONFLICT (email) DO UPDATE SET
           code_hash = EXCLUDED.code_hash,
           expires_at = EXCLUDED.expires_at,
           attempts = 0,
           issued_timestamps = ARRAY(
             SELECT ts FROM unnest(identity.email_codes.issued_timestamps) AS ts WHERE ts > :'cutoff'::timestamptz
           ) || :'now_ts'::timestamptz;
         COMMIT;`,
        { email, code_hash: codeHash, expires_at: expIso, now_ts: nowIso, cutoff },
      );
      audit.append({ actorEmail: email, action: 'auth.code_requested' });
      opts.sendCode(email, code);
    },

    verifyCode(rawEmail: string, code: string): string {
      const email = normaliseEmail(rawEmail);
      const t = now();
      const rows = runPsqlJson<{ code_hash: string | null; expires_ms: number | null; attempts: number }>(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         SELECT json_build_object(
           'code_hash', code_hash,
           'expires_ms', CASE WHEN expires_at IS NULL THEN NULL ELSE floor(extract(epoch from expires_at) * 1000) END,
           'attempts', attempts
         )
         FROM identity.email_codes WHERE email = :'email';
         COMMIT;`,
        { email },
      );
      const rec = rows[0];
      if (!rec || !rec.code_hash || rec.expires_ms === null || t > rec.expires_ms) {
        if (rec) {
          runPsqlJson(
            opts.databaseUrl,
            `BEGIN; SET LOCAL ROLE ${role}; UPDATE identity.email_codes SET code_hash = NULL, expires_at = NULL, attempts = 0 WHERE email = :'email'; COMMIT;`,
            { email },
          );
        }
        throw new Error('invalid_code');
      }
      const nextAttempts = rec.attempts + 1;
      if (nextAttempts > MAX_ATTEMPTS) {
        runPsqlJson(
          opts.databaseUrl,
          `BEGIN; SET LOCAL ROLE ${role}; UPDATE identity.email_codes SET code_hash = NULL, expires_at = NULL, attempts = 0 WHERE email = :'email'; COMMIT;`,
          { email },
        );
        throw new Error('invalid_code');
      }
      const candidate = mac(email, String(code));
      const matched = candidate.length === rec.code_hash.length && timingSafeEqual(Buffer.from(candidate), Buffer.from(rec.code_hash));
      if (!matched) {
        runPsqlJson(
          opts.databaseUrl,
          `BEGIN; SET LOCAL ROLE ${role}; UPDATE identity.email_codes SET attempts = ${nextAttempts} WHERE email = :'email'; COMMIT;`,
          { email },
        );
        throw new Error('invalid_code');
      }

      const token = randomBytes(32).toString('base64url');
      const tokenHash = sha256(token);
      const expIso = iso(t + SESSION_TTL_MS);
      const created = runPsqlJson<{ user_id: string }>(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         UPDATE identity.email_codes SET code_hash = NULL, expires_at = NULL, attempts = 0 WHERE email = :'email';
         INSERT INTO identity.users (email) VALUES (:'email') ON CONFLICT (email) DO NOTHING;
         WITH u AS (SELECT id FROM identity.users WHERE email = :'email')
         INSERT INTO identity.sessions (token_hash, user_id, expires_at)
         SELECT :'token_hash', u.id, :'expires_at'::timestamptz FROM u
         RETURNING json_build_object('user_id', user_id);
         COMMIT;`,
        { email, token_hash: tokenHash, expires_at: expIso },
      );
      audit.append({ actorUserId: created[0]?.user_id ?? null, actorEmail: email, action: 'auth.signed_in' });
      return token;
    },

    authenticate(token: unknown): { userId: string; email: string; mfaVerified: boolean } | null {
      if (typeof token !== 'string' || !token) return null;
      const tokenHash = sha256(token);
      const t = now();
      const rows = runPsqlJson<{ user_id: string; email: string; expires_ms: number; mfa_verified: boolean }>(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         SELECT json_build_object(
           'user_id', s.user_id,
           'email', u.email,
           'expires_ms', floor(extract(epoch from s.expires_at) * 1000),
           'mfa_verified', s.mfa_verified_at IS NOT NULL
         )
         FROM identity.sessions s
         JOIN identity.users u ON u.id = s.user_id
         WHERE s.token_hash = :'token_hash';
         COMMIT;`,
        { token_hash: tokenHash },
      );
      const s = rows[0];
      if (!s) return null;
      if (t > s.expires_ms) {
        runPsqlJson(
          opts.databaseUrl,
          `BEGIN; SET LOCAL ROLE ${role}; DELETE FROM identity.sessions WHERE token_hash = :'token_hash'; COMMIT;`,
          { token_hash: tokenHash },
        );
        return null;
      }
      return { userId: s.user_id, email: s.email, mfaVerified: s.mfa_verified };
    },

    signOut(token: string): void {
      if (!token) return;
      const tokenHash = sha256(token);
      const deleted = runPsqlJson<{ user_id: string }>(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         DELETE FROM identity.sessions WHERE token_hash = :'token_hash'
         RETURNING json_build_object('user_id', user_id);
         COMMIT;`,
        { token_hash: tokenHash },
      );
      if (deleted[0]?.user_id) {
        audit.append({ actorUserId: deleted[0].user_id, action: 'auth.signed_out' });
      }
    },

    enrollMfa(userId: string, email: string): { secret: string; otpauthUri: string } {
      assertUuid(userId, 'user_id');
      const secret = generateTotpSecret();
      const enc = encryptSecret(secret, opts.secret);
      runPsqlJson(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         INSERT INTO identity.admin_mfa (user_id, secret_enc, enabled, last_used_step, verified_at)
         VALUES (:'user_id'::uuid, :'secret_enc', false, NULL, NULL)
         ON CONFLICT (user_id) DO UPDATE SET
           secret_enc = EXCLUDED.secret_enc,
           enabled = false,
           last_used_step = NULL,
           verified_at = NULL;
         COMMIT;`,
        { user_id: userId, secret_enc: enc },
      );
      audit.append({ actorUserId: userId, actorEmail: email, action: 'auth.mfa_enrolled' });
      return { secret, otpauthUri: otpauthUri({ email, secret }) };
    },

    verifyMfa(token: string, code: string): boolean {
      const s = this.authenticate(token);
      if (!s) return false;
      const rows = runPsqlJson<{ secret_enc: string; last_used_step: number | null }>(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         SELECT json_build_object('secret_enc', secret_enc, 'last_used_step', last_used_step)
         FROM identity.admin_mfa WHERE user_id = :'user_id'::uuid;
         COMMIT;`,
        { user_id: s.userId },
      );
      const rec = rows[0];
      if (!rec) return false;
      const secret = decryptSecret(rec.secret_enc, opts.secret);
      const check = verifyTotp(secret, code, { nowMs: now(), lastUsedStep: rec.last_used_step });
      if (!check.ok) {
        audit.append({ actorUserId: s.userId, actorEmail: s.email, action: 'auth.mfa_failed' });
        return false;
      }
      const nowIso = iso(now());
      const tokenHash = sha256(token);
      runPsqlJson(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         UPDATE identity.admin_mfa
         SET enabled = true, last_used_step = ${check.step}, verified_at = COALESCE(verified_at, :'now_ts'::timestamptz)
         WHERE user_id = :'user_id'::uuid;
         UPDATE identity.sessions SET mfa_verified_at = :'now_ts'::timestamptz WHERE token_hash = :'token_hash';
         COMMIT;`,
        { user_id: s.userId, token_hash: tokenHash, now_ts: nowIso },
      );
      audit.append({ actorUserId: s.userId, actorEmail: s.email, action: 'auth.mfa_verified' });
      return true;
    },

    /** DPDP right to access: exports all personal data held for this user (no secrets or raw tokens). */
    exportUserData(userId: string): UserDataExport {
      assertUuid(userId, 'user_id');
      const users = runPsqlJson<{ id: string; email: string; createdAt: string }>(
        opts.databaseUrl,
        `BEGIN; SET LOCAL ROLE ${role};
         SELECT json_build_object('id', id, 'email', email, 'createdAt', created_at)
         FROM identity.users WHERE id = :'user_id'::uuid;
         COMMIT;`,
        { user_id: userId },
      );
      const user = users[0];
      if (!user) throw new Error('not_found');

      const mfaRows = runPsqlJson<{ enabled: boolean; verifiedAt: string | null }>(
        opts.databaseUrl,
        `BEGIN; SET LOCAL ROLE ${role};
         SELECT json_build_object('enabled', enabled, 'verifiedAt', verified_at)
         FROM identity.admin_mfa WHERE user_id = :'user_id'::uuid;
         COMMIT;`,
        { user_id: userId },
      );
      const sessions = runPsqlJson<{ createdAt: string; expiresAt: string; mfaVerifiedAt: string | null }>(
        opts.databaseUrl,
        `BEGIN; SET LOCAL ROLE ${role};
         SELECT json_build_object('createdAt', created_at, 'expiresAt', expires_at, 'mfaVerifiedAt', mfa_verified_at)
         FROM identity.sessions WHERE user_id = :'user_id'::uuid ORDER BY created_at DESC;
         COMMIT;`,
        { user_id: userId },
      );
      const organisations = runPsqlJson<{ orgId: string; name: string; role: Role }>(
        opts.databaseUrl,
        `BEGIN; SET LOCAL ROLE ${role};
         SELECT json_build_object('orgId', o.id, 'name', o.name, 'role', m.role)
         FROM identity.memberships m
         JOIN identity.organisations o ON o.id = m.org_id
         WHERE m.user_id = :'user_id'::uuid ORDER BY o.created_at ASC;
         COMMIT;`,
        { user_id: userId },
      );

      // Watch items must be queried per organisation so RLS stays strictly enforced.
      const watchItemsCreated: UserDataExport['watchItemsCreated'] = [];
      for (const org of organisations) {
        const items = runPsqlJson<{ id: string; orgId: string; entityId: string; createdAt: string }>(
          opts.databaseUrl,
          `BEGIN;
           SET LOCAL ROLE ${role};
           SELECT set_config('app.org_id', :'org_id', true);
           SELECT json_build_object('id', id, 'orgId', org_id, 'entityId', entity_id, 'createdAt', created_at)
           FROM tenant.watch_item
           WHERE created_by = :'user_id'::uuid;
           COMMIT;`,
          { org_id: org.orgId, user_id: userId },
        );
        watchItemsCreated.push(...items);
      }

      audit.append({ actorUserId: userId, actorEmail: user.email, action: 'account.exported' });
      const auditEvents = audit.listForUser(userId, 200);
      return {
        exportedAt: iso(now()),
        user,
        mfa: mfaRows[0] ?? { enabled: false, verifiedAt: null },
        activeSessions: sessions,
        organisations,
        watchItemsCreated,
        auditEvents,
      };
    },

    /** DPDP right to erasure: deletes user, sessions, codes, MFA, memberships, and records an anonymised audit event. */
    deleteAccount(userId: string): void {
      assertUuid(userId, 'user_id');
      const users = runPsqlJson<{ email: string }>(
        opts.databaseUrl,
        `BEGIN; SET LOCAL ROLE ${role};
         SELECT json_build_object('email', email) FROM identity.users WHERE id = :'user_id'::uuid;
         COMMIT;`,
        { user_id: userId },
      );
      const email = users[0]?.email;
      if (!email) throw new Error('not_found');

      runPsqlJson(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         DELETE FROM identity.email_codes WHERE email = :'email';
         DELETE FROM identity.users WHERE id = :'user_id'::uuid;
         COMMIT;`,
        { email, user_id: userId },
      );
      audit.append({ actorUserId: userId, actorEmail: email, action: 'account.deleted' });
    },
  };
}

export function createPostgresTenancy(opts: PostgresRepoOptions) {
  const role = opts.role ?? 'etn_app';
  const audit = createPostgresAuditLog({ databaseUrl: opts.databaseUrl, role });

  const roleOf = (p: Principal): Role => {
    assertUuid(p.userId, 'user_id');
    assertUuid(p.orgId, 'org_id');
    const rows = runPsqlJson<{ role: Role }>(
      opts.databaseUrl,
      `BEGIN; SET LOCAL ROLE ${role};
       SELECT json_build_object('role', role) FROM identity.memberships
       WHERE org_id = :'org_id'::uuid AND user_id = :'user_id'::uuid;
       COMMIT;`,
      { org_id: p.orgId, user_id: p.userId },
    );
    const r = rows[0]?.role;
    if (!r) throw new Error('forbidden');
    return r;
  };

  const need = (p: Principal, perm: Permission): Role => {
    const r = roleOf(p);
    if (!GRANTS[r].includes(perm)) throw new Error('forbidden');
    return r;
  };

  const ownerCount = (orgId: string): number => {
    const rows = runPsqlJson<{ count: number }>(
      opts.databaseUrl,
      `BEGIN; SET LOCAL ROLE ${role};
       SELECT json_build_object('count', count(*)) FROM identity.memberships
       WHERE org_id = :'org_id'::uuid AND role = 'owner';
       COMMIT;`,
      { org_id: orgId },
    );
    return rows[0]?.count ?? 0;
  };

  const currentRoleOf = (orgId: string, userId: string): Role | null => {
    const rows = runPsqlJson<{ role: Role }>(
      opts.databaseUrl,
      `BEGIN; SET LOCAL ROLE ${role};
       SELECT json_build_object('role', role) FROM identity.memberships
       WHERE org_id = :'org_id'::uuid AND user_id = :'user_id'::uuid;
       COMMIT;`,
      { org_id: orgId, user_id: userId },
    );
    return rows[0]?.role ?? null;
  };

  return {
    createOrg(userId: string, name = 'Organisation'): Principal {
      assertUuid(userId, 'user_id');
      const rows = runPsqlJson<{ org_id: string }>(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         WITH o AS (INSERT INTO identity.organisations (name) VALUES (:'name') RETURNING id)
         INSERT INTO identity.memberships (org_id, user_id, role)
         SELECT o.id, :'user_id'::uuid, 'owner' FROM o
         RETURNING json_build_object('org_id', org_id);
         COMMIT;`,
        { name: String(name).slice(0, 120) || 'Organisation', user_id: userId },
      );
      const orgId = rows[0]!.org_id;
      audit.append({ actorUserId: userId, orgId, action: 'org.created', targetType: 'organisation', targetId: orgId });
      return { userId, orgId };
    },

    principalFor(userId: string, orgId: string): Principal {
      roleOf({ userId, orgId });
      return { userId, orgId };
    },

    setRole(actor: Principal, userId: string, targetRole: Role): void {
      const actorRole = need(actor, 'members:manage');
      assertUuid(userId, 'user_id');
      if (!ROLES.includes(targetRole)) throw new Error('invalid_role');
      const existing = currentRoleOf(actor.orgId, userId);
      if ((targetRole === 'owner' || existing === 'owner') && actorRole !== 'owner') throw new Error('forbidden');
      if (existing === 'owner' && targetRole !== 'owner' && ownerCount(actor.orgId) === 1) throw new Error('last_owner');
      runPsqlJson(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         INSERT INTO identity.memberships (org_id, user_id, role)
         VALUES (:'org_id'::uuid, :'user_id'::uuid, :'role')
         ON CONFLICT (org_id, user_id) DO UPDATE SET role = EXCLUDED.role;
         COMMIT;`,
        { org_id: actor.orgId, user_id: userId, role: targetRole },
      );
      audit.append({
        actorUserId: actor.userId,
        orgId: actor.orgId,
        action: 'member.role_changed',
        targetType: 'user',
        targetId: userId,
        metadata: { role: targetRole },
      });
    },

    removeMember(actor: Principal, userId: string): void {
      const actorRole = need(actor, 'members:manage');
      assertUuid(userId, 'user_id');
      const existing = currentRoleOf(actor.orgId, userId);
      if (existing === 'owner' && actorRole !== 'owner') throw new Error('forbidden');
      if (existing === 'owner' && ownerCount(actor.orgId) === 1) throw new Error('last_owner');
      runPsqlJson(
        opts.databaseUrl,
        `BEGIN;
         SET LOCAL ROLE ${role};
         DELETE FROM identity.memberships WHERE org_id = :'org_id'::uuid AND user_id = :'user_id'::uuid;
         COMMIT;`,
        { org_id: actor.orgId, user_id: userId },
      );
      audit.append({ actorUserId: actor.userId, orgId: actor.orgId, action: 'member.removed', targetType: 'user', targetId: userId });
    },

    watchlist(p: Principal) {
      return {
        list(): WatchItem[] {
          need(p, 'data:read');
          return runPsqlJson<WatchItem>(
            opts.databaseUrl,
            `BEGIN;
             SET LOCAL ROLE ${role};
             SELECT set_config('app.org_id', :'org_id', true);
             SELECT json_build_object('id', id, 'orgId', org_id, 'entityId', entity_id, 'createdBy', created_by)
             FROM tenant.watch_item
             ORDER BY created_at ASC;
             COMMIT;`,
            { org_id: p.orgId },
          );
        },
        get(id: string): WatchItem {
          need(p, 'data:read');
          if (!UUID_RE.test(id)) throw new Error('not_found');
          const rows = runPsqlJson<WatchItem>(
            opts.databaseUrl,
            `BEGIN;
             SET LOCAL ROLE ${role};
             SELECT set_config('app.org_id', :'org_id', true);
             SELECT json_build_object('id', id, 'orgId', org_id, 'entityId', entity_id, 'createdBy', created_by)
             FROM tenant.watch_item
             WHERE id = :'id'::uuid;
             COMMIT;`,
            { org_id: p.orgId, id },
          );
          if (!rows[0]) throw new Error('not_found');
          return rows[0];
        },
        add(entityId: string): WatchItem {
          need(p, 'data:write');
          if (typeof entityId !== 'string' || entityId.length < 1 || entityId.length > 128) throw new Error('invalid_entity');
          const rows = runPsqlJson<WatchItem>(
            opts.databaseUrl,
            `BEGIN;
             SET LOCAL ROLE ${role};
             SELECT set_config('app.org_id', :'org_id', true);
             INSERT INTO tenant.watch_item (org_id, entity_id, created_by)
             VALUES (:'org_id'::uuid, :'entity_id', :'user_id'::uuid)
             RETURNING json_build_object('id', id, 'orgId', org_id, 'entityId', entity_id, 'createdBy', created_by);
             COMMIT;`,
            { org_id: p.orgId, entity_id: entityId, user_id: p.userId },
          );
          const item = rows[0]!;
          audit.append({ actorUserId: p.userId, orgId: p.orgId, action: 'watch_item.added', targetType: 'watch_item', targetId: item.id });
          return item;
        },
        remove(id: string): void {
          need(p, 'data:write');
          if (!UUID_RE.test(id)) throw new Error('not_found');
          const rows = runPsqlJson<{ id: string }>(
            opts.databaseUrl,
            `BEGIN;
             SET LOCAL ROLE ${role};
             SELECT set_config('app.org_id', :'org_id', true);
             DELETE FROM tenant.watch_item WHERE id = :'id'::uuid
             RETURNING json_build_object('id', id);
             COMMIT;`,
            { org_id: p.orgId, id },
          );
          if (!rows[0]) throw new Error('not_found');
          audit.append({ actorUserId: p.userId, orgId: p.orgId, action: 'watch_item.removed', targetType: 'watch_item', targetId: id });
        },
      };
    },
  };
}
