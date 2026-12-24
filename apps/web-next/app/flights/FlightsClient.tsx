'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getPartnerBookingOptions } from '../../../../packages/booking/src/partners';

type FlightRegion = 'All' | 'Domestic India' | 'International';

interface FlightCorridor {
  id: string;
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  region: Exclude<FlightRegion, 'All'>;
  typicalDuration: string;
  airportTransit: string;
}

const POPULAR_FLIGHTS: readonly FlightCorridor[] = [
  {
    id: 'del-bom',
    from: 'Delhi',
    fromCode: 'DEL',
    to: 'Mumbai',
    toCode: 'BOM',
    region: 'Domestic India',
    typicalDuration: '~2h 10m nonstop',
    airportTransit: 'Delhi Airport Express Metro (T3) · Mumbai Metro Line 3 & Aqua/Blue connectors',
  },
  {
    id: 'del-gox',
    from: 'Delhi',
    fromCode: 'DEL',
    to: 'Goa',
    toCode: 'GOX',
    region: 'Domestic India',
    typicalDuration: '~2h 40m nonstop',
    airportTransit: 'Mopa (GOX) North Goa & Dabolim (GOI) Central/South Goa hubs',
  },
  {
    id: 'blr-cok',
    from: 'Bengaluru',
    fromCode: 'BLR',
    to: 'Kochi',
    toCode: 'COK',
    region: 'Domestic India',
    typicalDuration: '~1h 10m nonstop',
    airportTransit: 'KIA Vayu Vajra buses (BLR) · Kochi Metro Aluva feeder (COK)',
  },
  {
    id: 'bom-dxb',
    from: 'Mumbai',
    fromCode: 'BOM',
    to: 'Dubai',
    toCode: 'DXB',
    region: 'International',
    typicalDuration: '~3h 15m nonstop',
    airportTransit: 'Dubai Metro Red Line directly from DXB Terminal 1 & 3',
  },
  {
    id: 'del-sin',
    from: 'Delhi',
    fromCode: 'DEL',
    to: 'Singapore',
    toCode: 'SIN',
    region: 'International',
    typicalDuration: '~5h 45m nonstop',
    airportTransit: 'Changi Airport MRT East-West Line directly into Downtown Singapore',
  },
  {
    id: 'bom-lhr',
    from: 'Mumbai',
    fromCode: 'BOM',
    to: 'London',
    toCode: 'LHR',
    region: 'International',
    typicalDuration: '~9h 30m nonstop',
    airportTransit: 'Elizabeth Line & Heathrow Express directly to Central London',
  },
];

