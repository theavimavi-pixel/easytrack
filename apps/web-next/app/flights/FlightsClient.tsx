'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getPartnerBookingOptions } from '../../../../packages/booking/src/partners';
import { QuickDatePills } from '../components/QuickDatePills';
import { FlightLiveToolsHub } from './FlightLiveToolsHub';

type FlightRegion = 'All' | 'Domestic India' | 'International';

interface LiveFlightFareItem {
  airline: string;
  flightNumber: string;
  origin: string;
  destination: string;
  priceInr: number;
  departureAt: string;
  returnAt: string | null;
  transfers: number;
  durationMinutes: number | null;
}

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

const FLIGHT_CHECKLIST_ITEMS = [
  { id: 'id', label: 'DigiYatra / Original Govt Photo ID (Aadhaar / Passport)' },
  { id: 'cabin', label: 'Cabin Bag ≤ 7 kg (Power bank & laptops inside cabin only)' },
  { id: 'checkin', label: 'Check-In Bag ≤ 15 kg (Domestic India standard allowance)' },
  { id: 'web', label: 'Web Check-In Boarding Pass saved offline on phone' },
  { id: 'arrive', label: 'Reach Airport 2h before Domestic / 3h before International' },
] as const;

const FLIGHT_CHECKLIST_KEY = 'etn_flight_checklist_v1';

