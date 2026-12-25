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
          Live vehicle positions are verified for freshness in real time. Scheduled and predicted
          arrivals are never shown as live GPS, and outdated signals are hidden automatically
          instead of guessing.
        </p>
      </section>

      <LiveTelemetryBoard />
    </div>
  );
}
