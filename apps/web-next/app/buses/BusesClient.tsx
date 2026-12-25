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
  const [busFromStop, setBusFromStop] = useState('');
  const [busToStop, setBusToStop] = useState('');
  const [busRouteCode, setBusRouteCode] = useState('');
  const [expandedRouteKey, setExpandedRouteKey] = useState<string | null>(null);
  const [reverseBusDir, setReverseBusDir] = useState(false);

  const activeBusNetwork = useMemo(
    () => OFFICIAL_BUS_NETWORKS.find((n) => n.id === activeBusNetId) ?? OFFICIAL_BUS_NETWORKS[0],
    [activeBusNetId],
  );

  const officialBusMatches = useMemo((): { total: number; items: readonly CompactBusRouteTuple[] } => {
    if (!activeBusNetwork) return { total: 0, items: [] };
    const qFrom = busFromStop.trim().toLowerCase();
    const qTo = busToStop.trim().toLowerCase();
    const qCode = busRouteCode.trim().toLowerCase();

    if (!qFrom && !qTo && !qCode) {
      return { total: activeBusNetwork.routes.length, items: activeBusNetwork.routes.slice(0, 18) };
    }

    const fromTokens = qFrom ? qFrom.split(/\s+/).filter(Boolean) : [];
    const toTokens = qTo ? qTo.split(/\s+/).filter(Boolean) : [];
    const matchesTokens = (text: string, tokens: string[]) => tokens.every((tok) => text.includes(tok));

    const matched = activeBusNetwork.routes.filter(([code, agency, from, to]) => {
      if (qCode && !`${code} ${agency}`.toLowerCase().includes(qCode)) return false;
      const fLow = from.toLowerCase();
      const tLow = to.toLowerCase();
      const bothLow = `${fLow} ${tLow}`;
      if (fromTokens.length > 0 && toTokens.length > 0) {
        return (
          (matchesTokens(fLow, fromTokens) && matchesTokens(tLow, toTokens)) ||
          (matchesTokens(tLow, fromTokens) && matchesTokens(fLow, toTokens))
        );
      }
      if (fromTokens.length > 0) return matchesTokens(bothLow, fromTokens);
      if (toTokens.length > 0) return matchesTokens(bothLow, toTokens);
      return true;
    });
    return { total: matched.length, items: matched.slice(0, 24) };
  }, [activeBusNetwork, busFromStop, busToStop, busRouteCode]);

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
                  setBusFromStop('');
                  setBusToStop('');
                  setBusRouteCode('');
                  setExpandedRouteKey(null);
                  setReverseBusDir(false);
                }}
              >
                {net.city} · {net.routes.length.toLocaleString()} Routes
              </button>
            ))}
          </div>

          <div className="etn-planner-form-grid" style={{ marginTop: '0.85rem' }}>
            <label className="etn-planner-field">
              <span>From Stop / Terminal</span>
              <input
                type="search"
                value={busFromStop}
                onChange={(e) => setBusFromStop(e.target.value)}
                placeholder={
                  activeBusNetwork.id === 'delhi-dtc'
                    ? 'e.g. ISBT Kashmere Gate, Rohini, Anand Vihar'
                    : 'e.g. Panaji, Mapusa, Margao'
                }
              />
            </label>
            <label className="etn-planner-field">
              <span>To Stop / Terminal</span>
              <input
                type="search"
                value={busToStop}
                onChange={(e) => setBusToStop(e.target.value)}
                placeholder={
                  activeBusNetwork.id === 'delhi-dtc'
                    ? 'e.g. Okhla, Dwarka, Nehru Place, AIIMS'
                    : 'e.g. Vasco, Calangute, Ponda'
                }
              />
            </label>
            <label className="etn-planner-field">
              <span>Route Number (Optional)</span>
              <input
                type="search"
                value={busRouteCode}
                onChange={(e) => setBusRouteCode(e.target.value)}
                placeholder={activeBusNetwork.id === 'delhi-dtc' ? 'e.g. 044, 534, 764' : 'e.g. PNJ, PRV'}
              />
            </label>
            <div className="etn-planner-field" style={{ justifyContent: 'flex-end' }}>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="etn-btn-sm"
                  onClick={() => {
                    setBusFromStop(busToStop);
                    setBusToStop(busFromStop);
                  }}
                >
                  ⇄ Swap Stops
                </button>
                {(busFromStop || busToStop || busRouteCode) && (
                  <button
                    type="button"
                    className="etn-btn-sm"
                    onClick={() => {
                      setBusFromStop('');
                      setBusToStop('');
                      setBusRouteCode('');
                      setExpandedRouteKey(null);
                    }}
                  >
                    ✕ Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="etn-filter-row" style={{ marginTop: '0.65rem' }} aria-label="Quick Bus Hubs">
            {(activeBusNetwork.id === 'delhi-dtc'
              ? ['ISBT Kashmere Gate', 'Anand Vihar', 'Nehru Place', 'Dwarka', 'Rohini', 'Old Delhi']
              : ['Panaji', 'Mapusa', 'Margao', 'Vasco', 'Ponda']
            ).map((hub) => (
              <button
                key={hub}
                type="button"
                className={`etn-filter-chip ${busFromStop.toLowerCase() === hub.toLowerCase() ? 'etn-filter-chip--active' : ''}`}
                onClick={() => setBusFromStop(hub)}
              >
                {hub}
              </button>
            ))}
          </div>

          <p className="etn-section-sub" style={{ marginTop: '0.75rem' }}>
            Showing <strong>{officialBusMatches.items.length}</strong> of{' '}
            <strong>{officialBusMatches.total.toLocaleString()}</strong> official routes · Tap any route card to open full details right inside.
          </p>

          <div className="etn-dest-grid" style={{ marginTop: '0.75rem' }}>
            {officialBusMatches.items.map((routeTuple, idx) => {
              const [code, agency, from, to, stops] = routeTuple;
              const routeKey = `${code}|${from}|${to}|${idx}`;
              const isExpanded = expandedRouteKey === routeKey;
              const startTerminal = isExpanded && reverseBusDir ? to : from;
              const endTerminal = isExpanded && reverseBusDir ? from : to;

              return (
                <article
                  key={routeKey}
                  className="etn-dest-card"
                  style={{
                    borderColor: isExpanded ? '#800020' : undefined,
                    boxShadow: isExpanded ? '0 6px 20px rgba(128, 0, 32, 0.12)' : undefined,
                  }}
                >
                  <div className="etn-dest-card-top">
                    <span className="etn-dest-region">Route {code}</span>
                    <span className="etn-dest-cat">{agency}</span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem',
                      margin: '0.55rem 0',
                      paddingLeft: '0.75rem',
                      borderLeft: '2.5px solid #800020',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#800020' }}>
                        From
                      </div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1D1D1F', lineHeight: 1.3 }}>
                        {startTerminal}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#5A5A60' }}>
                        To
                      </div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1D1D1F', lineHeight: 1.3 }}>
                        {endTerminal}
                      </div>
                    </div>
                  </div>

                  <div className="etn-dest-meta">
                    <strong>Scheduled Stops:</strong> {stops > 0 ? `${stops} stops` : 'Official corridor'}
                  </div>

                  <div className="etn-dest-actions">
                    <button
                      type="button"
                      className="etn-btn-sm etn-btn-sm--link"
                      style={isExpanded ? { background: '#800020', color: '#F7F7F7', borderColor: '#800020' } : undefined}
                      aria-expanded={isExpanded}
                      onClick={() => {
                        if (isExpanded) {
                          setExpandedRouteKey(null);
                        } else {
                          setExpandedRouteKey(routeKey);
                          setReverseBusDir(false);
                        }
                      }}
                    >
                      {isExpanded ? 'Hide Details ▲' : 'View Route Details ▼'}
                    </button>
                  </div>

                  {isExpanded && (
                    <div
                      role="region"
                      aria-label={`Route ${code} Details`}
                      style={{
                        marginTop: '0.85rem',
                        paddingTop: '0.85rem',
                        borderTop: '1px solid #E3C2CB',
                      }}
                    >
                      <p className="etn-section-sub" style={{ marginBottom: '0.75rem', fontSize: '0.82rem' }}>
                        <strong>Operator:</strong> {activeBusNetwork.operator}
                        {activeBusNetwork.validUntil ? ` · Schedule valid up to ${activeBusNetwork.validUntil}` : ''}
                      </p>

                      <ol className="etn-rail-timeline" style={{ marginBottom: '0.85rem' }}>
                        <li className="etn-rail-stop">
                          <span className="etn-rail-dot etn-rail-dot--terminal" aria-hidden="true" />
                          <div className="etn-rail-stop-body">
                            <div className="etn-rail-stop-head">
                              <strong>{startTerminal}</strong>
                              <span className="etn-rail-km">Start</span>
                            </div>
                            <div className="etn-rail-stop-meta">Boarding Terminal · Route {code}</div>
                          </div>
                        </li>
                        <li className="etn-rail-stop">
                          <span className="etn-rail-dot" aria-hidden="true" />
                          <div className="etn-rail-stop-body">
                            <div className="etn-rail-stop-head">
                              <strong>
                                {stops > 2 ? `${stops - 2} Intermediate Stops` : 'Direct Official Corridor'}
                              </strong>
                              <span className="etn-rail-km">GTFS</span>
                            </div>
                            <div className="etn-rail-stop-meta">
                              Official scheduled corridor · Live GPS shown only when operator live feed is active
                            </div>
                          </div>
                        </li>
                        <li className="etn-rail-stop">
                          <span className="etn-rail-dot etn-rail-dot--terminal" aria-hidden="true" />
                          <div className="etn-rail-stop-body">
                            <div className="etn-rail-stop-head">
                              <strong>{endTerminal}</strong>
                              <span className="etn-rail-km">End</span>
                            </div>
                            <div className="etn-rail-stop-meta">Final Terminal · {agency}</div>
                          </div>
                        </li>
                      </ol>

                      <div className="etn-dest-actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                        <button
                          type="button"
                          className="etn-btn-sm"
                          onClick={() => setReverseBusDir((prev) => !prev)}
                        >
                          ⇄ Reverse
                        </button>
                        <Link
                          href={`/trip-planner?from=${encodeURIComponent(startTerminal)}&to=${encodeURIComponent(endTerminal)}&tab=buses`}
                          className="etn-btn-sm etn-btn-sm--link"
                        >
                          Plan Trip →
                        </Link>
                        <Link href="/live" className="etn-btn-sm etn-btn-sm--link">
                          Live Radar →
                        </Link>
                      </div>
                    </div>
                  )}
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