export function FlightsClient() {
  const searchParams = useSearchParams();
  const [fromCity, setFromCity] = useState(searchParams.get('from') ?? 'Delhi');
  const [toCity, setToCity] = useState(searchParams.get('to') ?? 'Goa');
  const [departDate, setDepartDate] = useState(searchParams.get('date') ?? '');
  const [returnDate, setReturnDate] = useState('');
  const [guests, setGuests] = useState(Number(searchParams.get('guests') ?? '1') || 1);
  const [cabin, setCabin] = useState<'Economy' | 'Premium Economy' | 'Business'>('Economy');
  const [region, setRegion] = useState<FlightRegion>('All');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [faresLoading, setFaresLoading] = useState(false);
  const [faresError, setFaresError] = useState('');
  const [nonstopOnly, setNonstopOnly] = useState(false);
  const [fareSort, setFareSort] = useState<'price' | 'duration'>('price');
  const [liveFares, setLiveFares] = useState<{
    mode: 'route' | 'explore';
    origin: string;
    destination: string;
    fares: LiveFlightFareItem[];
  } | null>(null);

  useEffect(() => {
    const f = searchParams.get('from');
    const t = searchParams.get('to');
    const d = searchParams.get('date');
    const g = searchParams.get('guests');
    if (f) setFromCity(f);
    if (t) setToCity(t);
    if (d) setDepartDate(d);
    if (g && Number(g) > 0) setGuests(Number(g));
  }, [searchParams]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(FLIGHT_CHECKLIST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) setCheckedIds(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function toggleChecklist(id: string) {
    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        window.localStorage.setItem(FLIGHT_CHECKLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  const webCheckInInfo = useMemo(() => {
    if (!departDate) return 'Pick a departure date above to see your 48-hour web check-in window.';
    const target = new Date(`${departDate}T09:00:00+05:30`);
    if (Number.isNaN(target.getTime())) return 'Select a valid departure date.';
    const diffHours = Math.round((target.getTime() - Date.now()) / (1000 * 60 * 60));
    if (diffHours <= 0) return 'Flight date has arrived — check live airport terminal & gate.';
    if (diffHours <= 48) return `Web Check-In is OPEN NOW (~${diffHours}h to departure).`;
    const hoursUntilOpen = diffHours - 48;
    const daysUntilOpen = Math.floor(hoursUntilOpen / 24);
    return daysUntilOpen >= 1
      ? `48h Web Check-In opens in ~${daysUntilOpen}d ${hoursUntilOpen % 24}h.`
      : `48h Web Check-In opens in ~${hoursUntilOpen} hours.`;
  }, [departDate]);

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

  async function loadLiveFares(mode: 'route' | 'explore' = 'route') {
    setFaresLoading(true);
    setFaresError('');
    try {
      const qs = new URLSearchParams({
        type: mode === 'explore' ? 'explore' : 'fares',
        from: fromCity,
      });
      if (mode === 'route') {
        qs.set('to', toCity);
        if (returnDate) qs.set('returnDate', returnDate);
      }
      if (departDate) qs.set('date', departDate);
      const res = await fetch(`/api/flights/tools?${qs.toString()}`);
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        origin?: string;
        destination?: string;
        fares?: LiveFlightFareItem[];
      };
      if (!res.ok || !json.ok) {
        setLiveFares(null);
        setFaresError(json.message ?? 'Live INR fares are temporarily unavailable.');
      } else {
        setLiveFares({
          mode,
          origin: json.origin ?? fromCity,
          destination: mode === 'explore' ? 'Anywhere' : (json.destination ?? toCity),
          fares: Array.isArray(json.fares) ? json.fares : [],
        });
      }
    } catch {
      setLiveFares(null);
      setFaresError('Could not load live INR fares right now.');
    } finally {
      setFaresLoading(false);
    }
  }

  const displayedFares = useMemo(() => {
    if (!liveFares) return [];
    const filtered = nonstopOnly
      ? liveFares.fares.filter((f) => f.transfers === 0)
      : liveFares.fares;
    return [...filtered].sort((a, b) => {
      if (fareSort === 'duration') {
        return (a.durationMinutes ?? 99999) - (b.durationMinutes ?? 99999);
      }
      return a.priceInr - b.priceInr;
    });
  }, [liveFares, nonstopOnly, fareSort]);

  const maxFarePrice = useMemo(
    () => displayedFares.reduce((m, f) => Math.max(m, f.priceInr), 1),
    [displayedFares],
  );

  return (
    <div className="etn-page-stack">
      <section className="etn-planner-hero etn-hero--flights">
        <div className="etn-planner-hero-top">
          <span className="etn-banner-chip">GLOBAL FLIGHTS</span>
          <span className="etn-trust-badge etn-trust-badge--official">AIRLABS + TRAVELPAYOUTS LIVE</span>
        </div>
        <h1>Compare Global Flights, Track Live Sky Radar &amp; Connect Airport Transit</h1>
        <p className="etn-mode-banner-sub">
          Search live INR fares, explore cheapest destinations, track airborne aircraft on live
          radar, and pair every flight with honest airport metro and rail connections.
        </p>
        <div className="etn-hero-jump-row">
          <a href="#flight-search-hub" className="etn-filter-chip">
            Live INR Fares &amp; Explore
          </a>
          <a href="#flight-live-hub" className="etn-filter-chip">
            Live Sky Radar &amp; Tracker
          </a>
          <a href="#flight-corridors" className="etn-filter-chip">
            Airport Metro Corridors
          </a>
        </div>
      </section>

      <section id="flight-search-hub" className="etn-planner-card">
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
              onChange={(e) => {
                const next = e.target.value;
                setDepartDate(next);
                if (returnDate && next && returnDate < next) setReturnDate('');
              }}
            />
          </label>
          <label className="etn-planner-field">
            <span>Return (Optional)</span>
            <input
              type="date"
              min={departDate || undefined}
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

        <QuickDatePills
          currentDate={departDate}
          onSelectDate={(iso) => setDepartDate(iso)}
          vaultEntry={{
            type: 'Flight',
            title: `${fromCity || 'Origin'} → ${toCity || 'Destination'} (${cabin})`,
            partner: 'Verified Flight Partners',
          }}
        />

        <div className="etn-rail-book-ctas">
          <button
            type="button"
            className="etn-btn-primary"
            onClick={() => void loadLiveFares('route')}
            disabled={faresLoading}
          >
            {faresLoading ? 'Fetching Live INR Fares…' : 'Check Live INR Fares (Travelpayouts)'}
          </button>
          <button
            type="button"
            className="etn-btn-sm"
            onClick={() => void loadLiveFares('explore')}
            disabled={faresLoading}
          >
            Explore Cheapest Destinations from {fromCity || 'Origin'}
          </button>
        </div>

        {faresError && (
          <p className="etn-rail-quick-err" role="alert">
            {faresError}
          </p>
        )}

        {liveFares && (
          <div className="etn-between-results">
            <div className="etn-station-board-head">
              <strong>
                {liveFares.mode === 'explore'
                  ? `Cheapest Destinations from ${liveFares.origin}`
                  : `${liveFares.origin} → ${liveFares.destination} · Cheapest INR Fares`}
              </strong>
              <span>
                {displayedFares.length} of {liveFares.fares.length} fares shown · Tap a card to auto-fill
              </span>
            </div>

            <div className="etn-filter-row" role="group" aria-label="Filter and sort live fares">
              <button
                type="button"
                className={`etn-filter-chip ${nonstopOnly ? 'etn-filter-chip--active' : ''}`}
                onClick={() => setNonstopOnly((prev) => !prev)}
              >
                Nonstop Only
              </button>
              <button
                type="button"
                className={`etn-filter-chip ${fareSort === 'price' ? 'etn-filter-chip--active' : ''}`}
                onClick={() => setFareSort('price')}
              >
                Cheapest First
              </button>
              <button
                type="button"
                className={`etn-filter-chip ${fareSort === 'duration' ? 'etn-filter-chip--active' : ''}`}
                onClick={() => setFareSort('duration')}
              >
                Fastest First
              </button>
            </div>

            {displayedFares.length === 0 ? (
              <p className="etn-rail-tools-empty">
                No cached fares match this filter. Turn off Nonstop Only or compare live prices via partners below.
              </p>
            ) : (
              <div className="etn-seat-days-grid">
                {displayedFares.slice(0, 12).map((f, idx) => {
                  const barPct = Math.max(18, Math.min(100, Math.round((f.priceInr / maxFarePrice) * 100)));
                  const dateIso = f.departureAt ? f.departureAt.slice(0, 10) : '';
                  return (
                    <button
                      key={`${f.origin}-${f.destination}-${f.flightNumber}-${f.departureAt}-${idx}`}
                      type="button"
                      className="etn-seat-day-chip etn-fare-card-btn"
                      onClick={() => {
                        if (liveFares.mode === 'explore' && f.destination) {
                          setToCity(f.destination);
                        }
                        if (dateIso && /^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
                          setDepartDate(dateIso);
                        }
                      }}
                    >
                      <span className="etn-seat-day-date">
                        {liveFares.mode === 'explore'
                          ? `${f.origin} → ${f.destination}`
                          : `${f.flightNumber} · ${dateIso || 'Flexible'}`}
                      </span>
                      <strong className="etn-seat-day-status">
                        ₹{f.priceInr.toLocaleString('en-IN')}
                      </strong>
                      <span className="etn-seat-day-prob">
                        {f.transfers === 0 ? 'Nonstop' : `${f.transfers} stop`}
                        {f.durationMinutes
                          ? ` · ${Math.floor(f.durationMinutes / 60)}h ${f.durationMinutes % 60}m`
                          : ''}
                        {liveFares.mode === 'explore' && dateIso ? ` · ${dateIso}` : ''}
                      </span>
                      <div className="etn-fare-bar-track" aria-hidden="true">
                        <div className="etn-fare-bar-fill" style={{ width: `${barPct}%` }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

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

      <FlightLiveToolsHub initialFrom={fromCity} initialTo={toCity} />

      <details className="etn-collapse-card">
        <summary className="etn-collapse-summary">
          <div>
            <h2 className="etn-collapse-summary-title">
              Flight Day Smart Checklist &amp; Web Check-In ({checkedIds.length}/{FLIGHT_CHECKLIST_ITEMS.length})
            </h2>
            <p className="etn-collapse-summary-sub">{webCheckInInfo}</p>
          </div>
          <span className="etn-collapse-toggle">
            <span className="etn-collapse-toggle-open">Open ▼</span>
            <span className="etn-collapse-toggle-close">Hide ▲</span>
          </span>
        </summary>
        <div className="etn-collapse-body">
          <ul className="etn-flight-checklist">
            {FLIGHT_CHECKLIST_ITEMS.map((item) => {
              const done = checkedIds.includes(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => toggleChecklist(item.id)}
                    className={`etn-flight-check-item ${done ? 'etn-flight-check-item--done' : ''}`}
                  >
                    <span className="etn-flight-check-box">{done ? '✓' : ''}</span>
                    <span>{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </details>

      <section id="flight-corridors" className="etn-planner-card">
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
                    document.getElementById('flight-search-hub')?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    });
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
