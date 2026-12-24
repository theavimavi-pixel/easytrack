'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const DRAWER_LINKS = [
  { href: '/', label: 'Explore Home', sub: 'Search & popular corridors' },
  { href: '/trip-planner', label: 'Trip Planner', sub: 'Day-by-day itinerary & booking hub' },
  { href: '/flights', label: 'Global Flights', sub: 'Compare airfares via verified partners' },
  { href: '/rail', label: 'Railways & Trains', sub: 'Train search, stops & IRCTC partners' },
  { href: '/buses', label: 'Buses & Coaches', sub: 'Intercity sleeper, Volvo & city buses' },
  { href: '/metro', label: 'City Metro', sub: 'Fastest routes, stations & QR tickets' },
  { href: '/hotels', label: 'Hotels & Stays', sub: 'Global stays & on-device shortlist' },
  { href: '/vacations', label: 'Vacation Packages', sub: 'Curated flight + hotel holidays' },
  { href: '/live', label: 'Live Corridor Map', sub: 'Honest GPS vs. timetable status' },
  { href: '/account', label: 'My Account & Saved Trips', sub: 'Private on-device storage & export' },
] as const;

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() || '/';

  return (
    <div className="etn-mmenu-wrap">
      <button
        type="button"
        className="etn-mmenu-trigger"
        aria-expanded={open}
        aria-controls="etn-mobile-drawer"
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
          </svg>
        )}
        <span>{open ? 'Close' : 'Menu'}</span>
      </button>

      {open && (
        <div
          id="etn-mobile-drawer"
          className="etn-mmenu-drawer"
          role="dialog"
          aria-label="EasyTrackNow menu"
        >
          <div className="etn-mmenu-list">
            {DRAWER_LINKS.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`etn-mmenu-link ${isActive ? 'etn-mmenu-link--active' : ''}`}
                  onClick={() => setOpen(false)}
                >
                  <strong>{item.label}</strong>
                  <span>{item.sub}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
