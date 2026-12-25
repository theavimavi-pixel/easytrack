import Link from 'next/link';
import { SmartSearchBar } from './components/SmartSearchBar';
import { HomeActiveTripWidget } from './components/HomeActiveTripWidget';

const TRAVEL_MODES = [
  {
    href: '/trip-planner',
    cls: 'etn-mode-card--live',
    badge: 'Plan & Book',
    badgeCls: 'etn-pill--live',
    title: 'Smart Trip Planner',
    desc: 'Build day-by-day itineraries with transport, stays, and official partner booking links in one place.',
    cta: 'Start Planning →',
  },
  {
    href: '/hotels',
    cls: 'etn-mode-card--flight',
    badge: 'Partner Booking',
    badgeCls: 'etn-pill--live',
    title: 'Hotels & Stays',
    desc: 'Compare global hotels, resorts, and flexible stays across verified booking partners with zero markup.',
    cta: 'Browse Hotels →',
  },
  {
    href: '/vacations',
    cls: 'etn-mode-card--bus',
    badge: 'Partner Booking',
    badgeCls: 'etn-pill--live',
    title: 'Vacation Packages',
    desc: 'Explore curated flight + hotel holiday packages, weekend getaways, and guided local experiences.',
    cta: 'Explore Vacations →',
  },
  {
    href: '/metro',
    cls: 'etn-mode-card--metro',
    badge: 'Routes & Tickets',
    badgeCls: 'etn-pill--live',
    title: 'City Metro',
    desc: 'Plan fastest metro routes, station stops, and interchanges, plus jump to official QR ticket portals.',
    cta: 'Plan Metro Trip →',
  },
  {
    href: '/rail',
    cls: 'etn-mode-card--rail',
    badge: 'Schedules & Booking',
    badgeCls: 'etn-pill--demo',
    title: 'Railways & Trains',
    desc: 'Search trains by number or route, inspect stop timelines, and book via authorised IRCTC partners.',
    cta: 'Search Trains →',
  },
  {
    href: '/flights',
    cls: 'etn-mode-card--logistics',
    badge: 'Flights & Buses',
    badgeCls: 'etn-pill--live',
    title: 'Global Flights',
    desc: 'Compare domestic and international airfares via official partners with airport metro transit links.',
    cta: 'Search Flights →',
  },
  {
    href: '/buses',
    cls: 'etn-mode-card--metro',
    badge: 'Intercity & City',
    badgeCls: 'etn-pill--live',
    title: 'Buses & Coaches',
    desc: 'Book AC sleeper, Volvo, and state RTC buses via verified partners, plus check city bus corridors.',
    cta: 'Search Buses →',
  },
] as const;

const POPULAR_JOURNEYS = [
  {
    title: 'New Delhi → IGI Airport (T3)',
    mode: 'Delhi Metro · Official DMRC GTFS',
    meta: '262 stations · 14 corridors & interchanges',
    badge: 'Operator GTFS',
    badgeCls: 'etn-trust-badge--official',
    href: '/metro/delhi/route?from=49&to=154',
  },
  {
    title: 'Delhi → Goa · 4-Day Getaway',
    mode: 'Flights · Hotels · Vacation Plan',
    meta: 'Trip checklist + verified booking partners',
    badge: 'Trip Planner',
    badgeCls: 'etn-trust-badge--official',
    href: '/trip-planner?from=Delhi&to=Goa&tab=flights',
  },
  {
    title: 'Aluva → M. G. Road',
    mode: 'Kochi Metro · Line 1',
    meta: '14 stops · Official INR fare matrix',
    badge: 'Timetable Verified',
    badgeCls: 'etn-trust-badge--scheduled',
    href: '/metro/kochi/route?from=ALVA&to=MGRD',
  },
  {
    title: 'Mumbai Central → New Delhi',
    mode: '12951 Mumbai Rajdhani Express',
    meta: '1,384 km · Stop timeline & official booking',
    badge: 'Schedule Ready',
    badgeCls: 'etn-trust-badge--gps',
    href: '/rail?train=12951',
  },
] as const;

export default function HomePage() {
  return (
    <div>
      <section className="etn-hero etn-hero--consumer">
        <div className="etn-hero-top">
          <p className="etn-eyebrow">ANYTIME · ANYWHERE</p>
          <span className="etn-hero-status">● Plan · Book · Track</span>
        </div>
        <h1>Plan, Book &amp; Track. Anytime. Anywhere.</h1>
        <p className="etn-hero-sub">
          Your all-in-one travel companion for Flights, Trains, Buses, Metro, Hotels, and
          Vacations — with verified partner booking and honest live tracking.
        </p>

        <SmartSearchBar />
        <HomeActiveTripWidget />

        <div className="etn-trust-strip">
          <span>✓ Verified partner booking with zero hidden fees</span>
          <span>✓ Real live GPS vs. timetable clearly marked</span>
          <span>✓ Save trips privately without creating an account</span>
        </div>
      </section>

      <section className="etn-section">
        <div className="etn-section-head">
          <div>
            <h2 className="etn-section-title">Popular Trips &amp; Active Corridors</h2>
            <p className="etn-section-sub">
              Start a multi-day trip plan or jump directly into live metro and rail routes.
            </p>
          </div>
          <Link href="/trip-planner" className="etn-section-link">
            Open Trip Planner →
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

      <section className="etn-section etn-desktop-only-section">
        <div className="etn-section-head">
          <div>
            <h2 className="etn-section-title">Everything You Need for Every Journey</h2>
            <p className="etn-section-sub">
              From daily city metro rides to international vacations — plan, book, and track in one app.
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
          Designed like the world&apos;s best travel apps — fast, transparent, and built for real travelers.
        </p>
        <div className="etn-benefits-grid">
          <div className="etn-benefit-card">
            <span className="etn-benefit-icon" aria-hidden="true">✈</span>
            <h3>Verified Partner Booking</h3>
            <p>
              Book Flights, Trains, Buses, Metro, Hotels, and Vacations directly through trusted
              official portals — with direct in-app UPI checkout rolling out next.
            </p>
            <Link href="/trip-planner" className="etn-benefit-link">
              Open booking hub →
            </Link>
          </div>

          <div className="etn-benefit-card">
            <span className="etn-benefit-icon" aria-hidden="true">●</span>
            <h3>Honest Live Tracking</h3>
            <p>
              We clearly label whether an arrival is Live GPS, Official Feed, or Timetable — and
              hide outdated positions instead of guessing.
            </p>
            <Link href="/live" className="etn-benefit-link">
              Open live radar →
            </Link>
          </div>

          <div className="etn-benefit-card">
            <span className="etn-benefit-icon" aria-hidden="true">◎</span>
            <h3>Privacy Built In</h3>
            <p>
              Plan trips and search routes without signing up. Your location is never tracked in
              the background, and saved itineraries stay private on your device.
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
