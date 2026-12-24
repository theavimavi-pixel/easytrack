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

export default async function MetroRoutePage({ params, searchParams }: RoutePageProps) {
  const { network } = await params;
  const { from = 'aluva', to = 'mg-road' } = await searchParams;

  const qs = new URLSearchParams({ from, to });
  const today = new Date().toISOString().slice(0, 10);
  const res = handleMetro(`/v1/metro/${network}/route`, qs, { networks: [KOCHI], fareTables: [KOCHI_FARES] }, today);

  if (!res || res.status !== 200) {
    return (
      <section>
        <p>
          <Link href="/metro">← Back to Metro</Link>
        </p>
        <h1>Route not found</h1>
        <p>
          Could not compute route for network <code>{network}</code> from <code>{from}</code> to <code>{to}</code>.
        </p>
      </section>
    );
  }

  const body = res.body as RouteResponseBody;

  return (
    <section>
      <p>
        <Link href="/metro">← Back to {KOCHI.name}</Link>
      </p>
      <h1 style={{ marginTop: '0.5rem' }}>
        {body.stops[0]?.name ?? from} → {body.stops[body.stops.length - 1]?.name ?? to}
      </h1>
      <p>
        Stops: <strong>{body.stopCount}</strong> | Distance:{' '}
        <strong>{body.distanceKm !== null ? `${body.distanceKm.toFixed(2)} km` : 'Unavailable'}</strong>
      </p>
      <p style={{ marginTop: '0.5rem' }}>
        Fare status: <code>{body.fare.status}</code>
        {typeof body.fare.amountInr === 'number'
          ? ` — ₹${body.fare.amountInr}`
          : ' — Unverified fare withheld by policy until official GTFS/tariff import.'}
      </p>
      <p style={{ marginTop: '0.5rem', fontSize: '0.9rem', opacity: 0.85 }}>
        Verification — stations: <code>{body.verification.stations}</code>, fares:{' '}
        <code>{body.verification.fares}</code>, timings: <code>{body.verification.timings}</code>
      </p>

      <h2 style={{ marginTop: '1.25rem' }}>Stops on Route</h2>
      <ol style={{ marginTop: '0.5rem', paddingLeft: '1.5rem' }}>
        {body.stops.map((st) => (
          <li key={st.id} style={{ marginBottom: '0.35rem' }}>
            <Link href={`/metro/${network}/${st.id}`}>{st.name}</Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
