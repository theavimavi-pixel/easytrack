// EasyTrackNow Enterprise Tenants & API Keys (Step 10).
// Pure TypeScript + Node crypto. Keys are stored ONLY as SHA-256 hashes and verified
// with timingSafeEqual. Strict tenant isolation is enforced on every key operation.

import crypto from 'node:crypto';

export interface Tenant {
  readonly id: string;
  readonly name: string;
  readonly monthlyQuota: number;
  readonly ratePerCallPaise: number;
  readonly active: boolean;
}

export interface ApiKeyRecord {
  readonly keyId: string;
  readonly tenantId: string;
  readonly label: string;
  readonly prefix: string;
  readonly keyHashHex: string;
  readonly createdAtMs: number;
  revokedAtMs: number | null;
}

export interface PublicApiKeyView {
  readonly keyId: string;
  readonly tenantId: string;
  readonly label: string;
  readonly prefix: string;
  readonly createdAtMs: number;
  readonly revokedAtMs: number | null;
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey, 'utf8').digest('hex');
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  const a = Buffer.from(aHex, 'hex');
  const b = Buffer.from(bHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createTenantService(now: () => number = Date.now) {
  const tenants = new Map<string, Tenant>();
  const keys = new Map<string, ApiKeyRecord>();

  return {
    createTenant(input: Tenant): Tenant {
      if (!input.id.trim()) throw new Error('tenant id required');
      if (!input.name.trim()) throw new Error('tenant name required');
      if (!Number.isInteger(input.monthlyQuota) || input.monthlyQuota < 0) {
        throw new Error('monthlyQuota must be a non-negative integer');
      }
      if (!Number.isInteger(input.ratePerCallPaise) || input.ratePerCallPaise < 0) {
        throw new Error('ratePerCallPaise must be a non-negative integer');
      }
      if (tenants.has(input.id)) throw new Error(`duplicate tenant id: ${input.id}`);
      const frozen = Object.freeze({ ...input });
      tenants.set(frozen.id, frozen);
      return frozen;
    },

    getTenant(tenantId: string): Tenant | null {
      return tenants.get(tenantId) ?? null;
    },

    issueApiKey(input: { tenantId: string; label: string }): { rawKey: string; meta: PublicApiKeyView } {
      const tenant = tenants.get(input.tenantId);
      if (!tenant || !tenant.active) {
        throw new Error(`inactive or unknown tenant: ${input.tenantId}`);
      }
      const keyId = `key_${crypto.randomBytes(8).toString('hex')}`;
      const secret = crypto.randomBytes(24).toString('hex');
      const rawKey = `etn_b2b_${secret}`;
      const prefix = rawKey.slice(0, 14);
      const record: ApiKeyRecord = {
        keyId,
        tenantId: tenant.id,
        label: input.label.trim() || 'default',
        prefix,
        keyHashHex: hashApiKey(rawKey),
        createdAtMs: now(),
        revokedAtMs: null,
      };
      keys.set(keyId, record);
      return {
        rawKey,
        meta: Object.freeze({
          keyId: record.keyId,
          tenantId: record.tenantId,
          label: record.label,
          prefix: record.prefix,
          createdAtMs: record.createdAtMs,
          revokedAtMs: record.revokedAtMs,
        }),
      };
    },

    authenticateApiKey(rawKey: string): { ok: true; tenant: Tenant; keyId: string } | { ok: false; reason: string } {
      if (!rawKey || !rawKey.startsWith('etn_b2b_')) {
        return { ok: false, reason: 'invalid_key_format' };
      }
      const candidateHash = hashApiKey(rawKey);
      let matched: ApiKeyRecord | null = null;
      for (const rec of keys.values()) {
        if (timingSafeHexEqual(rec.keyHashHex, candidateHash)) {
          matched = rec;
        }
      }
      if (!matched) return { ok: false, reason: 'invalid_api_key' };
      if (matched.revokedAtMs !== null) return { ok: false, reason: 'api_key_revoked' };
      const tenant = tenants.get(matched.tenantId);
      if (!tenant || !tenant.active) return { ok: false, reason: 'tenant_inactive' };
      return { ok: true, tenant, keyId: matched.keyId };
    },

    revokeApiKey(input: { tenantId: string; keyId: string }): { ok: true } | { ok: false; reason: string } {
      const rec = keys.get(input.keyId);
      if (!rec) return { ok: false, reason: 'key_not_found' };
      if (rec.tenantId !== input.tenantId) {
        return { ok: false, reason: 'cross_tenant_access_denied' };
      }
      rec.revokedAtMs = now();
      return { ok: true };
    },

    listKeysForTenant(tenantId: string): readonly PublicApiKeyView[] {
      const out: PublicApiKeyView[] = [];
      for (const rec of keys.values()) {
        if (rec.tenantId === tenantId) {
          out.push(
            Object.freeze({
              keyId: rec.keyId,
              tenantId: rec.tenantId,
              label: rec.label,
              prefix: rec.prefix,
              createdAtMs: rec.createdAtMs,
              revokedAtMs: rec.revokedAtMs,
            }),
          );
        }
      }
      return out;
    },
  };
}
