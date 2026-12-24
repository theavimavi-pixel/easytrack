import Link from 'next/link';

const TRUST_LABELS = [
  { id: 'VERIFIED_LIVE_GPS', live: true, note: 'Direct verified GPS telemetry within freshness limit.' },
  { id: 'OFFICIAL_API', live: true, note: 'Official operator API feed within freshness limit.' },
  { id: 'OPERATOR_REPORTED', live: true, note: 'Reported by operator dispatch; freshness enforced.' },
  { id: 'THIRD_PARTY_CROWDSOURCED', live: true, note: 'Third-party or crowdsourced signal; never upgraded to official.' },
  { id: 'SCHEDULED', live: false, note: 'Timetable-derived only. Never shown as live.' },
  { id: 'PREDICTED', live: false, note: 'Modelled estimate. Never shown as live.' },
  { id: 'DATA_UNAVAILABLE', live: false, note: 'Too old or unavailable; no position shown.' },
] as const;

export default function HomePage() {
  return (
    <section>
      <h1>EasyTrackNow</h1>
      <p>
        India-first transport information where every position or time shows how far it can be trusted.
      </p>
      <p style={{ marginTop: '0.75rem' }}>
        <Link href="/metro">Explore Metro (SSR Station &amp; Route Pages + MapLibre)</Link>
      </p>

      <h2 style={{ marginTop: '1.5rem' }}>Trust Contract (7 Labels)</h2>
      <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '0.6rem', marginTop: '0.75rem' }}>
        {TRUST_LABELS.map((item) => (
          <li
            key={item.id}
            style={{
              padding: '0.75rem 1rem',
              border: '1px solid var(--border, #d6d9e0)',
              borderRadius: '8px',
            }}
          >
            <strong>{item.id}</strong> — {item.live ? 'Live claim allowed (when fresh)' : 'Never shown as live'}
            <div style={{ fontSize: '0.92rem', opacity: 0.85, marginTop: '0.25rem' }}>{item.note}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
