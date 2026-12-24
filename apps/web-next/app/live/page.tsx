import { LiveTelemetryBoard } from '../components/LiveTelemetryBoard';

export default function LivePage() {
  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--live">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">LIVE RADAR · SIMULATED DEMO</span>
          <span className="etn-trust-badge etn-trust-badge--gps">TRUST CONTRACT ENFORCED</span>
        </div>
        <h1>Live Telemetry &amp; Freshness Radar</h1>
        <p className="etn-mode-banner-sub">
          Live positions stream from <code>/v1/stream</code> and <code>/v1/entities</code> through
          the Trust Contract. Scheduled and predicted items are never shown as live, and expired
          items automatically become <code>DATA_UNAVAILABLE</code> with coordinates withheld.
        </p>
      </section>

      <LiveTelemetryBoard />
    </div>
  );
}
