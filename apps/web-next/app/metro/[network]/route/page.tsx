import type { Metadata } from 'next';
import Link from 'next/link';
import {
  DEFAULT_METRO_NETWORK,
  OFFICIAL_METRO_FARES,
  OFFICIAL_METRO_NETWORKS,
  POPULAR_CORRIDORS_BY_NETWORK,
  getOfficialMetroNetwork,
} from '../../../../../../packages/metro/data/catalogue.ts';
import type { Network } from '../../../../../../packages/metro/src/model.ts';
import { handleMetro } from '../../../../../api/src/metro-api.ts';
import { MetroRouteActions } from '../../MetroRouteActions';

export const dynamic = 'force-dynamic';

interface RoutePageProps {
  params: Promise<{ network: string }>;
  searchParams: Promise<{ from?: string; to?: string; mode?: string }>;
}

export async function generateMetadata({ params, searchParams }: RoutePageProps): Promise<Metadata> {
  const { network } = await params;
  const { from, to } = await searchParams;
  const net = getOfficialMetroNetwork(network) ?? DEFAULT_METRO_NETWORK;
  const fromResolved = from ? resolveStationId(net, from) : '';
  const toResolved = to ? resolveStationId(net, to) : '';
  const fromSt = fromResolved ? net.stations.find((s) => s.id.toLowerCase() === fromResolved.toLowerCase()) : null;
  const toSt = toResolved ? net.stations.find((s) => s.id.toLowerCase() === toResolved.toLowerCase()) : null;
  if (fromSt && toSt) {
    return {
      title: `${fromSt.name} to ${toSt.name} Metro Route — ${net.name}`,
      description: `Official ${net.name} route from ${fromSt.name} to ${toSt.name}: total stops, line interchanges, distance, and verified operator schedule.`,
    };
  }
  return {
    title: `${net.name} Route Planner`,
    description: `Plan shortest and fewest-interchange routes across ${net.stations.length} official ${net.name} stations.`,
  };
}

interface MetroLeg {
  line: { id: string; name: string; colour: string | null };
  from: { id: string; name: string };
  to: { id: string; name: string };
  stops: number;
  stations: Array<{ id: string; name: string }>;
}

interface MetroRouteItem {
  stops: number;
  interchanges: number;
  distanceKm: number | null;
  durationMin: number | null;
  legs: MetroLeg[];
  fare: {
    status: string;
    amountInr?: number;
    amount?: number;
    reason?: string;
  };
}

interface HandleMetroRouteBody {
  network: { id: string; name: string };
  from: { id: string; name: string };
  to: { id: string; name: string };
  mode: string;
  notices: string[];
  routes: MetroRouteItem[];
}

