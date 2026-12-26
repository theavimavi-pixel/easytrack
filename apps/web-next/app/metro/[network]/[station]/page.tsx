import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  POPULAR_CORRIDORS_BY_NETWORK,
  getOfficialMetroNetwork,
} from '../../../../../../packages/metro/data/catalogue.ts';

export const dynamic = 'force-dynamic';

interface StationPageProps {
  params: Promise<{ network: string; station: string }>;
}

export async function generateMetadata({ params }: StationPageProps): Promise<Metadata> {
  const { network, station } = await params;
  const net = getOfficialMetroNetwork(network);
  const st = net?.stations.find((s) => s.id === decodeURIComponent(station));
  if (!net || !st) {
    return { title: 'Metro Station Details' };
  }
  return {
    title: `${st.name} Metro Station — ${net.name}`,
    description: `Official ${net.name} (${net.operator}) station guide for ${st.name}: serving corridors, interchanges, adjacent stops, and direct route planner.`,
  };
}

export default async function StationPage({ params }: StationPageProps) {
  const { network, station } = await params;
  const net = getOfficialMetroNetwork(network);
  if (!net) notFound();

  const decodedStation = decodeURIComponent(station);
  const st = net.stations.find((s) => s.id === decodedStation);
  if (!st) notFound();

  const servingLines = net.lines
    .filter((l) => l.stationIds.includes(st.id))
    .map((line) => {
      const idx = line.stationIds.indexOf(st.id);
      const prevId = idx > 0 ? line.stationIds[idx - 1] : null;
      const nextId = idx >= 0 && idx < line.stationIds.length - 1 ? line.stationIds[idx + 1] : null;
      return {
        line,
        idx,
        prev: prevId ? net.stations.find((s) => s.id === prevId) ?? null : null,
        next: nextId ? net.stations.find((s) => s.id === nextId) ?? null : null,
      };
    });

  const popularHubId = POPULAR_CORRIDORS_BY_NETWORK[net.id]?.[0]?.from ?? net.stations[0]?.id;
  const popularHub = net.stations.find((s) => s.id === popularHubId && s.id !== st.id);

  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--metro">
        <div className="etn-mode-banner-top">
          <Link href={`/metro?network=${net.id}`} className="etn-banner-chip">
            ← {net.name}
          </Link>
          <span className="etn-trust-badge etn-trust-badge--official">
            {servingLines.length > 1 ? 'INTERCHANGE STATION' : 'OFFICIAL METRO STATION'}
          </span>
        </div>
        <h1>{st.name}</h1>
        <p className="etn-mode-banner-sub">
          <strong>{net.name}</strong> ({net.operator}) · Served by{' '}
          <strong>
            {servingLines.length} {servingLines.length === 1 ? 'corridor' : 'corridors'}
          </strong>
          {st.lat !== null && st.lon !== null
            ? ` · Coordinates ${st.lat.toFixed(4)}, ${st.lon.toFixed(4)}`
            : ''}
        </p>
      </section>

      <section className="etn-panel-card">
        <div className="etn-panel-head">
          <div>
            <h2>Connected Metro Lines</h2>
            <p>Adjacent stops along every corridor serving {st.name}.</p>
          </div>
        </div>

        <div className="etn-station-grid">
          {servingLines.map(({ line, idx, prev, next }) => (
            <div key={line.id} className="etn-station-card" style={{ cursor: 'default' }}>
              <div className="etn-station-card-top">
                <span className="etn-station-num">
                  Stop #{idx + 1} of {line.stationIds.length}
                </span>
                <span className="etn-station-line">{line.name.split(' (')[0]}</span>
              </div>
              <strong>{line.name}</strong>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.5rem' }}>
                {prev && (
                  <Link href={`/metro/${net.id}/${encodeURIComponent(prev.id)}`} className="etn-result-link">
                    ← Previous: {prev.name}
                  </Link>
                )}
                {next && (
                  <Link href={`/metro/${net.id}/${encodeURIComponent(next.id)}`} className="etn-result-link">
                    Next: {next.name} →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="etn-preset-links" style={{ marginTop: '1.25rem' }}>
          {popularHub && (
            <Link
              href={`/metro/${net.id}/route?from=${encodeURIComponent(st.id)}&to=${encodeURIComponent(popularHub.id)}`}
              className="etn-btn-primary"
            >
              Plan Route from {st.name} to {popularHub.name} →
            </Link>
          )}
          <Link href={`/metro?network=${net.id}`} className="etn-preset-chip">
            All {net.name} Stations
          </Link>
        </div>

        <div className="etn-honest-callout" style={{ marginTop: '1rem' }}>
          <strong>Schedule Transparency:</strong> Station order and corridor positions come from the
          official {net.operator} timetable. Scheduled timings are never labelled as live GPS.
        </div>
      </section>
    </div>
  );
}
