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
          <span className="etn-banner-chip">LIVE CORRIDOR RADAR</span>
          <span className="etn-trust-badge etn-trust-badge--official">VERIFIED TRANSIT</span>
        </div>
        <h1>Live Corridor Radar &amp; City Transit Networks</h1>
        <p className="etn-mode-banner-sub">
          Track active corridors and official city transit schedules with clear separation between
          live GPS and scheduled arrival times.
        </p>
      </section>

      <section className="etn-planner-card" aria-label="Official City Transit Directory">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">
              Official Transit Network Directory ({totalMetroStations} Metro Stations ·{' '}
              {totalBusRoutes.toLocaleString()} Bus Routes)
            </h2>
            <p className="etn-section-sub">
              Verified metro and city bus timetables across supported Indian networks.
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
                <span className="etn-dest-cat">Official Network</span>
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
                <span className="etn-dest-cat">Official Network</span>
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
