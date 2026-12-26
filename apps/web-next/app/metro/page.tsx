import Link from 'next/link';
import {
  DEFAULT_METRO_NETWORK,
  OFFICIAL_METRO_NETWORKS,
  POPULAR_CORRIDORS_BY_NETWORK,
  getOfficialMetroNetwork,
} from '../../../../packages/metro/data/catalogue.ts';
import { LazyMetroMap } from '../components/LazyMetroMap';
import { MetroRouteForm } from './MetroRouteForm';
import { MetroStationsExplorer, type CompactStationItem } from './MetroStationsExplorer';
import { NearestMetroWidget } from './NearestMetroWidget';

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
    colour: l.colour,
    stationIds: [...l.stationIds],
  }));

  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--metro">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">OFFICIAL CITY METRO · ROUTE PLANNER</span>
          <span className="etn-trust-badge etn-trust-badge--official">OFFICIAL METRO NETWORK</span>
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

      <MetroRouteForm
        key={active.id}
        networkId={active.id}
        stations={compactStations}
        defaultFromId={defaultFrom}
        defaultToId={defaultTo}
        popular={popular}
      />

      <NearestMetroWidget
        networkId={active.id}
        networkName={active.name}
        stations={compactStations}
      />

      <details className="etn-collapse-card" open>
        <summary className="etn-collapse-summary">
          <div>
            <h2 className="etn-collapse-summary-title">
              Interactive Live Street &amp; Metro Map ({active.stations.length} Stations)
            </h2>
            <p className="etn-collapse-summary-sub">
              Real streets, nearby areas &amp; color-coded corridors across {active.lines.length}{' '}
              {active.lines.length === 1 ? 'line' : 'lines'}
            </p>
          </div>
          <span className="etn-collapse-toggle">
            <span className="etn-collapse-toggle-open">Open Map ▼</span>
            <span className="etn-collapse-toggle-close">Hide Map ▲</span>
          </span>
        </summary>
        <div className="etn-collapse-body">
          <LazyMetroMap networkName={active.name} stations={active.stations} lines={compactLines} />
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
