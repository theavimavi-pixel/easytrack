import Link from 'next/link';
import { SmartSearchBar } from './components/SmartSearchBar';

const MODES = [
  {
    href: '/metro',
    cls: 'etn-mode-card--metro',
    pill: 'Active SSR',
    pillCls: 'etn-pill--live',
    title: 'Metro Journey Planner',
    desc: 'Station pages, interchange route planner, schematic view and compliant MapLibre vector tile policy.',
    action: 'Plan Metro Route →',
  },
  {
    href: '/rail',
    cls: 'etn-mode-card--rail',
    pill: 'Fixture Ready',
    pillCls: 'etn-pill--demo',
    title: 'Railways & Running Status',
    desc: 'Train search, trains between stations, and display-only running status behind strict RailRadar licence gates.',
    action: 'Search Trains →',
  },
  {
    href: '/live',
    cls: 'etn-mode-card--live',
    pill: 'Live Demo',
    pillCls: 'etn-pill--demo',
    title: 'Live Trust Tracker',
    desc: 'Interactive live corridor proving freshness decay, automatic stale downgrades, and DATA_UNAVAILABLE hiding.',
    action: 'Open Live Map →',
  },
  {
    href: '/status',
    cls: 'etn-mode-card--flight',
    pill: 'Licence-Gated',
    pillCls: 'etn-pill--gated',
    title: 'Global Flights (AeroAPI)',
    desc: 'FlightAware AeroAPI Standard behind a hard 1,000/month budget cap. Non-commercial feeds stay blocked.',
    action: 'Inspect Quota →',
  },
  {
    href: '/status',
    cls: 'etn-mode-card--bus',
    pill: 'Licence-Gated',
    pillCls: 'etn-pill--gated',
    title: 'City Buses (GTFS-RT)',
    desc: 'Open Transit Data GTFS-Realtime vehicle feed tagged OPERATOR_REPORTED with display-only compliance.',
    action: 'View Feed Status →',
  },
  {
    href: '/status',
    cls: 'etn-mode-card--logistics',
    pill: 'Consent-Gated',
    pillCls: 'etn-pill--gated',
    title: 'AIS-140 Fleet & Logistics',
    desc: 'Verified live GPS fleet telemetry requiring explicit, unrevoked owner consent under DPDP privacy rules.',
    action: 'Check Consent Gate →',
  },
] as const;

const TRUST_LABELS = [
  {
    id: 'VERIFIED_LIVE_GPS',
    cls: 'etn-trust-badge--gps',
    live: true,
    note: 'Direct verified GPS telemetry within freshness limit.',
  },
  {
    id: 'OFFICIAL_API',
    cls: 'etn-trust-badge--official',
    live: true,
    note: 'Authorised operator API feed within freshness limit.',
  },
  {
    id: 'OPERATOR_REPORTED',
    cls: 'etn-trust-badge--operator',
    live: true,
    note: 'Reported by operator dispatch; freshness enforced.',
  },
  {
    id: 'THIRD_PARTY_CROWDSOURCED',
    cls: 'etn-trust-badge--crowd',
    live: true,
    note: 'Third-party or crowdsourced signal; never upgraded to official.',
  },
  {
    id: 'SCHEDULED',
    cls: 'etn-trust-badge--scheduled',
    live: false,
    note: 'Timetable-derived only. Never shown as live.',
  },
  {
    id: 'PREDICTED',
    cls: 'etn-trust-badge--predicted',
    live: false,
    note: 'Modelled AI/ETA estimate. Never shown as live.',
  },
  {
    id: 'DATA_UNAVAILABLE',
    cls: 'etn-trust-badge--unavailable',
    live: false,
    note: 'Too old or unverified; no position is displayed.',
  },
] as const;

export default function HomePage() {
  return (
    <div>
      <section className="etn-hero">
        <div className="etn-hero-top">
          <p className="etn-eyebrow">ANYTIME · ANYWHERE</p>
          <span className="etn-hero-status">7-Label Trust Contract Active</span>
        </div>
        <h1>Track Anything. Anytime. Anywhere.</h1>
        <p className="etn-hero-sub">
          Global multimodal tracking across Metro, Railways, Flights, Buses, and Logistics — where
          every position and arrival time proves its exact source and freshness.
        </p>

        <SmartSearchBar />

        <div className="etn-kpi-grid">
          <div className="etn-kpi-tile">
            <span className="etn-kpi-val">5 Modes</span>
            <span className="etn-kpi-lbl">Metro, Rail, Flights, Buses, Logistics</span>
          </div>
          <div className="etn-kpi-tile">
            <span className="etn-kpi-val">7 Trust Labels</span>
            <span className="etn-kpi-lbl">Source &amp; freshness verified</span>
          </div>
          <div className="etn-kpi-tile">
            <span className="etn-kpi-val">100% Gated</span>
            <span className="etn-kpi-lbl">Zero unconfirmed API calls</span>
          </div>
          <div className="etn-kpi-tile">
            <span className="etn-kpi-val">DPDP Ready</span>
            <span className="etn-kpi-lbl">On-device privacy by default</span>
          </div>
        </div>
      </section>

      <section className="etn-section">
        <div className="etn-section-head">
          <div>
            <h2 className="etn-section-title">Transport Command Modules</h2>
            <p className="etn-section-sub">
              Colour-coded, licence-honest access to every travel and tracking mode.
            </p>
          </div>
          <Link href="/status" className="etn-section-link">
            View Provider Health →
          </Link>
        </div>

        <div className="etn-mode-grid">
          {MODES.map((m) => (
            <Link key={m.title} href={m.href} className={`etn-mode-card ${m.cls}`}>
              <span className={`etn-pill ${m.pillCls}`}>{m.pill}</span>
              <h3>{m.title}</h3>
              <p>{m.desc}</p>
              <span className="etn-mode-action">{m.action}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="etn-section">
        <h2 className="etn-section-title">The Trust Contract (7 Honest Labels)</h2>
        <p className="etn-section-sub">
          Unlike black-box trackers, EasyTrackNow never disguises a timetable or AI guess as live GPS.
        </p>
        <ul className="etn-trust-grid">
          {TRUST_LABELS.map((item) => (
            <li key={item.id} className="etn-trust-card">
              <span className={`etn-trust-badge ${item.cls}`}>{item.id}</span>
              <div className="etn-trust-rule">
                {item.live ? 'Live claim allowed (when fresh)' : 'Never shown as live'}
              </div>
              <div className="etn-trust-note">{item.note}</div>
            </li>
          ))}
        </ul>
      </section>

      <section className="etn-promise-band" aria-label="Zero Dark Patterns Promise">
        <div>
          <span className="etn-promise-eyebrow">Our Global Standard</span>
          <h2>Zero Dark Patterns. Total Price &amp; Data Honesty.</h2>
          <p>
            No pop-up ads, no fake countdown timers, no pre-ticked insurance boxes, and no hidden
            background location tracking. When ticketing activates, you see total price upfront.
          </p>
        </div>
        <div className="etn-promise-actions">
          <Link href="/account" className="etn-promise-btn">
            Privacy &amp; Consent Controls
          </Link>
        </div>
      </section>
    </div>
  );
}
