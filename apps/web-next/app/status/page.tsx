import Link from 'next/link';
import { PRODUCTION_SLO_TARGETS } from '../../../../packages/observability/src/telemetry.ts';

const PROVIDERS = [
  {
    name: 'AirLabs v9 Aviation API',
    mode: 'Flights',
    trust: 'OFFICIAL_API',
    trustCls: 'etn-trust-badge--official',
    licence: 'Live ADS-B Sky Radar, Schedules, Delays & Airport Boards (Display-Only)',
    quota: 'Server-proxied via Cloudflare Worker with response caching',
    allowed: 'display_own_app',
    state: 'Active Live',
    stateCls: 'etn-pill--live',
  },
  {
    name: 'Travelpayouts v3 Fare Cache',
    mode: 'Flights',
    trust: 'OPERATOR_REPORTED',
    trustCls: 'etn-trust-badge--operator',
    licence: 'Indicative INR Fares & Affiliate Partner Redirects (₹0 Extra Markup)',
    quota: 'Cached server-side per route',
    allowed: 'affiliate_discovery',
    state: 'Active Live',
    stateCls: 'etn-pill--live',
  },
  {
    name: 'RailRadar Developer API',
    mode: 'Railways',
    trust: 'THIRD_PARTY_CROWDSOURCED',
    trustCls: 'etn-trust-badge--crowd',
    licence: 'Display-Only Train Status & Boards (No Ticket Issuance / Section 143 Safe Harbor)',
    quota: 'Shared server cache cap; commercial upgrade planned at scale',
    allowed: 'display_own_app only',
    state: 'Active Live',
    stateCls: 'etn-pill--live',
  },
  {
    name: 'Indian Metro & City Bus GTFS',
    mode: 'Metro & Buses',
    trust: 'SCHEDULED',
    trustCls: 'etn-trust-badge--scheduled',
    licence: 'Verified Static Station Graphs & Published Timetables (Zero Fake GPS)',
    quota: 'Local static catalogue · 0 external calls',
    allowed: 'display_own_app',
    state: 'Active Static',
    stateCls: 'etn-pill--live',
  },
  {
    name: 'Corridor Radar (/live)',
    mode: 'Multi-Modal UI',
    trust: 'PREDICTED',
    trustCls: 'etn-trust-badge--predicted',
    licence: 'Client-Side Interactive Simulation Preview (Awaiting Municipal GTFS-RT Licences)',
    quota: 'Client-side preview · Clearly badged as Demo Simulation',
    allowed: 'ui_demo_preview',
    state: 'Demo Preview',
    stateCls: 'etn-pill--gated',
  },
  {
    name: 'OpenSky Network',
    mode: 'Flights',
    trust: 'DATA_UNAVAILABLE',
    trustCls: 'etn-trust-badge--unavailable',
    licence: 'Non-Commercial Only (Permanently Blocked for Commercial Safety)',
    quota: '0 req/month (hard-blocked)',
    allowed: 'None',
    state: 'Blocked',
    stateCls: 'etn-pill--blocked',
  },
] as const;

export default function StatusPage() {
  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--status">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">SYSTEM HEALTH &amp; GOVERNANCE</span>
          <span className="etn-trust-badge etn-trust-badge--official">CLOUDFLARE + RENDER LIVE</span>
        </div>
        <h1>Provider Health, Quotas &amp; SLOs</h1>
        <p className="etn-mode-banner-sub">
          Transparent status of every live API, static timetable, and simulated preview running on
          EasyTrackNow. See also our{' '}
          <Link href="/disclosures" className="etn-section-link">
            Data &amp; Affiliate Disclosures
          </Link>
          .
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
          Every upstream request declares its exact <code>use</code>. Unconfirmed or non-commercial
          licences fail closed and never disguise simulated data as live GPS.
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
        <strong>Deployment Architecture:</strong> Production web frontend runs live on{' '}
        <strong>Cloudflare Workers</strong> (<code>easytracknow.in</code>) paired with our API
        backend on <strong>Render</strong> (<code>easytracknow-api.onrender.com</code>). AWS Mumbai
        (<code>ap-south-1</code>) Terraform blueprints in <code>infra/terraform/</code> are staged
        for future enterprise scale and Indian data-residency expansion.
      </div>
    </div>
  );
}
