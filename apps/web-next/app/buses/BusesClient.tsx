'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getPartnerBookingOptions } from '../../../../packages/booking/src/partners';
import { OFFICIAL_BUS_NETWORKS, type CompactBusRouteTuple } from '../../../../packages/buses/data/official-buses.ts';

type BusCoachType = 'All' | 'Volvo / Multi-Axle' | 'AC Sleeper' | 'State RTC';

interface BusCorridor {
  id: string;
  from: string;
  to: string;
  coachType: Exclude<BusCoachType, 'All'>;
  typicalDuration: string;
  boardingHub: string;
}

const POPULAR_BUS_ROUTES: readonly BusCorridor[] = [
  {
    id: 'del-jai',
    from: 'Delhi',
    to: 'Jaipur',
    coachType: 'Volvo / Multi-Axle',
    typicalDuration: '~5h – 6h via NH48',
    boardingHub: 'Kashmere Gate ISBT · Dhaula Kuan · IFFCO Chowk',
  },
  {
    id: 'del-manali',
    from: 'Delhi',
    to: 'Manali',
    coachType: 'Volvo / Multi-Axle',
    typicalDuration: '~12h – 13h overnight',
    boardingHub: 'Majnu Ka Tilla · Kashmere Gate ISBT',
  },
  {
    id: 'blr-hyd',
    from: 'Bengaluru',
    to: 'Hyderabad',
    coachType: 'AC Sleeper',
    typicalDuration: '~8h – 9h overnight',
    boardingHub: 'Majestic · Hebbal · Electronic City',
  },
  {
    id: 'bom-pnq',
    from: 'Mumbai',
    to: 'Pune',
    coachType: 'State RTC',
    typicalDuration: '~3h – 4h via Expressway',
    boardingHub: 'Dadar TT · Borivali · Vashi Plaza',
  },
  {
    id: 'maa-blr',
    from: 'Chennai',
    to: 'Bengaluru',
    coachType: 'AC Sleeper',
    typicalDuration: '~6h – 7h via NH48',
    boardingHub: 'Kilambakkam KCBT · Koyambedu · Sriperumbudur',
  },
  {
    id: 'cok-munnar',
    from: 'Kochi',
    to: 'Munnar',
    coachType: 'State RTC',
    typicalDuration: '~4h – 4.5h scenic hill route',
    boardingHub: 'Vyttila Mobility Hub · Aluva Bus Stand',
  },
];

