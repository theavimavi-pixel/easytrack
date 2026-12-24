// EasyTrackNow Enterprise Usage Metering & Billing (Step 10).
// Enforces monthly tenant quotas fail-closed and produces idempotent, frozen
// INR paise billing snapshots (integer arithmetic only).

import type { Tenant } from './tenants.ts';

export interface UsageSummary {
  readonly tenantId: string;
  readonly periodYYYYMM: string;
  readonly unitsUsed: number;
  readonly monthlyQuota: number;
  readonly remainingQuota: number;
  readonly ratePerCallPaise: number;
  readonly totalPaise: number;
}

export interface InvoiceSnapshot {
  readonly invoiceId: string;
  readonly idempotencyKey: string;
  readonly tenantId: string;
  readonly periodYYYYMM: string;
  readonly unitsBilled: number;
  readonly ratePerCallPaise: number;
  readonly totalPaise: number;
  readonly currency: 'INR';
  readonly createdAtMs: number;
}

const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function createUsageBillingService(
  getTenant: (tenantId: string) => Tenant | null,
  now: () => number = Date.now,
) {
  const usageByTenantPeriod = new Map<string, number>();
  const invoicesByIdempotency = new Map<string, InvoiceSnapshot>();
  let invoiceSeq = 1;

  function periodKey(tenantId: string, periodYYYYMM: string): string {
    if (!PERIOD_RE.test(periodYYYYMM)) {
      throw new Error(`invalid billing period (expected YYYY-MM): ${periodYYYYMM}`);
    }
    return `${tenantId}:${periodYYYYMM}`;
  }

  return {
    recordUsage(input: {
      tenantId: string;
      periodYYYYMM: string;
      units?: number;
    }): { allowed: true; unitsUsed: number; remainingQuota: number } | { allowed: false; reason: string } {
      const tenant = getTenant(input.tenantId);
      if (!tenant || !tenant.active) {
        return { allowed: false, reason: 'tenant_inactive' };
      }
      const units = input.units ?? 1;
      if (!Number.isInteger(units) || units <= 0) {
        return { allowed: false, reason: 'invalid_units' };
      }
      const key = periodKey(tenant.id, input.periodYYYYMM);
      const current = usageByTenantPeriod.get(key) ?? 0;
      if (current + units > tenant.monthlyQuota) {
        return { allowed: false, reason: 'monthly_quota_exceeded' };
      }
      const next = current + units;
      usageByTenantPeriod.set(key, next);
      return {
        allowed: true,
        unitsUsed: next,
        remainingQuota: tenant.monthlyQuota - next,
      };
    },

    getUsageSummary(input: { tenantId: string; periodYYYYMM: string }): UsageSummary {
      const tenant = getTenant(input.tenantId);
      if (!tenant) throw new Error(`unknown tenant: ${input.tenantId}`);
      const key = periodKey(tenant.id, input.periodYYYYMM);
      const unitsUsed = usageByTenantPeriod.get(key) ?? 0;
      return Object.freeze({
        tenantId: tenant.id,
        periodYYYYMM: input.periodYYYYMM,
        unitsUsed,
        monthlyQuota: tenant.monthlyQuota,
        remainingQuota: Math.max(0, tenant.monthlyQuota - unitsUsed),
        ratePerCallPaise: tenant.ratePerCallPaise,
        totalPaise: unitsUsed * tenant.ratePerCallPaise,
      });
    },

    generateInvoiceSnapshot(input: {
      tenantId: string;
      periodYYYYMM: string;
      idempotencyKey: string;
    }): InvoiceSnapshot {
      if (!input.idempotencyKey.trim()) {
        throw new Error('idempotencyKey required');
      }
      const existing = invoicesByIdempotency.get(input.idempotencyKey);
      if (existing) {
        if (existing.tenantId !== input.tenantId || existing.periodYYYYMM !== input.periodYYYYMM) {
          throw new Error('idempotencyKey conflict: payload mismatch');
        }
        return existing;
      }
      const summary = this.getUsageSummary({
        tenantId: input.tenantId,
        periodYYYYMM: input.periodYYYYMM,
      });
      const snapshot: InvoiceSnapshot = Object.freeze({
        invoiceId: `inv_${String(invoiceSeq++).padStart(6, '0')}`,
        idempotencyKey: input.idempotencyKey,
        tenantId: summary.tenantId,
        periodYYYYMM: summary.periodYYYYMM,
        unitsBilled: summary.unitsUsed,
        ratePerCallPaise: summary.ratePerCallPaise,
        totalPaise: summary.totalPaise,
        currency: 'INR',
        createdAtMs: now(),
      });
      invoicesByIdempotency.set(input.idempotencyKey, snapshot);
      return snapshot;
    },
  };
}