export function FlightsClient() {
  const searchParams = useSearchParams();
  const [fromCity, setFromCity] = useState(searchParams.get('from') ?? 'Delhi');
  const [toCity, setToCity] = useState(searchParams.get('to') ?? 'Goa');
  const [departDate, setDepartDate] = useState(searchParams.get('date') ?? '');
  const [returnDate, setReturnDate] = useState('');
  const [guests, setGuests] = useState(Number(searchParams.get('guests') ?? '1') || 1);
  const [cabin, setCabin] = useState<'Economy' | 'Premium Economy' | 'Business'>('Economy');
  const [region, setRegion] = useState<FlightRegion>('All');

  const filteredCorridors = useMemo(
    () => (region === 'All' ? POPULAR_FLIGHTS : POPULAR_FLIGHTS.filter((f) => f.region === region)),
    [region],
  );

  const partnerOptions = useMemo(
    () =>
      getPartnerBookingOptions('flights', {
        from: fromCity,
        to: toCity,
        departDate,
        returnDate,
        guests,
      }),
    [fromCity, toCity, departDate, returnDate, guests],
  );

  function handleSwap() {
    setFromCity(toCity);
    setToCity(fromCity);
  }

  return (
    <div className="etn-page-stack">
      <section className="etn-planner-hero etn-hero--flights">
        <div className="etn-planner-hero-top">
          <span className="etn-banner-chip">GLOBAL FLIGHTS</span>
          <span className="etn-trust-badge etn-trust-badge--official">VERIFIED PARTNER FARES</span>
        </div>
        <h1>Compare Global Flights &amp; Connect Airport-to-City Transit</h1>
        <p className="etn-mode-banner-sub">
          Search domestic and international corridors across verified flight partners with zero
          hidden markup — and pair every flight with honest airport metro and rail connections.
        </p>
      </section>

      <section className="etn-planner-card">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">Search Flights</h2>
            <p className="etn-section-sub">
              Enter cities or IATA codes to compare live fares on official partner portals.
            </p>
          </div>
          <button type="button" className="etn-btn-sm" onClick={handleSwap}>
            ⇄ Swap Cities
          </button>
        </div>

        <div className="etn-planner-form-grid">
          <label className="etn-planner-field">
            <span>From Airport / City</span>
            <input
              type="text"
              value={fromCity}
              onChange={(e) => setFromCity(e.target.value)}
              placeholder="e.g. Delhi (DEL)"
            />
          </label>
          <label className="etn-planner-field">
            <span>To Airport / City</span>
            <input
              type="text"
              value={toCity}
              onChange={(e) => setToCity(e.target.value)}
              placeholder="e.g. Goa (GOX), Dubai (DXB)"
            />
          </label>
          <label className="etn-planner-field">
            <span>Departure</span>
            <input
              type="date"
              value={departDate}
              onChange={(e) => setDepartDate(e.target.value)}
            />
          </label>
          <label className="etn-planner-field">
            <span>Return (Optional)</span>
            <input
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
            />
          </label>
          <label className="etn-planner-field">
            <span>Passengers</span>
            <select value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Passenger' : 'Passengers'}
                </option>
              ))}
            </select>
          </label>
          <label className="etn-planner-field">
            <span>Cabin Class</span>
            <select
              value={cabin}
              onChange={(e) => setCabin(e.target.value as 'Economy' | 'Premium Economy' | 'Business')}
            >
              <option value="Economy">Economy</option>
              <option value="Premium Economy">Premium Economy</option>
              <option value="Business">Business</option>
            </select>
          </label>
        </div>

        <div className="etn-partner-grid etn-partner-grid--spaced">
          {partnerOptions.map((partner) => (
            <div key={partner.id} className="etn-partner-card">
              <div className="etn-partner-card-top">
                <span className="etn-trust-badge etn-trust-badge--official">{partner.badge}</span>
                <span className="etn-partner-mode">{cabin}</span>
              </div>
              <h3>{partner.partnerName}</h3>
              <p>{partner.tagline}</p>
              <div className="etn-partner-route-summary">
                {fromCity || 'Origin'} → {toCity || 'Destination'} · {guests} Passenger{guests > 1 ? 's' : ''}
                {departDate ? ` · ${departDate}` : ''}
              </div>
              <a
                href={partner.url}
                target="_blank"
                rel="noopener noreferrer"
                className="etn-partner-cta"
              >
                Compare Live Fares on {partner.partnerName} ↗
              </a>
            </div>
          ))}
        </div>
      </section>

      <section className="etn-planner-card">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">Popular Flight Corridors</h2>
            <p className="etn-section-sub">
              Pick a route to pre-fill search and see airport-to-city metro/rail connections.
            </p>
          </div>
          <Link href="/live" className="etn-section-link">
            Open Live Corridor Radar →
          </Link>
        </div>

        <div className="etn-filter-row" role="group" aria-label="Filter flight region">
          {(['All', 'Domestic India', 'International'] as const).map((r) => (
            <button
              key={r}
              type="button"
              className={`etn-filter-chip ${region === r ? 'etn-filter-chip--active' : ''}`}
              onClick={() => setRegion(r)}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="etn-dest-grid">
          {filteredCorridors.map((c) => (
            <article key={c.id} className="etn-dest-card">
              <div className="etn-dest-card-top">
                <span className="etn-dest-region">
                  {c.fromCode} → {c.toCode}
                </span>
                <span className="etn-dest-cat">{c.region}</span>
              </div>
              <h3>
                {c.from} → {c.to}
              </h3>
              <p className="etn-dest-highlights">Typical flight time: {c.typicalDuration}</p>
              <div className="etn-dest-meta">
                <strong>Airport Transit:</strong> {c.airportTransit}
              </div>
              <div className="etn-dest-actions">
                <button
                  type="button"
                  className="etn-btn-sm"
                  onClick={() => {
                    setFromCity(c.from);
                    setToCity(c.to);
                  }}
                >
                  Select Route
                </button>
                <Link
                  href={`/trip-planner?from=${encodeURIComponent(c.from)}&to=${encodeURIComponent(c.to)}&tab=flights`}
                  className="etn-btn-sm etn-btn-sm--link"
                >
                  Plan Full Trip →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
