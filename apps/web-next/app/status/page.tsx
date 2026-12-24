import { PRODUCTION_SLO_TARGETS } from '../../../../packages/observability/src/telemetry.ts';

export default function StatusPage() {
  return (
    <section>
      <h1>Public System Status</h1>
      <p>
        Public health is served at <code>/v1/health</code> (aggregate status and degraded provider count only).
        Detailed per-provider diagnostics at <code>/v1/health/providers</code> require an allow-listed admin session
        with TOTP MFA verified.
      </p>

      <h2 style={{ marginTop: '1.25rem' }}>Production SLO Targets</h2>
      <ul style={{ marginTop: '0.5rem', paddingLeft: '1.25rem' }}>
        <li>
          <strong>API Availability:</strong> &ge; {PRODUCTION_SLO_TARGETS.availabilityPct}% monthly
        </li>
        <li>
          <strong>API Latency (p95):</strong> &le; {PRODUCTION_SLO_TARGETS.apiP95Ms} ms
        </li>
        <li>
          <strong>Error Rate (5xx):</strong> &lt; {PRODUCTION_SLO_TARGETS.errorRatePctMax}%
        </li>
      </ul>

      <p style={{ marginTop: '1rem', fontSize: '0.9rem', opacity: 0.85 }}>
        Note: Live hosting on AWS Mumbai (<code>ap-south-1</code>) behind Cloudflare is defined in{' '}
        <code>infra/terraform/</code> but has not yet been deployed.
      </p>
    </section>
  );
}
