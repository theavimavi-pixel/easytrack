import Link from 'next/link';
import {
  DEFAULT_METRO_NETWORK,
  OFFICIAL_METRO_NETWORKS,
  POPULAR_CORRIDORS_BY_NETWORK,
  getOfficialMetroNetwork,
} from '../../../../packages/metro/data/catalogue.ts';
import MetroMap from '../components/MetroMap';

export const dynamic = 'force-dynamic';

interface MetroIndexProps {
  searchParams: Promise<{ network?: string; line?: string }>;
}

export default async function MetroIndexPage({ searchParams }: MetroIndexProps) {
  const { network: requestedNet, line: requestedLine } = await searchParams;
  const active = getOfficialMetroNetwork(requestedNet) ?? DEFAULT_METRO_NETWORK;
  const popular = POPULAR_CORRIDORS_BY_NETWORK[active.id] ?? [];

  const defaultFrom = popular[0]?.from ?? active.stations[0]?.id ?? '';
  const defaultTo =
    popular[0]?.to ?? active.stations[Math.min(10, active.stations.length - 1)]?.id ?? '';

  const activeLine = requestedLine
    ? active.lines.find((l) => l.id === requestedLine) ?? null
    : null;

  const displayedStations = activeLine
    ? activeLine.stationIds
        .map((id) => active.stations.find((s) => s.id === id))
        .filter((s): s is (typeof active.stations)[number] => Boolean(s))
    : active.stations;

  const stationLineMap = new Map<string, string[]>();
  for (const l of active.lines) {
    const shortLabel = l.name.split(' (')[0] ?? l.name;
    for (const sid of l.stationIds) {
      const list = stationLineMap.get(sid) ?? [];
      if (!list.includes(shortLabel)) list.push(shortLabel);
      stationLineMap.set(sid, list);
    }
  }

  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--metro">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">OFFICIAL CITY METRO · ROUTE PLANNER</span>
          <span className="etn-trust-badge etn-trust-badge--official">OPERATOR GTFS VERIFIED</span>
        </div>
        <h1>{active.name}</h1>
        <p className="etn-mode-banner-sub">
          Operated by <strong>{active.operator}</strong> ·{' '}
          <strong>{active.stations.length} stations</strong> across{' '}
          <strong>
            {active.lines.length} {active.lines.length === 1 ? 'corridor' : 'corridors'}
          </strong>{' '}
          · Direct station-to-station routing with interchange guidance.
        </p>

        <div className="etn-filter-row" role="navigation" aria-label="Select Official Metro Network">
          {OFFICIAL_METRO_NETWORKS.map((net) => (
            <Link
              key={net.id}
              href={`/metro?network=${net.id}`}
              className={`etn-filter-chip ${net.id === active.id ? 'etn-filter-chip--active' : ''}`}
            >
              {net.name} ({net.stations.length})
            </Link>
          ))}
        </div>
      </section>

      <div className="etn-split-workspace">
        <section className="etn-panel-card etn-panel-card--map" aria-label="Interactive Metro Map">
          <div className="etn-panel-head">
            <div>
              <h2>Network Corridor Map</h2>
              <p>
                Official operator station coordinates across {active.lines.length}{' '}
                {active.lines.length === 1 ? 'line' : 'lines'}.
              </p>
            </div>
            <span className="etn-pill etn-pill--live">{active.stations.length} Stations</span>
          </div>
          <MetroMap networkName={active.name} stations={active.stations} />
        </section>

        <aside className="etn-panel-card etn-panel-card--sheet" aria-label="Metro Route Planner">
          <div className="etn-panel-head">
            <div>
              <h2>Plan Metro Journey</h2>
              <p>Pick your boarding and destination station for shortest or fewest-interchange routes.</p>
            </div>
          </div>

          <form method="GET" action={`/metro/${active.id}/route`} className="etn-planner-form">
            <div className="etn-field">
              <label htmlFor="metro-from">From Station</label>
              <select id="metro-from" name="from" defaultValue={defaultFrom} className="etn-select">
                {active.stations.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="etn-field">
              <label htmlFor="metro-to">To Station</label>
              <select id="metro-to" name="to" defaultValue={defaultTo} className="etn-select">
                {active.stations.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="etn-field">
              <label htmlFor="metro-mode">Route Preference</label>
              <select id="metro-mode" name="mode" defaultValue="shortest" className="etn-select">
                <option value="shortest">Fastest / Shortest Stops</option>
                <option value="fewest_interchanges">Fewest Interchanges</option>
              </select>
            </div>

            <button type="submit" className="etn-btn-primary">
              Find Shortest &amp; Direct Route
            </button>
          </form>

          {popular.length > 0 && (
            <div className="etn-preset-box">
              <span className="etn-preset-label">Popular Corridors</span>
              <div className="etn-preset-links">
                {popular.map((c) => (
                  <Link
                    key={`${c.from}-${c.to}`}
                    href={`/metro/${active.id}/route?from=${encodeURIComponent(c.from)}&to=${encodeURIComponent(c.to)}`}
                    className="etn-preset-chip"
                  >
                    {c.label}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="etn-honest-callout">
            <strong>Official Data &amp; Fare Honesty:</strong> Station order, distances, and
            scheduled timings come directly from the official operator feed ({active.operator}).
            Live train arrivals and fares appear only when published and valid directly by the
            operator.
          </div>
        </aside>
      </div>

      {active.lines.length > 1 && (
        <section className="etn-panel-card" aria-label="Filter by Metro Line">
          <div className="etn-panel-head">
            <div>
              <h2>Filter by Corridor / Line ({active.lines.length})</h2>
              <p>Tap any line to browse its stations in running order.</p>
            </div>
            {activeLine && (
              <Link href={`/metro?network=${active.id}`} className="etn-section-link">
                Show All {active.stations.length} Stations
              </Link>
            )}
          </div>
          <div className="etn-filter-row">
            <Link
              href={`/metro?network=${active.id}`}
              className={`etn-filter-chip ${!activeLine ? 'etn-filter-chip--active' : ''}`}
            >
              All Lines ({active.stations.length})
            </Link>
            {active.lines.map((l) => (
              <Link
                key={l.id}
                href={`/metro?network=${active.id}&line=${encodeURIComponent(l.id)}`}
                className={`etn-filter-chip ${activeLine?.id === l.id ? 'etn-filter-chip--active' : ''}`}
              >
                {l.name} ({l.stationIds.length})
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="etn-section">
        <div className="etn-section-head">
          <div>
            <h2 className="etn-section-title">
              {activeLine
                ? `${activeLine.name} (${displayedStations.length} Stations)`
                : `All Stations (${displayedStations.length})`}
            </h2>
            <p className="etn-section-sub">
              Tap any station to inspect its corridor lines, interchanges, and direct connections.
            </p>
          </div>
        </div>
        <div className="etn-station-grid">
          {displayedStations.map((st, idx) => {
            const lineTags = stationLineMap.get(st.id) ?? [];
            return (
              <Link
                key={st.id}
                href={`/metro/${active.id}/${encodeURIComponent(st.id)}`}
                className="etn-station-card"
              >
                <div className="etn-station-card-top">
                  <span className="etn-station-num">#{idx + 1}</span>
                  <span className="etn-station-line">
                    {lineTags.length > 1
                      ? `${lineTags.length} Lines · Interchange`
                      : (lineTags[0] ?? 'Line 1')}
                  </span>
                </div>
                <strong>{st.name}</strong>
                <div className="etn-station-coords">
                  {st.lat !== null && st.lon !== null
                    ? `${st.lat.toFixed(4)}, ${st.lon.toFixed(4)}`
                    : 'Coordinates unavailable'}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
