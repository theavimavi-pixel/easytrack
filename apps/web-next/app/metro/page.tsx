import Link from 'next/link';
import {
  DEFAULT_METRO_NETWORK,
  OFFICIAL_METRO_NETWORKS,
  POPULAR_CORRIDORS_BY_NETWORK,
  getOfficialMetroNetwork,
} from '../../../../packages/metro/data/catalogue.ts';
import MetroMap from '../components/MetroMap';
import { MetroStationsExplorer, type CompactStationItem } from './MetroStationsExplorer';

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

  const stationLineMap = new Map<string, string[]>();
  for (const l of active.lines) {
    const shortLabel = l.name.split(' (')[0] ?? l.name;
    for (const sid of l.stationIds) {
      const list = stationLineMap.get(sid) ?? [];
      if (!list.includes(shortLabel)) list.push(shortLabel);
      stationLineMap.set(sid, list);
    }
  }

  const compactStations: CompactStationItem[] = active.stations.map((st) => ({
    id: st.id,
    name: st.name,
    lat: st.lat,
    lon: st.lon,
    lineLabels: stationLineMap.get(st.id) ?? ['Line 1'],
  }));

  const compactLines = active.lines.map((l) => ({
    id: l.id,
    name: l.name,
    stationIds: [...l.stationIds],
  }));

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
          </strong>
          .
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

      <section className="etn-panel-card etn-panel-card--sheet" aria-label="Metro Route Planner">
        <div className="etn-panel-head">
          <div>
            <h2>Plan Metro Journey</h2>
            <p>Select boarding and destination stations for shortest or fewest-interchange routes.</p>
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
            <div className="etn-filter-row">
              {popular.map((c) => (
                <Link
                  key={`${c.from}-${c.to}`}
                  href={`/metro/${active.id}/route?from=${encodeURIComponent(c.from)}&to=${encodeURIComponent(c.to)}`}
                  className="etn-preset-chip"
                  style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                >
                  {c.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      <details className="etn-collapse-card">
        <summary className="etn-collapse-summary">
          <div>
            <h2 className="etn-collapse-summary-title">
              Interactive Network Map ({active.stations.length} Stations)
            </h2>
            <p className="etn-collapse-summary-sub">
              Official operator coordinates across {active.lines.length}{' '}
              {active.lines.length === 1 ? 'corridor' : 'corridors'}
            </p>
          </div>
          <span className="etn-collapse-toggle">
            <span className="etn-collapse-toggle-open">Open Map ▼</span>
            <span className="etn-collapse-toggle-close">Hide Map ▲</span>
          </span>
        </summary>
        <div className="etn-collapse-body">
          <MetroMap networkName={active.name} stations={active.stations} />
        </div>
      </details>

      <MetroStationsExplorer
        networkId={active.id}
        stations={compactStations}
        lines={compactLines}
        initialLineId={requestedLine ?? null}
      />

      <div className="etn-honest-callout">
        <strong>Official Data &amp; Fare Honesty:</strong> Station order, distances, and
        scheduled timings come directly from the official operator feed ({active.operator}).
        Live train arrivals and fares appear only when published and valid directly by the
        operator.
      </div>
    </div>
  );
}
