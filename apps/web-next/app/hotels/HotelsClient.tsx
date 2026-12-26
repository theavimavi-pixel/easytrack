'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getPartnerBookingOptions } from '../../../../packages/booking/src/partners';
import { QuickDatePills } from '../components/QuickDatePills';

type StayCategory = 'All' | 'City Hotels' | 'Beach Resorts' | 'Heritage' | 'Apartments';

interface StayDestination {
  id: string;
  city: string;
  region: string;
  category: Exclude<StayCategory, 'All'>;
  bestArea: string;
  transitTip: string;
  highlights: string;
}

const STAY_DESTINATIONS: readonly StayDestination[] = [
  {
    id: 'goa',
    city: 'Goa',
    region: 'India · Coastal',
    category: 'Beach Resorts',
    bestArea: 'Candolim, Benaulim & Panaji',
    transitTip: 'Easy access from Mopa (GOX) & Dabolim (GOI) airports',
    highlights: 'Beachfront resorts, boutique villas & sunset promenades',
  },
  {
    id: 'kochi',
    city: 'Kochi',
    region: 'India · Kerala',
    category: 'City Hotels',
    bestArea: 'Fort Kochi, Marine Drive & Edappally',
    transitTip: 'Connected directly via Kochi Metro Line 1 & Water Metro',
    highlights: 'Harbour views, heritage bungalows & metro-connected stays',
  },
  {
    id: 'jaipur',
    city: 'Jaipur',
    region: 'India · Rajasthan',
    category: 'Heritage',
    bestArea: 'C-Scheme, Bani Park & Amer Road',
    transitTip: 'Direct trains from Delhi & Jaipur Metro Pink Line',
    highlights: 'Restored havelis, palace stays & rooftop dining',
  },
  {
    id: 'new-delhi',
    city: 'New Delhi',
    region: 'India · Capital',
    category: 'City Hotels',
    bestArea: 'Connaught Place, Aerocity & Chanakyapuri',
    transitTip: 'Airport Express Line connects IGI Terminal 3 in ~20 mins',
    highlights: 'Business hotels, transit stays & central metro access',
  },
  {
    id: 'dubai',
    city: 'Dubai',
    region: 'UAE · International',
    category: 'Apartments',
    bestArea: 'Downtown Dubai, Marina & Business Bay',
    transitTip: 'Dubai Metro Red Line links DXB Airport to Downtown',
    highlights: 'Serviced apartments, skyline hotels & family resorts',
  },
  {
    id: 'singapore',
    city: 'Singapore',
    region: 'Singapore · International',
    category: 'City Hotels',
    bestArea: 'Marina Bay, Bugis & Orchard Road',
    transitTip: 'Changi Airport MRT connects to city centre in ~30 mins',
    highlights: 'Smart city hotels, transit-first neighborhoods & waterfront stays',
  },
];

const CATEGORIES: readonly StayCategory[] = [
  'All',
  'City Hotels',
  'Beach Resorts',
  'Heritage',
  'Apartments',
];

const SHORTLIST_KEY = 'etn_hotel_shortlist_v1';
const STAY_CHECKLIST_KEY = 'etn_hotel_checklist_v1';

const STAY_CHECKLIST_ITEMS = [
  { id: 'id-proof', label: 'Govt Photo ID / Passport ready for all guests' },
  { id: 'voucher', label: 'Booking confirmation voucher & GST invoice details saved' },
  { id: 'checkin-window', label: 'Check-in / early-arrival window confirmed with property' },
  { id: 'transfer', label: 'Airport or railway station transfer route checked' },
  { id: 'wifi-work', label: 'Wi-Fi speed & breakfast inclusion verified' },
  { id: 'offline-pin', label: 'Hotel address & emergency contact saved offline' },
] as const;

