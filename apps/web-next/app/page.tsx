import Link from 'next/link';

const MODES = [
  {
    href: '/metro',
    cls: 'etn-mode-card--metro',
    pill: 'Active SSR',
    pillCls: 'etn-pill--live',
    title: 'Metro Journey Planner',
    desc: 'Station pages, route planner, schematic view and MapLibre vector tile policy for Indian metro networks.',
  },
  {
    href: '/rail',
    cls: 'etn-mode-card--rail',
    pill: 'Fixture Ready',
    pillCls: 'etn-pill--demo',
    title: 'Indian Railways',
    desc: 'Train search, trains between stations, and display-only running status with strict RailRadar licence gates.',
  },
  {
    href: '/live',
    cls: 'etn-mode-card--live',
    pill: 'Live Demo',
    pillCls: 'etn-pill--demo',
    title: 'Live Trust Tracker',
    desc: 'Simulated live corridor demonstrating freshness decay, stale downgrades, and DATA_UNAVAILABLE hiding.',
  },
  {
    href: '/status',
    cls: 'etn-mode-card--flight',
    pill: 'Licence-Gated',
    pillCls: 'etn-pill--gated',
    title: 'Flights (AeroAPI)',
    desc: 'FlightAware AeroAPI Standard behind a hard 1,000/month cap. Non-commercial OpenSky stays permanently blocked.',
  },
  {
    href: '/status',
    cls: 'etn-mode-card--bus',
    pill: 'Licence-Gated',
    pillCls: 'etn-pill--gated',
    title: 'City Buses (GTFS-RT)',
    desc: 'Delhi Open Transit Data GTFS-Realtime vehicle feed tagged OPERATOR_REPORTED with display-only compliance.',
  },
  {
    href: '/status',
    cls: 'etn-mode-card--logistics',
    pill: 'Consent-Gated',
    pillCls: 'etn-pill--gated',
    title: 'AIS-140 Logistics',
    desc: 'Verified live GPS fleet telemetry requiring explicit, unrevoked owner consent under India DPDP rules.',
  },
] as const;

const TRUST_LABELS = [
  { id: 'VERIFIED_LIVE_GPS', live: true, note: 'Direct verified GPS telemetry within freshness limit.' },
  { id: 'OFFICIAL_API', live: true, note: 'Official operator API feed within freshness limit.' },
  { id: 'OPERATOR_REPORTED', live: true, note: 'Reported by operator dispatch; freshness enforced.' },
  { id: 'THIRD_PARTY_CROWDSOURCED', live: true, note: 'Third-party or crowdsourced signal; never upgraded to official.' },
  { id: 'SCHEDULED', live: false, note: 'Timetable-derived only. Never shown as live.' },
  { id: 'PREDICTED', live: false, note: 'Modelled AI/ETA estimate. Never shown as live.' },
  { id: 'DATA_UNAVAILABLE', live: false, note: 'Too old or unavailable; no position shown.' },
] as const;

export default function HomePage() {
  return (
    <div>
      <section className="etn-hero">
        <p className="etn-eyebrow">India Mobility Intelligence Platform</p>
        <h1>EasyTrackNow Command Dashboard</h1>
        <p className="etn-hero-sub">
          Unified transport intelligence across Metro, Railways, Flights, Buses, and Logistics — where every
          position and arrival time proves its source and trust level.
        </p>
        <div className="etn-hero-actions">
          <Link href="/metro" className="etn-cta-primary">
            Open Metro Planner
          </Link>
          <Link href="/rail" className="etn-cta-secondary">
            Explore Railways
          </Link>
          <Link href="/status" className="etn-cta-secondary">
            Provider Health &amp; Quotas
          </Link>
        </div>
        <div className="etn-kpi-grid">
          <div className="etn-kpi-tile">
            <span className="etn-kpi-val">5 Modes</span>
            <span className="etn-kpi-lbl">Metro, Rail, Flights, Buses, Logistics</span>
          </div>
          <div className="etn-kpi-tile">
            <span className="etn-kpi-val">7 Labels</span>
            <span className="etn-kpi-lbl">Enforced Trust Contract</span>
          </div>
          <div className="etn-kpi-tile">
            <span className="etn-kpi-val">100% Gated</span>
            <span className="etn-kpi-lbl">Zero unconfirmed data calls</span>
          </div>
          <div className="etn-kpi-tile">
            <span className="etn-kpi-val">DPDP Ready</span>
            <span className="etn-kpi-lbl">On-device privacy by default</span>
          </div>
        </div>
      </section>

      <h2 className="etn-section-title">Transport Modules</h2>
      <p className="etn-section-sub">Fast, colour-coded access to every mode and operational view.</p>
      <div className="etn-mode-grid">
        {MODES.map((m) => (
          <Link key={m.title} href={m.href} className={`etn-mode-card ${m.cls}`}>
            <span className={`etn-pill ${m.pillCls}`}>{m.pill}</span>
            <h3>{m.title}</h3>
            <p>{m.desc}</p>
          </Link>
        ))}
      </div>

      <h2 className="etn-section-title">Trust Contract (7 Labels)</h2>
      <p className="etn-section-sub">Every position or arrival time carries an explicit source badge.</p>
      <ul className="etn-trust-grid">
        {TRUST_LABELS.map((item) => (
          <li key={item.id} className="etn-trust-card">
            <span className={`etn-trust-badge ${item.live ? 'etn-trust-badge--live' : 'etn-trust-badge--static'}`}>
              {item.id}
            </span>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.25rem' }}>
              {item.live ? 'Live claim allowed (when fresh)' : 'Never shown as live'}
            </div>
            <div style={{ fontSize: '0.86rem', color: '#475569', lineHeight: 1.45 }}>{item.note}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
