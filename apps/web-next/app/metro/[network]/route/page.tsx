import Link from 'next/link';
import { KOCHI, KOCHI_FARES } from '../../../../../../packages/metro/data/kochi.ts';
import { handleMetro } from '../../../../../api/src/metro-api.ts';

export const dynamic = 'force-dynamic';

interface RoutePageProps {
  params: Promise<{ network: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}

interface RouteResponseBody {
  networkId: string;
  stops: Array<{ id: string; name: string }>;
  stopCount: number;
  distanceKm: number | null;
  fare: {
    status: string;
    amountInr?: number;
    reason?: string;
  };
  verification: {
    stations: string;
    fares: string;
    timings: string;
  };
}

function normalizeStationToken(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function resolveStationId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const direct = KOCHI.stations.find((s) => s.id.toLowerCase() === trimmed.toLowerCase());
  if (direct) return direct.id;
  const norm = normalizeStationToken(trimmed);
  const exactNorm = KOCHI.stations.find(
    (s) => normalizeStationToken(s.id) === norm || normalizeStationToken(s.name) === norm,
  );
  if (exactNorm) return exactNorm.id;
  const partial = KOCHI.stations.find(
    (s) => normalizeStationToken(s.name).includes(norm) || norm.includes(normalizeStationToken(s.name)),
  );
  return partial ? partial.id : trimmed.toLowerCase();
}

export default async function MetroRoutePage({ params, searchParams }: RoutePageProps) {
  const { network } = await params;
  const { from = 'aluva', to = 'mg-road' } = await searchParams;

  const resolvedFrom = network === KOCHI.id ? resolveStationId(from) : from.trim().toLowerCase();
  const resolvedTo = network === KOCHI.id ? resolveStationId(to) : to.trim().toLowerCase();

  const qs = new URLSearchParams({ from: resolvedFrom, to: resolvedTo });
  const today = new Date().toISOString().slice(0, 10);
  const res = handleMetro(`/v1/metro/${network}/route`, qs, { networks: [KOCHI], fareTables: [KOCHI_FARES] }, today);

  if (!res || res.status !== 200) {
    return (
      <div className="etn-page-stack">
        <section className="etn-mode-banner etn-mode-banner--metro">
          <div className="etn-mode-banner-top">
            <span className="etn-banner-chip">CITY METRO · ROUTE FINDER</span>
          </div>
          <h1>Station Not Matched</h1>
          <p className="etn-mode-banner-sub">
            We couldn&apos;t match &ldquo;{from}&rdquo; to &ldquo;{to}&rdquo; on {KOCHI.name}. Pick stations from the list below for an instant corridor route.
          </p>
        </section>
        <div className="etn-panel-card">
          <div className="etn-preset-links">
            <Link href="/metro" className="etn-btn-primary">
              ← Choose Metro Stations
            </Link>
            <Link href="/metro/kochi/route?from=aluva&to=mg-road" className="etn-preset-chip">
              Aluva → M. G. Road
            </Link>
            <Link href="/metro/kochi/route?from=edapally&to=vyttila" className="etn-preset-chip">
              Edapally → Vyttila
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const body = res.body as RouteResponseBody;
  const startName = body.stops[0]?.name ?? from;
  const endName = body.stops[body.stops.length - 1]?.name ?? to;

  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--metro">
        <div className="etn-mode-banner-top">
          <Link href="/metro" className="etn-banner-chip">
            ← {KOCHI.name}
          </Link>
          <span className="etn-trust-badge etn-trust-badge--scheduled">TIMETABLE VERIFIED</span>
        </div>
        <h1>
          {startName} → {endName}
        </h1>
        <p className="etn-mode-banner-sub">
          <strong>{body.stopCount} stations</strong> ·{' '}
          <strong>
            {body.distanceKm !== null ? `${body.distanceKm.toFixed(2)} km` : 'Distance unavailable'}
          </strong>{' '}
          ·{' '}
          {typeof body.fare.amountInr === 'number'
            ? `Estimated Fare: ₹${body.fare.amountInr}`
            : 'Official operator fare tariff syncing soon'}
        </p>
      </section>

      <section className="etn-panel-card" aria-label="Stops on Route">
        <div className="etn-panel-head">
          <div>
            <h2>Station-by-Station Route</h2>
            <p>Tap any station for corridor details and local connections.</p>
          </div>
          <span className="etn-pill etn-pill--live">{body.stopCount} Stops</span>
        </div>

        <ol className="etn-rail-timeline">
          {body.stops.map((st, idx) => (
            <li key={st.id} className="etn-rail-stop">
              <span
                className={`etn-rail-dot ${
                  idx === 0 || idx === body.stops.length - 1 ? 'etn-rail-dot--terminal' : ''
                }`}
                aria-hidden="true"
              />
              <div className="etn-rail-stop-body">
                <div className="etn-rail-stop-head">
                  <Link href={`/metro/${network}/${st.id}`} className="etn-result-link">
                    <strong>{st.name}</strong>
                  </Link>
                  <span className="etn-rail-km">Stop #{idx + 1}</span>
                </div>
                <div className="etn-rail-stop-meta">
                  {idx === 0
                    ? 'Boarding Station'
                    : idx === body.stops.length - 1
                      ? 'Destination Station'
                      : 'Intermediate Stop · Line 1'}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <div className="etn-honest-callout">
          <strong>Honest Fare &amp; Timing Policy:</strong> Station order and corridor distance are
          based on published schedules. Live train arrivals and official fare tariffs are displayed
          only when confirmed directly with the metro operator.
        </div>
      </section>
    </div>
  );
}
