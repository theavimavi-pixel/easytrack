import { PRODUCTION_SLO_TARGETS } from '../../../../packages/observability/src/telemetry.ts';

const PROVIDERS = [
  {
    name: 'Kochi Metro GTFS (Static)',
    mode: 'Metro',
    trust: 'SCHEDULED',
    trustCls: 'etn-trust-badge--scheduled',
    licence: 'Demo Dataset (Awaiting Official Operator Verification)',
    quota: 'Local static file · 0 external calls',
    allowed: 'display_own_app',
    state: 'Active Demo',
    stateCls: 'etn-pill--live',
  },
  {
    name: 'RailRadar Developer API',
    mode: 'Railways',
    trust: 'THIRD_PARTY_CROWDSOURCED',
    trustCls: 'etn-trust-badge--crowd',
    licence: 'Display-Only (No PNR, Seat, Fare, or B2B)',
    quota: '30,000 req/month shared cache cap',
    allowed: 'display_own_app only',
    state: 'Key Not Set',
    stateCls: 'etn-pill--gated',
  },
  {
    name: 'FlightAware AeroAPI Standard',
    mode: 'Flights',
    trust: 'OFFICIAL_API',
    trustCls: 'etn-trust-badge--official',
    licence: 'Commercial Display-Only',
    quota: '1,000 req/month hard cap',
    allowed: 'display_own_app only',
    state: 'Licence-Gated',
    stateCls: 'etn-pill--gated',
  },
  {
    name: 'OpenSky Network',
    mode: 'Flights',
    trust: 'DATA_UNAVAILABLE',
    trustCls: 'etn-trust-badge--unavailable',
    licence: 'Non-Commercial Only (Permanently Blocked)',
    quota: '0 req/month (hard-blocked)',
    allowed: 'None',
    state: 'Blocked',
    stateCls: 'etn-pill--blocked',
  },
  {
    name: 'Delhi OTD GTFS-Realtime',
    mode: 'Buses',
    trust: 'OPERATOR_REPORTED',
    trustCls: 'etn-trust-badge--operator',
    licence: 'Open Transit Data Terms (Display-Only)',
    quota: 'Polled within rate budget',
    allowed: 'display_own_app only',
    state: 'Licence-Gated',
    stateCls: 'etn-pill--gated',
  },
  {
    name: 'AIS-140 Fleet Telemetry',
    mode: 'Logistics',
    trust: 'VERIFIED_LIVE_GPS',
    trustCls: 'etn-trust-badge--gps',
    licence: 'Requires Explicit Unrevoked Owner Consent (DPDP)',
    quota: 'Per-tenant B2B quota enforced',
    allowed: 'display_own_app, b2b_api (consented)',
    state: 'Consent-Gated',
    stateCls: 'etn-pill--gated',
  },
] as const;

export default function StatusPage() {
  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--status">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">SYSTEM HEALTH &amp; GOVERNANCE</span>
          <span className="etn-trust-badge etn-trust-badge--official">PUBLIC /V1/HEALTH</span>
        </div>
        <h1>Provider Health, Quotas &amp; SLOs</h1>
        <p className="etn-mode-banner-sub">
          Public health is served at <code>/v1/health</code> (aggregate status and degraded provider
          count only). Detailed per-provider diagnostics at <code>/v1/health/providers</code> require
          an allow-listed admin session with TOTP MFA verified.
        </p>
      </section>

      <section className="etn-section">
        <h2 className="etn-section-title">Production SLO Targets</h2>
        <p className="etn-section-sub">
          Defined in <code>packages/observability/src/telemetry.ts</code> and enforced across cloud
          deployments.
        </p>
        <div className="etn-slo-grid">
          <div className="etn-slo-card">
            <span className="etn-slo-label">API Availability</span>
            <span className="etn-slo-val">&ge; {PRODUCTION_SLO_TARGETS.availabilityPct}%</span>
            <span className="etn-slo-note">Monthly uptime target</span>
          </div>
          <div className="etn-slo-card">
            <span className="etn-slo-label">API Latency (p95)</span>
            <span className="etn-slo-val">&le; {PRODUCTION_SLO_TARGETS.apiP95Ms} ms</span>
            <span className="etn-slo-note">95th percentile response time</span>
          </div>
          <div className="etn-slo-card">
            <span className="etn-slo-label">Error Rate (5xx)</span>
            <span className="etn-slo-val">&lt; {PRODUCTION_SLO_TARGETS.errorRatePctMax}%</span>
            <span className="etn-slo-note">Server error ceiling</span>
          </div>
        </div>
      </section>

      <section className="etn-section">
        <h2 className="etn-section-title">Provider Licence &amp; Quota Matrix</h2>
        <p className="etn-section-sub">
          Every upstream request declares its exact <code>use</code>. Unconfirmed licences fail
          closed and never call upstream APIs.
        </p>
        <div className="etn-table-wrap">
          <table className="etn-status-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Mode</th>
                <th>Trust Label</th>
                <th>Quota / Cap</th>
                <th>Allowed Use</th>
                <th>Gate Status</th>
              </tr>
            </thead>
            <tbody>
              {PROVIDERS.map((p) => (
                <tr key={p.name}>
                  <td>
                    <strong>{p.name}</strong>
                    <div className="etn-table-sub">{p.licence}</div>
                  </td>
                  <td>{p.mode}</td>
                  <td>
                    <span className={`etn-trust-badge ${p.trustCls}`}>{p.trust}</span>
                  </td>
                  <td>{p.quota}</td>
                  <td>
                    <code>{p.allowed}</code>
                  </td>
                  <td>
                    <span className={`etn-pill ${p.stateCls}`}>{p.state}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="etn-honest-callout">
        <strong>Deployment Honesty:</strong> Live cloud hosting on AWS Mumbai (<code>ap-south-1</code>)
        behind Cloudflare is defined in <code>infra/terraform/</code> but has not yet been deployed.
      </div>
    </div>
  );
}