export function BusesClient() {
  const searchParams = useSearchParams();
  const [fromCity, setFromCity] = useState(searchParams.get('from') ?? 'Delhi');
  const [toCity, setToCity] = useState(searchParams.get('to') ?? 'Jaipur');
  const [departDate, setDepartDate] = useState(searchParams.get('date') ?? '');
  const [guests, setGuests] = useState(Number(searchParams.get('guests') ?? '1') || 1);
  const [coachFilter, setCoachFilter] = useState<BusCoachType>('All');
  const [activeBusNetId, setActiveBusNetId] = useState<string>(OFFICIAL_BUS_NETWORKS[0]?.id ?? 'delhi-dtc');
  const [busRouteQuery, setBusRouteQuery] = useState('');
  const [selectedBusRoute, setSelectedBusRoute] = useState<CompactBusRouteTuple | null>(null);
  const [reverseBusDir, setReverseBusDir] = useState(false);

  const activeBusNetwork = useMemo(
    () => OFFICIAL_BUS_NETWORKS.find((n) => n.id === activeBusNetId) ?? OFFICIAL_BUS_NETWORKS[0],
    [activeBusNetId],
  );

  const officialBusMatches = useMemo((): { total: number; items: readonly CompactBusRouteTuple[] } => {
    if (!activeBusNetwork) return { total: 0, items: [] };
    const q = busRouteQuery.trim().toLowerCase();
    if (!q) {
      return { total: activeBusNetwork.routes.length, items: activeBusNetwork.routes.slice(0, 18) };
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const matched = activeBusNetwork.routes.filter(([code, agency, from, to]) => {
      const hay = `${code} ${agency} ${from} ${to}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
    return { total: matched.length, items: matched.slice(0, 24) };
  }, [activeBusNetwork, busRouteQuery]);

  const filteredRoutes = useMemo(
    () =>
      coachFilter === 'All'
        ? POPULAR_BUS_ROUTES
        : POPULAR_BUS_ROUTES.filter((r) => r.coachType === coachFilter),
    [coachFilter],
  );

  const partnerOptions = useMemo(
    () =>
      getPartnerBookingOptions('buses', {
        from: fromCity,
        to: toCity,
        departDate,
        guests,
      }),
    [fromCity, toCity, departDate, guests],
  );

  function handleSwap() {
    setFromCity(toCity);
    setToCity(fromCity);
  }

  return (
    <div className="etn-page-stack">
      <section className="etn-planner-hero etn-hero--buses">
        <div className="etn-planner-hero-top">
          <span className="etn-banner-chip">CITY &amp; INTERCITY BUSES</span>
          <span className="etn-trust-badge etn-trust-badge--official">VERIFIED BUS PARTNERS</span>
        </div>
        <h1>Book Intercity Buses &amp; Track City Bus Corridors</h1>
        <p className="etn-mode-banner-sub">
          Compare AC sleeper, Volvo multi-axle, and state RTC buses via verified partners, or
          check live city bus corridor status on our honest tracking map.
        </p>
      </section>

      <section className="etn-planner-card">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">Search Intercity Buses</h2>
            <p className="etn-section-sub">
              Enter your origin and destination cities to check live seats on verified booking portals.
            </p>
          </div>
          <button type="button" className="etn-btn-sm" onClick={handleSwap}>
            ⇄ Swap Cities
          </button>
        </div>

        <div className="etn-planner-form-grid">
          <label className="etn-planner-field">
            <span>From City</span>
            <input
              type="text"
              value={fromCity}
              onChange={(e) => setFromCity(e.target.value)}
              placeholder="e.g. Delhi, Bengaluru"
            />
          </label>
          <label className="etn-planner-field">
            <span>To City</span>
            <input
              type="text"
              value={toCity}
              onChange={(e) => setToCity(e.target.value)}
              placeholder="e.g. Jaipur, Manali"
            />
          </label>
          <label className="etn-planner-field">
            <span>Travel Date</span>
            <input
              type="date"
              value={departDate}
              onChange={(e) => setDepartDate(e.target.value)}
            />
          </label>
          <label className="etn-planner-field">
            <span>Seats</span>
            <select value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Seat' : 'Seats'}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="etn-partner-grid etn-partner-grid--spaced">
          {partnerOptions.map((partner) => (
            <div key={partner.id} className="etn-partner-card">
              <div className="etn-partner-card-top">
                <span className="etn-trust-badge etn-trust-badge--official">{partner.badge}</span>
                <span className="etn-partner-mode">Intercity Buses</span>
              </div>
              <h3>{partner.partnerName}</h3>
              <p>{partner.tagline}</p>
              <div className="etn-partner-route-summary">
                {fromCity || 'Origin'} → {toCity || 'Destination'} · {guests} Seat{guests > 1 ? 's' : ''}
                {departDate ? ` · ${departDate}` : ''}
              </div>
              <a
                href={partner.url}
                target="_blank"
                rel="noopener noreferrer"
                className="etn-partner-cta"
              >
                Check Live Seats on {partner.partnerName} ↗
              </a>
            </div>
          ))}
        </div>
      </section>

      <section className="etn-planner-card">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">Popular Bus Corridors</h2>
            <p className="etn-section-sub">
              Filter by coach style and see major boarding hubs before booking.
            </p>
          </div>
          <Link href="/live" className="etn-section-link">
            City Bus Live Radar →
          </Link>
        </div>

        <div className="etn-filter-row" role="group" aria-label="Filter bus coach type">
          {(['All', 'Volvo / Multi-Axle', 'AC Sleeper', 'State RTC'] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={`etn-filter-chip ${coachFilter === t ? 'etn-filter-chip--active' : ''}`}
              onClick={() => setCoachFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="etn-dest-grid">
          {filteredRoutes.map((r) => (
            <article key={r.id} className="etn-dest-card">
              <div className="etn-dest-card-top">
                <span className="etn-dest-region">{r.typicalDuration}</span>
                <span className="etn-dest-cat">{r.coachType}</span>
              </div>
              <h3>
                {r.from} → {r.to}
              </h3>
              <div className="etn-dest-meta">
                <strong>Major Boarding Hubs:</strong> {r.boardingHub}
              </div>
              <div className="etn-dest-actions">
                <button
                  type="button"
                  className="etn-btn-sm"
                  onClick={() => {
                    setFromCity(r.from);
                    setToCity(r.to);
                  }}
                >
                  Select Route
                </button>
                <Link
                  href={`/trip-planner?from=${encodeURIComponent(r.from)}&to=${encodeURIComponent(r.to)}&tab=buses`}
                  className="etn-btn-sm etn-btn-sm--link"
                >
                  Plan Trip →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {activeBusNetwork && (
        <section className="etn-planner-card" aria-label="Official City and State Bus Directory">
          <div className="etn-planner-section-head">
            <div>
              <h2 className="etn-planner-card-title">
                Official City &amp; State Bus Routes ({activeBusNetwork.routes.length.toLocaleString()} Routes)
              </h2>
              <p className="etn-section-sub">
                Verified operator GTFS directory for <strong>{activeBusNetwork.name}</strong> ·{' '}
                {activeBusNetwork.totalStops.toLocaleString()} official bus stops.
              </p>
            </div>
            <span className="etn-trust-badge etn-trust-badge--official">OPERATOR GTFS VERIFIED</span>
          </div>

          <div className="etn-filter-row" role="group" aria-label="Select Official Bus Network">
            {OFFICIAL_BUS_NETWORKS.map((net) => (
              <button
                key={net.id}
                type="button"
                className={`etn-filter-chip ${net.id === activeBusNetwork.id ? 'etn-filter-chip--active' : ''}`}
                onClick={() => {
                  setActiveBusNetId(net.id);
                  setBusRouteQuery('');
                  setSelectedBusRoute(null);
                  setReverseBusDir(false);
                }}
              >
                {net.city} · {net.routes.length.toLocaleString()} Routes
              </button>
            ))}
          </div>

          <div className="etn-planner-form-grid" style={{ marginTop: '0.85rem' }}>
            <label className="etn-planner-field" style={{ gridColumn: '1 / -1' }}>
              <span>Search by Bus Route Number or Stop / Area</span>
              <input
                type="search"
                value={busRouteQuery}
                onChange={(e) => setBusRouteQuery(e.target.value)}
                placeholder={
                  activeBusNetwork.id === 'delhi-dtc'
                    ? 'e.g. 534, 764, Kashmere Gate, Rohini, Dwarka, Nehru Place, AIIMS...'
                    : 'e.g. Panaji, Mapusa, Margao, Vasco, Calangute, Airport...'
                }
              />
            </label>
          </div>

          {selectedBusRoute && (() => {
            const [selCode, selAgency, selFrom, selTo, selStops] = selectedBusRoute;
            const startTerminal = reverseBusDir ? selTo : selFrom;
            const endTerminal = reverseBusDir ? selFrom : selTo;
            return (
              <div
                role="region"
                aria-label={`Route ${selCode} Details`}
                style={{
                  marginTop: '1rem',
                  padding: '1.1rem 1.25rem',
                  borderRadius: '14px',
                  background: '#F5F5F5',
                  border: '2px solid #800020',
                  boxShadow: '0 6px 20px rgba(128, 0, 32, 0.08)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span className="etn-trust-badge etn-trust-badge--official">ROUTE {selCode}</span>
                    <span className="etn-dest-cat">{selAgency}</span>
                    <span className="etn-dest-region">{activeBusNetwork.city}</span>
                  </div>
                  <button
                    type="button"
                    className="etn-btn-sm"
                    onClick={() => setSelectedBusRoute(null)}
                    aria-label="Close route details"
                  >
                    ✕ Close
                  </button>
                </div>

                <h3 style={{ margin: '0.75rem 0 0.35rem', fontSize: '1.15rem', color: '#1D1D1F' }}>
                  {startTerminal} → {endTerminal}
                </h3>
                <p className="etn-section-sub" style={{ marginBottom: '0.85rem' }}>
                  <strong>Operator:</strong> {activeBusNetwork.operator} ·{' '}
                  <strong>Scheduled Stops:</strong> {selStops > 0 ? `${selStops} stops` : 'Official corridor'}
                  {activeBusNetwork.validUntil ? ` · Schedule valid up to ${activeBusNetwork.validUntil}` : ''}
                </p>

                <ol className="etn-rail-timeline" style={{ marginBottom: '0.9rem' }}>
                  <li className="etn-rail-stop">
                    <span className="etn-rail-dot etn-rail-dot--terminal" aria-hidden="true" />
                    <div className="etn-rail-stop-body">
                      <div className="etn-rail-stop-head">
                        <strong>{startTerminal}</strong>
                        <span className="etn-rail-km">Origin Terminal</span>
                      </div>
                      <div className="etn-rail-stop-meta">Boarding point for Route {selCode} ({selAgency})</div>
                    </div>
                  </li>
                  <li className="etn-rail-stop">
                    <span className="etn-rail-dot" aria-hidden="true" />
                    <div className="etn-rail-stop-body">
                      <div className="etn-rail-stop-head">
                        <strong>
                          {selStops > 2 ? `${selStops - 2} Intermediate Official Stops` : 'Direct Official Corridor'}
                        </strong>
                        <span className="etn-rail-km">Scheduled</span>
                      </div>
                      <div className="etn-rail-stop-meta">
                        Official GTFS corridor · Live GPS bus ETA shown only when operator live feed is active
                      </div>
                    </div>
                  </li>
                  <li className="etn-rail-stop">
                    <span className="etn-rail-dot etn-rail-dot--terminal" aria-hidden="true" />
                    <div className="etn-rail-stop-body">
                      <div className="etn-rail-stop-head">
                        <strong>{endTerminal}</strong>
                        <span className="etn-rail-km">Final Terminal</span>
                      </div>
                      <div className="etn-rail-stop-meta">Destination terminal for Route {selCode}</div>
                    </div>
                  </li>
                </ol>

                <div className="etn-dest-actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="etn-btn-sm"
                    onClick={() => setReverseBusDir((prev) => !prev)}
                  >
                    ⇄ Reverse Direction
                  </button>
                  <button
                    type="button"
                    className="etn-btn-sm"
                    onClick={() => {
                      setFromCity(startTerminal);
                      setToCity(endTerminal);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    Use in Bus Search ↑
                  </button>
                  <Link
                    href={`/trip-planner?from=${encodeURIComponent(startTerminal)}&to=${encodeURIComponent(endTerminal)}&tab=buses`}
                    className="etn-btn-sm etn-btn-sm--link"
                  >
                    Plan Full Trip →
                  </Link>
                  <Link href="/live" className="etn-btn-sm etn-btn-sm--link">
                    Live Bus Radar →
                  </Link>
                </div>
              </div>
            );
          })()}

          <p className="etn-section-sub" style={{ marginTop: '0.65rem' }}>
            Showing <strong>{officialBusMatches.items.length}</strong> of{' '}
            <strong>{officialBusMatches.total.toLocaleString()}</strong> official routes
            {busRouteQuery.trim() ? ` matching "${busRouteQuery.trim()}"` : ''} · Tap any route card to view full details.
          </p>

          <div className="etn-dest-grid" style={{ marginTop: '0.75rem' }}>
            {officialBusMatches.items.map((routeTuple, idx) => {
              const [code, agency, from, to, stops] = routeTuple;
              const isSelected =
                selectedBusRoute !== null &&
                selectedBusRoute[0] === code &&
                selectedBusRoute[2] === from &&
                selectedBusRoute[3] === to;
              return (
                <article
                  key={`${code}-${from}-${to}-${idx}`}
                  className="etn-dest-card"
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  style={{
                    cursor: 'pointer',
                    borderColor: isSelected ? '#800020' : undefined,
                    boxShadow: isSelected ? '0 0 0 2px rgba(128, 0, 32, 0.2)' : undefined,
                  }}
                  onClick={() => {
                    setSelectedBusRoute(routeTuple);
                    setReverseBusDir(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedBusRoute(routeTuple);
                      setReverseBusDir(false);
                    }
                  }}
                >
                  <div className="etn-dest-card-top">
                    <span className="etn-dest-region">Route {code}</span>
                    <span className="etn-dest-cat">{agency}</span>
                  </div>
                  <h3>
                    {from} → {to}
                  </h3>
                  <div className="etn-dest-meta">
                    <strong>Scheduled Stops:</strong> {stops > 0 ? `${stops} stops` : 'Official corridor'}
                  </div>
                  <div className="etn-dest-actions">
                    <span className="etn-btn-sm etn-btn-sm--link">
                      {isSelected ? 'Viewing Details ✓' : 'View Route Details →'}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="etn-honest-callout" style={{ marginTop: '1rem' }}>
            <strong>Official Operator Attribution:</strong> {activeBusNetwork.licence}.
            {activeBusNetwork.validUntil ? ` Feed schedule window: up to ${activeBusNetwork.validUntil}.` : ''}
          </div>
        </section>
      )}
    </div>
  );
}