function normalizeStationToken(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function resolveStationId(net: Network, input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const direct = net.stations.find((s) => s.id.toLowerCase() === trimmed.toLowerCase());
  if (direct) return direct.id;
  const norm = normalizeStationToken(trimmed);
  const exactNorm = net.stations.find(
    (s) =>
      normalizeStationToken(s.id) === norm ||
      normalizeStationToken(s.name) === norm ||
      (s.aliases ?? []).some((a) => normalizeStationToken(a) === norm),
  );
  if (exactNorm) return exactNorm.id;
  const partial = net.stations.find(
    (s) =>
      normalizeStationToken(s.name).includes(norm) ||
      norm.includes(normalizeStationToken(s.name)),
  );
  return partial ? partial.id : trimmed;
}

export default async function MetroRoutePage({ params, searchParams }: RoutePageProps) {
  const { network } = await params;
  const net = getOfficialMetroNetwork(network) ?? DEFAULT_METRO_NETWORK;
  const popular = POPULAR_CORRIDORS_BY_NETWORK[net.id] ?? [];

  const { from = popular[0]?.from ?? '', to = popular[0]?.to ?? '', mode = 'shortest' } =
    await searchParams;

  const resolvedFrom = resolveStationId(net, from);
  const resolvedTo = resolveStationId(net, to);
  const safeMode = mode === 'fewest_interchanges' ? 'fewest_interchanges' : 'shortest';

  const qs = new URLSearchParams({
    network: net.id,
    from: resolvedFrom,
    to: resolvedTo,
    mode: safeMode,
    alternatives: '1',
  });
  const today = new Date().toISOString().slice(0, 10);
  const res = handleMetro(
    '/v1/metro/route',
    qs,
    { networks: OFFICIAL_METRO_NETWORKS, fareTables: OFFICIAL_METRO_FARES },
    today,
  );

  if (!res || res.status !== 200) {
    return (
      <div className="etn-page-stack">
        <section className="etn-mode-banner etn-mode-banner--metro">
          <div className="etn-mode-banner-top">
            <Link href={`/metro?network=${net.id}`} className="etn-banner-chip">
              ← {net.name}
            </Link>
          </div>
          <h1>Station Not Matched</h1>
          <p className="etn-mode-banner-sub">
            We couldn&apos;t match &ldquo;{from}&rdquo; to &ldquo;{to}&rdquo; on {net.name}. Pick
            stations from the list below for an instant corridor route.
          </p>
        </section>
        <div className="etn-panel-card">
          <div className="etn-preset-links">
            <Link href={`/metro?network=${net.id}`} className="etn-btn-primary">
              ← Choose {net.name} Stations
            </Link>
            {popular.map((c) => (
              <Link
                key={`${c.from}-${c.to}`}
                href={`/metro/${net.id}/route?from=${encodeURIComponent(c.from)}&to=${encodeURIComponent(c.to)}`}
                className="etn-preset-chip"
              >
                {c.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const body = res.body as HandleMetroRouteBody;
  const primary = body.routes[0];
  const fareAmt =
    typeof primary?.fare?.amountInr === 'number'
      ? primary.fare.amountInr
      : typeof primary?.fare?.amount === 'number'
        ? primary.fare.amount
        : null;

  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--metro">
        <div className="etn-mode-banner-top">
          <Link href={`/metro?network=${net.id}`} className="etn-banner-chip">
            ← {net.name}
          </Link>
          <span className="etn-trust-badge etn-trust-badge--official">OPERATOR GTFS VERIFIED</span>
        </div>
        <h1>
          {body.from.name} → {body.to.name}
        </h1>
        <p className="etn-mode-banner-sub">
          <strong>{primary.stops} stops</strong> ·{' '}
          <strong>
            {primary.interchanges === 0
              ? 'Direct (0 interchanges)'
              : `${primary.interchanges} ${primary.interchanges === 1 ? 'interchange' : 'interchanges'}`}
          </strong>{' '}
          {primary.distanceKm !== null ? `· ${primary.distanceKm.toFixed(2)} km` : ''}{' '}
          {primary.durationMin !== null ? `· ~${Math.round(primary.durationMin)} min scheduled` : ''}{' '}
          ·{' '}
          {fareAmt !== null
            ? `Official Fare: ₹${fareAmt}`
            : 'Official fare tariff shown when published by operator'}
        </p>

        <div className="etn-filter-row">
          <Link
            href={`/metro/${net.id}/route?from=${encodeURIComponent(body.from.id)}&to=${encodeURIComponent(body.to.id)}&mode=shortest`}
            className={`etn-filter-chip ${safeMode === 'shortest' ? 'etn-filter-chip--active' : ''}`}
          >
            Fastest / Shortest
          </Link>
          <Link
            href={`/metro/${net.id}/route?from=${encodeURIComponent(body.from.id)}&to=${encodeURIComponent(body.to.id)}&mode=fewest_interchanges`}
            className={`etn-filter-chip ${safeMode === 'fewest_interchanges' ? 'etn-filter-chip--active' : ''}`}
          >
            Fewest Interchanges
          </Link>
          <Link
            href={`/metro/${net.id}/route?from=${encodeURIComponent(body.to.id)}&to=${encodeURIComponent(body.from.id)}&mode=${safeMode}`}
            className="etn-filter-chip"
          >
            ⇄ Reverse Journey
          </Link>
        </div>

        <MetroRouteActions
          fromName={body.from.name}
          toName={body.to.name}
          networkName={net.name}
          href={`/metro/${net.id}/route?from=${encodeURIComponent(body.from.id)}&to=${encodeURIComponent(body.to.id)}&mode=${safeMode}`}
          summaryText={`${primary.stops} stops · ${primary.interchanges === 0 ? 'Direct' : `${primary.interchanges} interchange(s)`}${fareAmt !== null ? ` · ₹${fareAmt}` : ''}`}
        />
      </section>

      <section className="etn-panel-card" aria-label="Stops on Route">
        <div className="etn-panel-head">
          <div>
            <h2>Station-by-Station Route</h2>
            <p>
              {primary.legs.length === 1
                ? `Direct ride on ${primary.legs[0].line.name}.`
                : `Follow ${primary.legs.length} connected corridors with interchange guidance below.`}
            </p>
          </div>
          <span className="etn-pill etn-pill--live">{primary.stops} Stops</span>
        </div>

        {primary.legs.map((leg, legIdx) => (
          <div key={`${leg.line.id}-${legIdx}`} style={{ marginBottom: '1.25rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                padding: '0.65rem 0.9rem',
                borderRadius: '10px',
                background: 'var(--etn-surface-elevated, #F5F5F5)',
                borderLeft: '4px solid #800020',
                marginBottom: '0.75rem',
              }}
            >
              <div>
                <strong>
                  Leg {legIdx + 1}: {leg.line.name}
                </strong>
                <div style={{ fontSize: '0.82rem', opacity: 0.8 }}>
                  {leg.from.name} → {leg.to.name} ({leg.stops} {leg.stops === 1 ? 'stop' : 'stops'})
                </div>
              </div>
              {legIdx > 0 && (
                <span className="etn-trust-badge etn-trust-badge--scheduled">
                  INTERCHANGE AT {leg.from.name.toUpperCase()}
                </span>
              )}
            </div>

            <ol className="etn-rail-timeline">
              {leg.stations.map((st, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === leg.stations.length - 1;
                return (
                  <li key={`${legIdx}-${st.id}`} className="etn-rail-stop">
                    <span
                      className={`etn-rail-dot ${isFirst || isLast ? 'etn-rail-dot--terminal' : ''}`}
                      aria-hidden="true"
                    />
                    <div className="etn-rail-stop-body">
                      <div className="etn-rail-stop-head">
                        <Link
                          href={`/metro/${net.id}/${encodeURIComponent(st.id)}`}
                          className="etn-result-link"
                        >
                          <strong>{st.name}</strong>
                        </Link>
                        <span className="etn-rail-km">
                          {isFirst
                            ? legIdx === 0
                              ? 'Board'
                              : 'Change Here'
                            : isLast
                              ? legIdx === primary.legs.length - 1
                                ? 'Exit'
                                : 'Interchange'
                              : `Stop #${idx}`}
                        </span>
                      </div>
                      <div className="etn-rail-stop-meta">
                        {isFirst && legIdx === 0
                          ? `Boarding Station · ${leg.line.name}`
                          : isLast && legIdx === primary.legs.length - 1
                            ? `Destination Station · ${leg.line.name}`
                            : isLast
                              ? `Change to next line at ${st.name}`
                              : leg.line.name}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}

        <div className="etn-honest-callout">
          <strong>Official Data &amp; Timing Policy:</strong> Station sequence, corridor distances,
          and scheduled travel times are sourced from {net.operator}. Live train arrival countdowns
          are shown only when directly published by the operator.
        </div>
      </section>
    </div>
  );
}
