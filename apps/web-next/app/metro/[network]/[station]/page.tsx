import Link from 'next/link';
import { notFound } from 'next/navigation';
import { KOCHI } from '../../../../../../packages/metro/data/kochi.ts';

export const dynamic = 'force-dynamic';

interface StationPageProps {
  params: Promise<{ network: string; station: string }>;
}

export default async function StationPage({ params }: StationPageProps) {
  const { network, station } = await params;
  if (network !== KOCHI.id) notFound();

  const st = KOCHI.stations.find((s) => s.id === station);
  if (!st) notFound();

  const line = KOCHI.lines.find((l) => l.stationIds.includes(st.id));
  const idx = line ? line.stationIds.indexOf(st.id) : -1;
  const prevId = line && idx > 0 ? line.stationIds[idx - 1] : null;
  const nextId = line && idx >= 0 && idx < line.stationIds.length - 1 ? line.stationIds[idx + 1] : null;
  const prevStation = prevId ? KOCHI.stations.find((s) => s.id === prevId) : null;
  const nextStation = nextId ? KOCHI.stations.find((s) => s.id === nextId) : null;

  return (
    <section>
      <p>
        <Link href="/metro">← Back to {KOCHI.name}</Link>
      </p>
      <h1 style={{ marginTop: '0.5rem' }}>{st.name}</h1>
      <p>
        Network: <strong>{KOCHI.name}</strong> ({KOCHI.operator})
      </p>
      {line && (
        <p style={{ marginTop: '0.4rem' }}>
          Line: <strong>{line.name}</strong> (Stop {idx + 1} of {line.stationIds.length})
        </p>
      )}
      {st.aliases && st.aliases.length > 0 && (
        <p style={{ marginTop: '0.4rem' }}>Also known as: {st.aliases.join(', ')}</p>
      )}
      <p style={{ marginTop: '0.4rem' }}>
        Coordinates:{' '}
        {st.lat !== null && st.lon !== null ? `${st.lat}, ${st.lon}` : 'Not published in current dataset'}
      </p>
      <p style={{ marginTop: '0.6rem', fontSize: '0.9rem', opacity: 0.85 }}>
        Data verification: <code>{KOCHI.verification.stations}</code> | Timings:{' '}
        <code>{KOCHI.verification.timings}</code> (never shown as live)
      </p>

      <div style={{ display: 'flex', gap: '1rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
        {prevStation && (
          <Link href={`/metro/${KOCHI.id}/${prevStation.id}`}>← Previous: {prevStation.name}</Link>
        )}
        {nextStation && (
          <Link href={`/metro/${KOCHI.id}/${nextStation.id}`}>Next: {nextStation.name} →</Link>
        )}
      </div>

      {st.id !== 'mg-road' && (
        <p style={{ marginTop: '1rem' }}>
          <Link href={`/metro/${KOCHI.id}/route?from=${st.id}&to=mg-road`}>
            Plan SSR Route from {st.name} to M. G. Road →
          </Link>
        </p>
      )}
    </section>
  );
}
