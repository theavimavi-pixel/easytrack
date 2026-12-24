import Link from 'next/link';
import { SmartSearchBar } from './components/SmartSearchBar';

const TRAVEL_MODES = [
  {
    href: '/metro',
    cls: 'etn-mode-card--metro',
    badge: 'Available Now',
    badgeCls: 'etn-pill--live',
    title: 'City Metro',
    desc: 'Find fastest routes, station stops, and interchange connections with clear map views.',
    cta: 'Plan Metro Trip →',
  },
  {
    href: '/rail',
    cls: 'etn-mode-card--rail',
    badge: 'Search & Schedules',
    badgeCls: 'etn-pill--demo',
    title: 'Railways',
    desc: 'Search trains by number or route, inspect stop-by-stop timelines, and check running status.',
    cta: 'Search Trains →',
  },
  {
    href: '/live',
    cls: 'etn-mode-card--live',
    badge: 'Interactive Radar',
    badgeCls: 'etn-pill--demo',
    title: 'Live Tracking Map',
    desc: 'Watch real-time vehicle movement on a clean corridor radar with instant freshness badges.',
    cta: 'Open Live Map →',
  },
  {
    href: '/status',
    cls: 'etn-mode-card--flight',
    badge: 'Expanding Soon',
    badgeCls: 'etn-pill--gated',
    title: 'Global Flights',
    desc: 'Real-time departure boards, arrival status, and flight tracking across global routes.',
    cta: 'View Rollout Status →',
  },
  {
    href: '/status',
    cls: 'etn-mode-card--bus',
    badge: 'Expanding Soon',
    badgeCls: 'etn-pill--gated',
    title: 'City & Intercity Buses',
    desc: 'Live city bus locations and stop ETAs designed for daily commuters.',
    cta: 'View Rollout Status →',
  },
  {
    href: '/status',
    cls: 'etn-mode-card--logistics',
    badge: 'Business & Fleet',
    badgeCls: 'etn-pill--gated',
    title: 'Cargo & Fleet Tracking',
    desc: 'Verified GPS tracking for commercial shipments and enterprise logistics partners.',
    cta: 'Explore Fleet Status →',
  },
] as const;

const POPULAR_JOURNEYS = [
  {
    title: 'Aluva → M. G. Road',
    mode: 'Kochi Metro · Line 1',
    meta: '14 stops · Direct corridor',
    badge: 'Timetable Verified',
    badgeCls: 'etn-trust-badge--scheduled',
    href: '/metro/kochi/route?from=aluva&to=mg-road',
  },
  {
    title: 'Mumbai Central → New Delhi',
    mode: '12951 Mumbai Rajdhani Express',
    meta: '1,384 km · Major corridor',
    badge: 'Schedule Ready',
    badgeCls: 'etn-trust-badge--official',
    href: '/rail?train=12951',
  },
  {
    title: 'Live Corridor Radar Demo',
    mode: 'Multi-Mode Live Tracking',
    meta: 'GPS · Official Feed · Freshness Decay',
    badge: '● Live Demo',
    badgeCls: 'etn-trust-badge--gps',
    href: '/live',
  },
] as const;

export default function HomePage() {
  return (
    <div>
      <section className="etn-hero etn-hero--consumer">
        <div className="etn-hero-top">
          <p className="etn-eyebrow">ANYTIME · ANYWHERE</p>
          <span className="etn-hero-status">● Verified Live Accuracy</span>
        </div>
        <h1>Track Anything. Anytime. Anywhere.</h1>
        <p className="etn-hero-sub">
          Plan your journey and track Metro, Trains, Flights, Buses, and Shipments in one calm,
          fast app — with honest live status on every arrival.
        </p>

        <SmartSearchBar />

        <div className="etn-trust-strip">
          <span>✓ Real live GPS vs. timetable clearly marked</span>
          <span>✓ Zero pop-up ads or fake urgency</span>
          <span>✓ No account needed to search</span>
        </div>
      </section>

      <section className="etn-section">
        <div className="etn-section-head">
          <div>
            <h2 className="etn-section-title">Popular Routes &amp; Live Tracking</h2>
            <p className="etn-section-sub">Jump straight into active corridors and live tracking views.</p>
          </div>
          <Link href="/live" className="etn-section-link">
            Open Live Map →
          </Link>
        </div>

        <div className="etn-popular-grid">
          {POPULAR_JOURNEYS.map((j) => (
            <Link key={j.title} href={j.href} className="etn-journey-card">
              <div className="etn-journey-top">
                <span className={`etn-trust-badge ${j.badgeCls}`}>{j.badge}</span>
                <span className="etn-journey-arrow">→</span>
              </div>
              <h3>{j.title}</h3>
              <p className="etn-journey-mode">{j.mode}</p>
              <div className="etn-journey-meta">{j.meta}</div>
            </Link>
          ))}
        </div>
      </section>

      <section className="etn-section">
        <div className="etn-section-head">
          <div>
            <h2 className="etn-section-title">Explore All Transport Modes</h2>
            <p className="etn-section-sub">
              One unified platform for daily city commutes, intercity travel, and live shipments.
            </p>
          </div>
        </div>

        <div className="etn-mode-grid">
          {TRAVEL_MODES.map((m) => (
            <Link key={m.title} href={m.href} className={`etn-mode-card ${m.cls}`}>
              <span className={`etn-pill ${m.badgeCls}`}>{m.badge}</span>
              <h3>{m.title}</h3>
              <p>{m.desc}</p>
              <span className="etn-mode-action">{m.cta}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="etn-section">
        <h2 className="etn-section-title">Why Travelers Choose EasyTrackNow</h2>
        <p className="etn-section-sub">
          Built for clarity, speed, and complete honesty — never clutter or guesswork.
        </p>
        <div className="etn-benefits-grid">
          <div className="etn-benefit-card">
            <span className="etn-benefit-icon" aria-hidden="true">●</span>
            <h3>Honest Live Status</h3>
            <p>
              We clearly label whether an arrival is Live GPS, Official Feed, or Timetable — and
              hide outdated positions instead of guessing.
            </p>
            <Link href="/live" className="etn-benefit-link">
              See how accuracy works →
            </Link>
          </div>

          <div className="etn-benefit-card">
            <span className="etn-benefit-icon" aria-hidden="true">✓</span>
            <h3>Zero Dark Patterns</h3>
            <p>
              No annoying pop-ups, no fake countdown timers, and no pre-ticked add-ons. Just fast
              routes and transparent information.
            </p>
            <Link href="/status" className="etn-benefit-link">
              View platform status →
            </Link>
          </div>

          <div className="etn-benefit-card">
            <span className="etn-benefit-icon" aria-hidden="true">◎</span>
            <h3>Privacy Built In</h3>
            <p>
              Search routes without signing up. Your location is never tracked in the background,
              and saved trips stay private on your device.
            </p>
            <Link href="/account" className="etn-benefit-link">
              Manage your preferences →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
