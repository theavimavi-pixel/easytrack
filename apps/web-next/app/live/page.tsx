import Link from 'next/link';
import { LiveTelemetryBoard } from '../components/LiveTelemetryBoard';
import { OFFICIAL_METRO_NETWORKS } from '../../../../packages/metro/data/catalogue.ts';
import { OFFICIAL_BUS_NETWORKS } from '../../../../packages/buses/data/official-buses.ts';

export default function LivePage() {
  const totalMetroStations = OFFICIAL_METRO_NETWORKS.reduce((s, n) => s + n.stations.length, 0);
  const totalBusRoutes = OFFICIAL_BUS_NETWORKS.reduce((s, n) => s + n.routes.length, 0);

  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--live">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">LIVE RADAR · TRUST CONTRACT</span>
          <span className="etn-trust-badge etn-trust-badge--official">NO FAKE GPS</span>
        </div>
        <h1>Live Telemetry &amp; Official Transit Feeds</h1>
        <p className="etn-mode-banner-sub">
          Live vehicle positions are verified for freshness in real time. Scheduled timetables are
          never labeled as Live GPS, and outdated positions are hidden automatically instead of
          guessing.
        </p>
      </section>

      <section className="etn-planner-card" aria-label="Official Indian GTFS Feed Status">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">
              Official Operator GTFS Directory ({totalMetroStations} Metro Stations ·{' '}
              {totalBusRoutes.toLocaleString()} Bus Routes)
            </h2>
            <p className="etn-section-sub">
              Verified operator schedules live now. Real-time vehicle GPS activates per city once
              an official operator GTFS-RT key is connected.
            </p>
          </div>
          <Link href="/metro" className="etn-section-link">
            Open Metro Planner →
          </Link>
        </div>

        <div className="etn-dest-grid">
          {OFFICIAL_METRO_NETWORKS.map((net) => (
            <article key={net.id} className="etn-dest-card">
              <div className="etn-dest-card-top">
                <span className="etn-dest-region">{net.stations.length} Stations</span>
                <span className="etn-dest-cat">Official GTFS</span>
              </div>
              <h3>{net.name}</h3>
              <div className="etn-dest-meta">
                <strong>Operator:</strong> {net.operator} · {net.lines.length}{' '}
                {net.lines.length === 1 ? 'corridor' : 'corridors'}
              </div>
              <div className="etn-dest-actions">
                <Link href={`/metro?network=${net.id}`} className="etn-btn-sm etn-btn-sm--link">
                  Plan Route →
                </Link>
              </div>
            </article>
          ))}
          {OFFICIAL_BUS_NETWORKS.map((net) => (
            <article key={net.id} className="etn-dest-card">
              <div className="etn-dest-card-top">
                <span className="etn-dest-region">{net.routes.length.toLocaleString()} Routes</span>
                <span className="etn-dest-cat">Official GTFS</span>
              </div>
              <h3>{net.name}</h3>
              <div className="etn-dest-meta">
                <strong>Coverage:</strong> {net.totalStops.toLocaleString()} stops ·{' '}
                {net.validUntil ? `Valid up to ${net.validUntil}` : 'Operator feed'}
              </div>
              <div className="etn-dest-actions">
                <Link href="/buses" className="etn-btn-sm etn-btn-sm--link">
                  Browse Bus Routes →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <LiveTelemetryBoard />
    </div>
  );
}
