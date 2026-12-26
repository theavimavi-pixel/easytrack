import Link from 'next/link';
import { LiveTelemetryBoard } from '../components/LiveTelemetryBoard';
import { OFFICIAL_METRO_NETWORKS } from '../../../../packages/metro/data/catalogue.ts';
import { OFFICIAL_BUS_NETWORKS } from '../../../../packages/buses/data/official-buses.ts';

export default function LivePage() {
  const totalMetroStations = OFFICIAL_METRO_NETWORKS.reduce((s, n) => s + n.stations.length, 0);
  const totalMetroLines = OFFICIAL_METRO_NETWORKS.reduce((s, n) => s + n.lines.length, 0);
  const totalBusRoutes = OFFICIAL_BUS_NETWORKS.reduce((s, n) => s + n.routes.length, 0);
  const totalBusStops = OFFICIAL_BUS_NETWORKS.reduce((s, n) => s + n.totalStops, 0);

  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--live">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">LIVE CORRIDOR RADAR</span>
          <span className="etn-trust-badge etn-trust-badge--official">VERIFIED TRANSIT</span>
        </div>
        <h1>Live Corridor Radar &amp; Indian Transit Command Center</h1>
        <p className="etn-mode-banner-sub">
          Inspect multi-city corridors across Metro, Rail, City Bus, and Airport links with honest
          separation between Live GPS, Official API feeds, Scheduled timetables, and Offline units.
        </p>
        <div className="etn-hero-jump-row">
          <a href="#corridor-radar" className="etn-filter-chip">
            Interactive Corridor Radar
          </a>
          <a href="#live-tools" className="etn-filter-chip">
            Real-Time Train &amp; Flight Trackers
          </a>
          <a href="#transit-directory" className="etn-filter-chip">
            Official Metro &amp; Bus Directory
          </a>
        </div>
      </section>

      {/* Compact Network Coverage KPI Strip */}
      <section className="etn-live-kpi-row" aria-label="Verified transit coverage summary">
        <div className="etn-live-kpi-card">
          <span>Metro Networks</span>
          <strong>{OFFICIAL_METRO_NETWORKS.length} Cities</strong>
          <span>{totalMetroStations} stations · {totalMetroLines} lines</span>
        </div>
        <div className="etn-live-kpi-card">
          <span>City Bus Networks</span>
          <strong>{totalBusRoutes.toLocaleString()} Routes</strong>
          <span>{totalBusStops.toLocaleString()} official stops</span>
        </div>
        <div className="etn-live-kpi-card">
          <span>Interactive Corridors</span>
          <strong>4 Major Hubs</strong>
          <span>Delhi NCR · Kochi · Mumbai · Bengaluru</span>
        </div>
        <div className="etn-live-kpi-card">
          <span>Signal Honesty Policy</span>
          <strong>Zero Fake GPS</strong>
          <span>Offline units (&gt;120s) automatically hide location</span>
        </div>
      </section>

      {/* Primary Interactive Multi-Corridor Radar & Telemetry Feed */}
      <LiveTelemetryBoard />

      {/* Direct Connected Live Tracking Hubs */}
      <section id="live-tools" className="etn-planner-card" aria-label="Connected live tracking tools">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">Connected Real-Time Tracking Tools</h2>
            <p className="etn-section-sub">
              Jump directly to live API-powered train, flight, and metro tracking tools.
            </p>
          </div>
        </div>
        <div className="etn-live-tools-strip">
          <article className="etn-dest-card">
            <div className="etn-dest-card-top">
              <span className="etn-dest-region">RAILRADAR LIVE</span>
              <span className="etn-dest-cat">Indian Railways</span>
            </div>
            <h3>Live Train Running, PNR &amp; Station Boards</h3>
            <p className="etn-dest-highlights">
              Track live train delays, 10-digit PNR status, seat availability, coach layouts, and cancelled trains.
            </p>
            <div className="etn-dest-actions">
              <Link href="/rail" className="etn-btn-sm etn-btn-sm--link">
                Open Live Rail Hub →
              </Link>
            </div>
          </article>

          <article className="etn-dest-card">
            <div className="etn-dest-card-top">
              <span className="etn-dest-region">AIRLABS ADS-B</span>
              <span className="etn-dest-cat">Flights &amp; Sky Radar</span>
            </div>
            <h3>Live Sky Radar, Airport Boards &amp; 30m+ Delays</h3>
            <p className="etn-dest-highlights">
              Tap airborne aircraft over India, track terminal/gate/baggage belts, and explore cheapest INR fares.
            </p>
            <div className="etn-dest-actions">
              <Link href="/flights" className="etn-btn-sm etn-btn-sm--link">
                Open Live Flight Hub →
              </Link>
            </div>
          </article>

          <article className="etn-dest-card">
            <div className="etn-dest-card-top">
              <span className="etn-dest-region">GTFS TIMETABLES</span>
              <span className="etn-dest-cat">Urban Metro</span>
            </div>
            <h3>Metro Interchange &amp; Station Route Planner</h3>
            <p className="etn-dest-highlights">
              Find shortest routes, fewest interchanges, exact stop counts, and airport metro links across India.
            </p>
            <div className="etn-dest-actions">
              <Link href="/metro" className="etn-btn-sm etn-btn-sm--link">
                Open Metro Planner →
              </Link>
            </div>
          </article>
        </div>
      </section>

      {/* Organized Official Transit Directory (Split Cleanly: Metro vs Bus) */}
      <section id="transit-directory" className="etn-planner-card" aria-label="Official City Transit Directory">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">Official Transit Network Directory</h2>
            <p className="etn-section-sub">
              Organized by transit mode — verified metro networks and city bus operators supported on EasyTrackNow.
            </p>
          </div>
          <Link href="/status" className="etn-section-link">
            View Data Sources &amp; Status →
          </Link>
        </div>

        <div className="etn-live-dir-group">
          <h3 className="etn-live-dir-heading">
            Official Metro Rail Networks ({OFFICIAL_METRO_NETWORKS.length})
          </h3>
          <div className="etn-dest-grid">
            {OFFICIAL_METRO_NETWORKS.map((net) => (
              <article key={net.id} className="etn-dest-card">
                <div className="etn-dest-card-top">
                  <span className="etn-dest-region">{net.stations.length} Stations</span>
                  <span className="etn-dest-cat">
                    {net.lines.length} {net.lines.length === 1 ? 'Line' : 'Lines'}
                  </span>
                </div>
                <h3>{net.name}</h3>
                <div className="etn-dest-meta">
                  <strong>Operator:</strong> {net.operator}
                </div>
                <div className="etn-dest-actions">
                  <Link href={`/metro?network=${net.id}`} className="etn-btn-sm etn-btn-sm--link">
                    Plan Route →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="etn-live-dir-group">
          <h3 className="etn-live-dir-heading">
            Official City Bus Networks ({OFFICIAL_BUS_NETWORKS.length})
          </h3>
          <div className="etn-dest-grid">
            {OFFICIAL_BUS_NETWORKS.map((net) => (
              <article key={net.id} className="etn-dest-card">
                <div className="etn-dest-card-top">
                  <span className="etn-dest-region">{net.routes.length.toLocaleString()} Routes</span>
                  <span className="etn-dest-cat">Official Bus Feed</span>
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
        </div>
      </section>
    </div>
  );
}