export function HotelsClient() {
  const searchParams = useSearchParams();
  const [city, setCity] = useState(searchParams.get('to') ?? 'Goa');
  const [checkIn, setCheckIn] = useState(searchParams.get('date') ?? '');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(Number(searchParams.get('guests') ?? '2') || 2);
  const [category, setCategory] = useState<StayCategory>('All');
  const [shortlist, setShortlist] = useState<string[]>([]);
  const [checkedStayItems, setCheckedStayItems] = useState<string[]>([]);

  useEffect(() => {
    const t = searchParams.get('to');
    const d = searchParams.get('date');
    const g = searchParams.get('guests');
    if (t) setCity(t);
    if (d) setCheckIn(d);
    if (g && Number(g) > 0) setGuests(Number(g));
  }, [searchParams]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SHORTLIST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) setShortlist(parsed);
      }
      const rawCheck = window.localStorage.getItem(STAY_CHECKLIST_KEY);
      if (rawCheck) {
        const parsedCheck = JSON.parse(rawCheck) as string[];
        if (Array.isArray(parsedCheck)) setCheckedStayItems(parsedCheck);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function toggleStayCheck(id: string) {
    const next = checkedStayItems.includes(id)
      ? checkedStayItems.filter((x) => x !== id)
      : [...checkedStayItems, id];
    setCheckedStayItems(next);
    try {
      window.localStorage.setItem(STAY_CHECKLIST_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function resetStayChecklist() {
    setCheckedStayItems([]);
    try {
      window.localStorage.removeItem(STAY_CHECKLIST_KEY);
    } catch {
      // ignore
    }
  }

  const filteredDestinations = useMemo(
    () =>
      category === 'All'
        ? STAY_DESTINATIONS
        : STAY_DESTINATIONS.filter((d) => d.category === category),
    [category],
  );

  const partnerOptions = useMemo(
    () =>
      getPartnerBookingOptions('hotels', {
        to: city,
        departDate: checkIn,
        returnDate: checkOut,
        guests,
      }),
    [city, checkIn, checkOut, guests],
  );

  function toggleShortlist(destCity: string) {
    const next = shortlist.includes(destCity)
      ? shortlist.filter((c) => c !== destCity)
      : [destCity, ...shortlist].slice(0, 10);
    setShortlist(next);
    try {
      window.localStorage.setItem(SHORTLIST_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  return (
    <div className="etn-page-stack">
      <section className="etn-planner-hero etn-hero--hotels">
        <div className="etn-planner-hero-top">
          <span className="etn-banner-chip">HOTELS &amp; STAYS</span>
          <span className="etn-trust-badge etn-trust-badge--official">VERIFIED PARTNER RATES</span>
        </div>
        <h1>Find Trusted Stays Near Every Station, Airport &amp; Beach</h1>
        <p className="etn-mode-banner-sub">
          Compare global hotels, resorts, and serviced apartments with transparent transit tips.
          Book directly on verified partner portals with zero hidden markup — direct in-app UPI
          &amp; Razorpay checkout is coming soon.
        </p>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">Search Hotels &amp; Stays</h2>
        <div className="etn-planner-form-grid">
          <label className="etn-planner-field">
            <span>Destination City</span>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Goa, Kochi, Dubai"
            />
          </label>
          <label className="etn-planner-field">
            <span>Check-in</span>
            <input
              type="date"
              value={checkIn}
              onChange={(e) => {
                const next = e.target.value;
                setCheckIn(next);
                if (checkOut && next && checkOut < next) setCheckOut('');
              }}
            />
          </label>
          <label className="etn-planner-field">
            <span>Check-out</span>
            <input
              type="date"
              min={checkIn || undefined}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
            />
          </label>
          <label className="etn-planner-field">
            <span>Guests</span>
            <select value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Guest' : 'Guests'}
                </option>
              ))}
            </select>
          </label>
        </div>

        <QuickDatePills
          currentDate={checkIn}
          onSelectDate={(iso) => setCheckIn(iso)}
          vaultEntry={{
            type: 'Hotel',
            title: `${city || 'Destination'} Stay (${guests} Guest${guests > 1 ? 's' : ''})`,
            partner: 'Verified Hotel Partners',
          }}
        />

        <div className="etn-partner-grid etn-partner-grid--spaced">
          {partnerOptions.map((partner) => (
            <div key={partner.id} className="etn-partner-card">
              <div className="etn-partner-card-top">
                <span className="etn-trust-badge etn-trust-badge--official">{partner.badge}</span>
                <span className="etn-partner-mode">Hotels &amp; Stays</span>
              </div>
              <h3>{partner.partnerName}</h3>
              <p>{partner.tagline}</p>
              <div className="etn-partner-route-summary">
                {city || 'Anywhere'} · {guests} Guest{guests > 1 ? 's' : ''}
                {checkIn ? ` · Check-in ${checkIn}` : ''}
              </div>
              <a
                href={partner.url}
                target="_blank"
                rel="noopener noreferrer"
                className="etn-partner-cta"
              >
                Check Live Rates on {partner.partnerName} ↗
              </a>
            </div>
          ))}
        </div>
      </section>

      <section className="etn-planner-card">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">Popular Stay Destinations</h2>
            <p className="etn-section-sub">
              Pick a city to pre-fill your search and see the best transit-connected areas.
            </p>
          </div>
          <Link href={`/trip-planner?to=${encodeURIComponent(city)}&tab=hotels`} className="etn-section-link">
            Open in Trip Planner →
          </Link>
        </div>

        <div className="etn-filter-row" role="group" aria-label="Filter stay style">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`etn-filter-chip ${category === cat ? 'etn-filter-chip--active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="etn-dest-grid">
          {filteredDestinations.map((dest) => {
            const isSaved = shortlist.includes(dest.city);
            return (
              <article key={dest.id} className="etn-dest-card">
                <div className="etn-dest-card-top">
                  <span className="etn-dest-region">{dest.region}</span>
                  <span className="etn-dest-cat">{dest.category}</span>
                </div>
                <h3>{dest.city}</h3>
                <p className="etn-dest-highlights">{dest.highlights}</p>
                <div className="etn-dest-meta">
                  <strong>Top Areas:</strong> {dest.bestArea}
                </div>
                <div className="etn-dest-meta">
                  <strong>Transit Tip:</strong> {dest.transitTip}
                </div>
                <div className="etn-dest-actions">
                  <button
                    type="button"
                    className="etn-btn-sm"
                    onClick={() => setCity(dest.city)}
                  >
                    Select {dest.city}
                  </button>
                  <button
                    type="button"
                    className={`etn-btn-sm ${isSaved ? 'etn-btn-sm--saved' : ''}`}
                    onClick={() => toggleShortlist(dest.city)}
                  >
                    {isSaved ? '★ Shortlisted' : '☆ Save'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="etn-planner-card" aria-label="Smart Stay Check-In Checklist and Transit Connect">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">Smart Stay &amp; Check-In Checklist</h2>
            <p className="etn-section-sub">
              Saved automatically on your device · {checkedStayItems.length}/{STAY_CHECKLIST_ITEMS.length} ready for {city || 'your trip'}.
            </p>
          </div>
          {checkedStayItems.length > 0 && (
            <button type="button" className="etn-btn-sm" onClick={resetStayChecklist}>
              Reset
            </button>
          )}
        </div>

        <div className="etn-check-progress" aria-hidden="true">
          <div
            className="etn-check-progress-fill"
            style={{ width: `${Math.round((checkedStayItems.length / STAY_CHECKLIST_ITEMS.length) * 100)}%` }}
          />
        </div>

        <ul className="etn-check-grid">
          {STAY_CHECKLIST_ITEMS.map((item) => {
            const done = checkedStayItems.includes(item.id);
            return (
              <li key={item.id}>
                <label className={`etn-check-item ${done ? 'etn-check-item--done' : ''}`}>
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => toggleStayCheck(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              </li>
            );
          })}
        </ul>

        <div className="etn-quick-transit-bar">
          <span className="etn-quick-transit-label">Quick Transit for {city || 'Your Stay'}:</span>
          <div className="etn-quick-transit-links">
            <Link href={`/flights?to=${encodeURIComponent(city || 'Goa')}`} className="etn-btn-sm">
              Flights to {city || 'City'} →
            </Link>
            <Link href="/rail" className="etn-btn-sm">
              Live Train Status →
            </Link>
            <Link href="/metro" className="etn-btn-sm">
              Metro Planner →
            </Link>
            <Link href={`/buses?to=${encodeURIComponent(city || 'Goa')}`} className="etn-btn-sm">
              City &amp; Intercity Buses →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
