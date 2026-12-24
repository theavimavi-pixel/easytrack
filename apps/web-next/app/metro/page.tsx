import Link from 'next/link';
import { KOCHI } from '../../../../packages/metro/data/kochi.ts';
import MetroMap from '../components/MetroMap';

export const dynamic = 'force-dynamic';

export default function MetroIndexPage() {
  return (
    <section>
      <h1>{KOCHI.name}</h1>
      <p>
        Operator: <strong>{KOCHI.operator}</strong> | Station verification:{' '}
        <code>{KOCHI.verification.stations}</code> | Fare verification:{' '}
        <code>{KOCHI.verification.fares}</code>
      </p>
      <p style={{ marginTop: '0.5rem', fontSize: '0.9rem', opacity: 0.85 }}>
        Source: {KOCHI.source.licence} (retrieved {KOCHI.source.retrievedOn})
      </p>

      <div style={{ marginTop: '1rem' }}>
        <MetroMap networkName={KOCHI.name} stations={KOCHI.stations} />
      </div>

      <h2 style={{ marginTop: '1.5rem' }}>Sample Server-Rendered Route</h2>
      <p>
        <Link href="/metro/kochi/route?from=aluva&to=mg-road">
          View SSR Route: Aluva → M. G. Road
        </Link>
      </p>

      <h2 style={{ marginTop: '1.5rem' }}>Stations ({KOCHI.stations.length})</h2>
      <div className="etn-station-grid">
        {KOCHI.stations.map((st) => (
          <Link key={st.id} href={`/metro/${KOCHI.id}/${st.id}`} className="etn-station-card">
            <strong>{st.name}</strong>
            <div style={{ fontSize: '0.85rem', opacity: 0.8, marginTop: '0.2rem' }}>
              {st.lat !== null && st.lon !== null
                ? `${st.lat.toFixed(4)}, ${st.lon.toFixed(4)}`
                : 'Coordinates unavailable'}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
