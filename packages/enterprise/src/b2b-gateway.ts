// EasyTrackNow B2B API Gateway (Step 10).
// Every B2B request authenticates a tenant API key, enforces monthly quota fail-closed,
// and ALWAYS calls the provider hub with use: 'b2b_api' so display-only or unconfirmed
// sources (RailRadar, FlightAware Standard, Delhi OTD, OpenSky) are never called.

import type { Mode } from '../../contracts/src/trust.ts';
import type { QueryResult } from '../../providers/src/hub.ts';
import type { createTenantService } from './tenants.ts';
import type { createUsageBillingService } from './billing.ts';

export interface B2bHubPort {
  query(q: { entityId: string; mode: Mode; use: 'b2b_api' }): Promise<QueryResult>;
}

export type B2bQueryResponse =
  | {
      ok: true;
      tenantId: string;
      remainingQuota: number;
      result: QueryResult;
    }
  | {
      ok: false;
      status: 401 | 403 | 429;
      reason: string;
    };

export function createB2bGateway(deps: {
  tenants: ReturnType<typeof createTenantService>;
  billing: ReturnType<typeof createUsageBillingService>;
  hub: B2bHubPort;
  currentPeriodYYYYMM: () => string;
}) {
  return {
    async queryEntity(input: {
      apiKey: string;
      entityId: string;
      mode: Mode;
    }): Promise<B2bQueryResponse> {
      const auth = deps.tenants.authenticateApiKey(input.apiKey);
      if (!auth.ok) {
        return { ok: false, status: 401, reason: auth.reason };
      }

      const period = deps.currentPeriodYYYYMM();
      const usage = deps.billing.recordUsage({
        tenantId: auth.tenant.id,
        periodYYYYMM: period,
        units: 1,
      });
      if (!usage.allowed) {
        return {
          ok: false,
          status: usage.reason === 'monthly_quota_exceeded' ? 429 : 403,
          reason: usage.reason,
        };
      }

      // Hard-coded 'b2b_api' use: callers can never downgrade this to 'display_own_app'.
      const result = await deps.hub.query({
        entityId: input.entityId,
        mode: input.mode,
        use: 'b2b_api',
      });

      return {
        ok: true,
        tenantId: auth.tenant.id,
        remainingQuota: usage.remainingQuota,
        result,
      };
    },
  };
}
