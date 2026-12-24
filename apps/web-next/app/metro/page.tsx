import Link from 'next/link';
import { KOCHI } from '../../../../packages/metro/data/kochi.ts';
import MetroMap from '../components/MetroMap';

export const dynamic = 'force-dynamic';

export default function MetroIndexPage() {
  const defaultFrom = KOCHI.stations[0]?.id ?? 'aluva';
  const defaultTo = KOCHI.stations[Math.min(13, KOCHI.stations.length - 1)]?.id ?? 'mg-road';

  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--metro">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">METRO NETWORK · ACTIVE SSR</span>
          <span className="etn-trust-badge etn-trust-badge--scheduled">SCHEDULED TIMETABLE</span>
        </div>
        <h1>{KOCHI.name}</h1>
        <p className="etn-mode-banner-sub">
          Operator: <strong>{KOCHI.operator}</strong> · Stations:{' '}
          <strong>{KOCHI.stations.length}</strong> · Station verification:{' '}
          <code>{KOCHI.verification.stations}</code> · Fare verification:{' '}
          <code>{KOCHI.verification.fares}</code>
        </p>
        <p className="etn-mode-banner-meta">
          Source: {KOCHI.source.licence} (retrieved {KOCHI.source.retrievedOn})
        </p>
      </section>

      <div className="etn-split-workspace">
        <section className="etn-panel-card etn-panel-card--map" aria-label="Interactive Metro Map">
          <div className="etn-panel-head">
            <div>
              <h2>Interactive Network Map</h2>
              <p>MapLibre vector tile policy enforced · Zero unverified live claims</p>
            </div>
            <span className="etn-pill etn-pill--live">{KOCHI.stations.length} Stations</span>
          </div>
          <MetroMap networkName={KOCHI.name} stations={KOCHI.stations} />
        </section>

        <aside className="etn-panel-card etn-panel-card--sheet" aria-label="Metro Route Planner">
          <div className="etn-panel-head">
            <div>
              <h2>Plan Metro Journey</h2>
              <p>Select origin and destination for SSR corridor routing.</p>
            </div>
          </div>

          <form method="GET" action={`/metro/${KOCHI.id}/route`} className="etn-planner-form">
            <div className="etn-field">
              <label htmlFor="metro-from">From Station</label>
              <select id="metro-from" name="from" defaultValue={defaultFrom} className="etn-select">
                {KOCHI.stations.map((st, idx) => (
                  <option key={st.id} value={st.id}>
                    {idx + 1}. {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="etn-field">
              <label htmlFor="metro-to">To Station</label>
              <select id="metro-to" name="to" defaultValue={defaultTo} className="etn-select">
                {KOCHI.stations.map((st, idx) => (
                  <option key={st.id} value={st.id}>
                    {idx + 1}. {st.name}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="etn-btn-primary">
              Find Shortest &amp; Direct Route
            </button>
          </form>

          <div className="etn-preset-box">
            <span className="etn-preset-label">Popular Corridors</span>
            <div className="etn-preset-links">
              <Link href="/metro/kochi/route?from=aluva&to=mg-road" className="etn-preset-chip">
                Aluva → M. G. Road
              </Link>
              <Link href="/metro/kochi/route?from=aluva&to=pettah" className="etn-preset-chip">
                Aluva → Pettah (Full Line)
              </Link>
              <Link href="/metro/kochi/route?from=edapally&to=vyttila" className="etn-preset-chip">
                Edapally → Vyttila
              </Link>
            </div>
          </div>

          <div className="etn-honest-callout">
            <strong>Trust &amp; Fare Honesty:</strong> Fares and live train arrivals appear only
            when verified directly with the operator. Static distances and station order are marked{' '}
            <code>SCHEDULED</code>.
          </div>
        </aside>
      </div>

      <section className="etn-section">
        <div className="etn-section-head">
          <div>
            <h2 className="etn-section-title">All Stations ({KOCHI.stations.length})</h2>
            <p className="etn-section-sub">
              Tap any station to inspect its corridor position, connections, and provenance.
            </p>
          </div>
        </div>
        <div className="etn-station-grid">
          {KOCHI.stations.map((st, idx) => (
            <Link key={st.id} href={`/metro/${KOCHI.id}/${st.id}`} className="etn-station-card">
              <div className="etn-station-card-top">
                <span className="etn-station-num">#{idx + 1}</span>
                <span className="etn-station-line">Line 1</span>
              </div>
              <strong>{st.name}</strong>
              <div className="etn-station-coords">
                {st.lat !== null && st.lon !== null
                  ? `${st.lat.toFixed(4)}, ${st.lon.toFixed(4)}`
                  : 'Coordinates unavailable'}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
