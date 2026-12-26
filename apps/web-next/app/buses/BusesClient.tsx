'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getPartnerBookingOptions } from '../../../../packages/booking/src/partners';
import { OFFICIAL_BUS_NETWORKS, type CompactBusRouteTuple } from '../../../../packages/buses/data/official-buses.ts';
import { NearestBusWidget } from './NearestBusWidget';
import { QuickDatePills } from '../components/QuickDatePills';

type BusCoachType = 'All' | 'Volvo / Multi-Axle' | 'AC Sleeper' | 'State RTC';
type BusWorkspaceTab = 'city' | 'intercity';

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

const INITIAL_BUS_ROWS = 6;
const BUS_PAGE_STEP = 12;

export function BusesClient() {
  const searchParams = useSearchParams();
  const hasIntercityParams = Boolean(searchParams.get('from') || searchParams.get('to'));

  const [workspaceTab, setWorkspaceTab] = useState<BusWorkspaceTab>(
    hasIntercityParams ? 'intercity' : 'city',
  );
  const [fromCity, setFromCity] = useState(searchParams.get('from') ?? 'Delhi');
  const [toCity, setToCity] = useState(searchParams.get('to') ?? 'Jaipur');
  const [departDate, setDepartDate] = useState(searchParams.get('date') ?? '');
  const [guests, setGuests] = useState(Number(searchParams.get('guests') ?? '1') || 1);
  const [coachFilter, setCoachFilter] = useState<BusCoachType>('All');

  useEffect(() => {
    const f = searchParams.get('from');
    const t = searchParams.get('to');
    const d = searchParams.get('date');
    const g = searchParams.get('guests');
    if (f || t) setWorkspaceTab('intercity');
    if (f) setFromCity(f);
    if (t) setToCity(t);
    if (d) setDepartDate(d);
    if (g && Number(g) > 0) setGuests(Number(g));
  }, [searchParams]);

  const [activeBusNetId, setActiveBusNetId] = useState<string>(OFFICIAL_BUS_NETWORKS[0]?.id ?? 'delhi-dtc');
  const [busFromStop, setBusFromStop] = useState('');
  const [busToStop, setBusToStop] = useState('');
  const [busRouteCode, setBusRouteCode] = useState('');
  const [fromStopOpen, setFromStopOpen] = useState(false);
  const [toStopOpen, setToStopOpen] = useState(false);
  const [visibleBusLimit, setVisibleBusLimit] = useState(INITIAL_BUS_ROWS);
  const [expandedRouteKey, setExpandedRouteKey] = useState<string | null>(null);
  const [reverseBusDir, setReverseBusDir] = useState(false);

  const totalOfficialRoutes = useMemo(
    () => OFFICIAL_BUS_NETWORKS.reduce((sum, n) => sum + n.routes.length, 0),
    [],
  );

  const activeBusNetwork = useMemo(
    () => OFFICIAL_BUS_NETWORKS.find((n) => n.id === activeBusNetId) ?? OFFICIAL_BUS_NETWORKS[0],
    [activeBusNetId],
  );

  const busTerminalIndex = useMemo(() => {
    if (!activeBusNetwork) return [] as Array<{ name: string; count: number }>;
    const counts = new Map<string, number>();
    for (const [, , from, to] of activeBusNetwork.routes) {
      if (from) counts.set(from, (counts.get(from) ?? 0) + 1);
      if (to) counts.set(to, (counts.get(to) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [activeBusNetwork]);

  const fromStopSuggestions = useMemo(() => {
    const q = busFromStop.trim().toLowerCase();
    if (!q) return busTerminalIndex.slice(0, 7);
    return busTerminalIndex.filter((t) => t.name.toLowerCase().includes(q)).slice(0, 7);
  }, [busTerminalIndex, busFromStop]);

  const toStopSuggestions = useMemo(() => {
    const q = busToStop.trim().toLowerCase();
    if (!q) return busTerminalIndex.slice(0, 7);
    return busTerminalIndex.filter((t) => t.name.toLowerCase().includes(q)).slice(0, 7);
  }, [busTerminalIndex, busToStop]);

  const officialBusMatches = useMemo((): { total: number; items: readonly CompactBusRouteTuple[] } => {
    if (!activeBusNetwork) return { total: 0, items: [] };
    const qFrom = busFromStop.trim().toLowerCase();
    const qTo = busToStop.trim().toLowerCase();
    const qCode = busRouteCode.trim().toLowerCase();

    if (!qFrom && !qTo && !qCode) {
      return {
        total: activeBusNetwork.routes.length,
        items: activeBusNetwork.routes.slice(0, visibleBusLimit),
      };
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
    return { total: matched.length, items: matched.slice(0, visibleBusLimit) };
  }, [activeBusNetwork, busFromStop, busToStop, busRouteCode, visibleBusLimit]);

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
          <span className="etn-trust-badge etn-trust-badge--official">VERIFIED CITY &amp; INTERCITY</span>
        </div>
        <h1>City Bus Routes &amp; Intercity Coaches</h1>
        <p className="etn-mode-banner-sub">
          Switch between official city bus timetables and verified intercity coach partners in one tap.
        </p>
      </section>

      <div className="etn-seg-bar" role="tablist" aria-label="Bus Workspace Mode">
        <button
          type="button"
          role="tab"
          aria-selected={workspaceTab === 'city'}
          className={`etn-seg-btn ${workspaceTab === 'city' ? 'etn-seg-btn--active' : ''}`}
          onClick={() => setWorkspaceTab('city')}
        >
          <span>City &amp; State Buses</span>
          <span className="etn-seg-count">{totalOfficialRoutes.toLocaleString()}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={workspaceTab === 'intercity'}
          className={`etn-seg-btn ${workspaceTab === 'intercity' ? 'etn-seg-btn--active' : ''}`}
          onClick={() => setWorkspaceTab('intercity')}
        >
          <span>Intercity &amp; Partners</span>
          <span className="etn-seg-count">{POPULAR_BUS_ROUTES.length}</span>
        </button>
      </div>

      {workspaceTab === 'city' && activeBusNetwork && (
        <section className="etn-planner-card" aria-label="Official City and State Bus Directory">
          <div className="etn-planner-section-head">
            <div>
              <h2 className="etn-planner-card-title">
                {activeBusNetwork.name} ({activeBusNetwork.routes.length.toLocaleString()} Routes)
              </h2>
              <p className="etn-section-sub">
                {activeBusNetwork.totalStops.toLocaleString()} official stops · Search From Stop, To Stop, or Route #.
              </p>
            </div>
            <Link href="/live" className="etn-section-link">
              Live Radar →
            </Link>
          </div>

          <NearestBusWidget
            onSelectHub={(networkId, searchTerm) => {
              setActiveBusNetId(networkId);
              setBusFromStop(searchTerm);
              setBusToStop('');
              setBusRouteCode('');
              setVisibleBusLimit(INITIAL_BUS_ROWS);
              setExpandedRouteKey(null);
              setReverseBusDir(false);
            }}
          />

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
                  setVisibleBusLimit(INITIAL_BUS_ROWS);
                  setExpandedRouteKey(null);
                  setReverseBusDir(false);
                }}
              >
                {net.city} ({net.routes.length.toLocaleString()})
              </button>
            ))}
          </div>

          <div className="etn-planner-form-grid" style={{ marginTop: '0.75rem' }}>
            <div className="etn-planner-field" style={{ position: 'relative' }}>
              <span>From Stop</span>
              <input
                type="search"
                autoComplete="off"
                value={busFromStop}
                onFocus={() => setFromStopOpen(true)}
                onBlur={() => window.setTimeout(() => setFromStopOpen(false), 160)}
                onChange={(e) => {
                  setBusFromStop(e.target.value);
                  setVisibleBusLimit(INITIAL_BUS_ROWS);
                  setFromStopOpen(true);
                }}
                placeholder={
                  activeBusNetwork.id === 'delhi-dtc'
                    ? 'e.g. ISBT Kashmere Gate, Rohini'
                    : 'e.g. Panaji, Mapusa, Margao'
                }
              />
              {fromStopOpen && fromStopSuggestions.length > 0 && (
                <ul className="etn-suggest-list" role="listbox" aria-label="From bus stop suggestions">
                  {fromStopSuggestions.map((t) => (
                    <li key={t.name}>
                      <button
                        type="button"
                        className="etn-suggest-item"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setBusFromStop(t.name);
                          setVisibleBusLimit(INITIAL_BUS_ROWS);
                          setFromStopOpen(false);
                        }}
                      >
                        <span>{t.name}</span>
                        <span className="etn-suggest-sub">{t.count} routes</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="etn-planner-field" style={{ position: 'relative' }}>
              <span>To Stop</span>
              <input
                type="search"
                autoComplete="off"
                value={busToStop}
                onFocus={() => setToStopOpen(true)}
                onBlur={() => window.setTimeout(() => setToStopOpen(false), 160)}
                onChange={(e) => {
                  setBusToStop(e.target.value);
                  setVisibleBusLimit(INITIAL_BUS_ROWS);
                  setToStopOpen(true);
                }}
                placeholder={
                  activeBusNetwork.id === 'delhi-dtc'
                    ? 'e.g. Okhla, Dwarka, Nehru Place'
                    : 'e.g. Vasco, Calangute, Ponda'
                }
              />
              {toStopOpen && toStopSuggestions.length > 0 && (
                <ul className="etn-suggest-list" role="listbox" aria-label="To bus stop suggestions">
                  {toStopSuggestions.map((t) => (
                    <li key={t.name}>
                      <button
                        type="button"
                        className="etn-suggest-item"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setBusToStop(t.name);
                          setVisibleBusLimit(INITIAL_BUS_ROWS);
                          setToStopOpen(false);
                        }}
                      >
                        <span>{t.name}</span>
                        <span className="etn-suggest-sub">{t.count} routes</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <label className="etn-planner-field">
              <span>Route # (Optional)</span>
              <input
                type="search"
                value={busRouteCode}
                onChange={(e) => {
                  setBusRouteCode(e.target.value);
                  setVisibleBusLimit(INITIAL_BUS_ROWS);
                }}
                placeholder={activeBusNetwork.id === 'delhi-dtc' ? 'e.g. 044, 534, 764' : 'e.g. PNJ, PRV'}
              />
            </label>
            <div className="etn-planner-field" style={{ justifyContent: 'flex-end' }}>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="etn-btn-sm"
                  onClick={() => {
                    setBusFromStop(busToStop);
                    setBusToStop(busFromStop);
                  }}
                >
                  ⇄ Swap
                </button>
                {(busFromStop || busToStop || busRouteCode) && (
                  <button
                    type="button"
                    className="etn-btn-sm"
                    onClick={() => {
                      setBusFromStop('');
                      setBusToStop('');
                      setBusRouteCode('');
                      setVisibleBusLimit(INITIAL_BUS_ROWS);
                      setExpandedRouteKey(null);
                    }}
                  >
                    ✕ Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="etn-filter-row" style={{ marginTop: '0.6rem' }} aria-label="Quick Bus Hubs">
            {(activeBusNetwork.id === 'delhi-dtc'
              ? ['ISBT Kashmere Gate', 'Anand Vihar', 'Nehru Place', 'Dwarka', 'Rohini', 'Old Delhi']
              : ['Panaji', 'Mapusa', 'Margao', 'Vasco', 'Ponda']
            ).map((hub) => (
              <button
                key={hub}
                type="button"
                className={`etn-filter-chip ${busFromStop.toLowerCase() === hub.toLowerCase() ? 'etn-filter-chip--active' : ''}`}
                onClick={() => {
                  setBusFromStop(hub);
                  setVisibleBusLimit(INITIAL_BUS_ROWS);
                }}
              >
                {hub}
              </button>
            ))}
          </div>

          <p className="etn-section-sub" style={{ marginTop: '0.65rem' }}>
            Showing <strong>{officialBusMatches.items.length}</strong> of{' '}
            <strong>{officialBusMatches.total.toLocaleString()}</strong> routes · Tap any row to expand details.
          </p>

          <div className="etn-bus-list-stack">
            {officialBusMatches.items.map((routeTuple, idx) => {
              const [code, agency, from, to, stops] = routeTuple;
              const routeKey = `${code}|${from}|${to}|${idx}`;
              const isExpanded = expandedRouteKey === routeKey;
              const startTerminal = isExpanded && reverseBusDir ? to : from;
              const endTerminal = isExpanded && reverseBusDir ? from : to;

              return (
                <article
                  key={routeKey}
                  className={`etn-bus-row ${isExpanded ? 'etn-bus-row--open' : ''}`}
                >
                  <button
                    type="button"
                    className="etn-bus-row-head"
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
                    <div className="etn-bus-row-main">
                      <div className="etn-bus-row-badges">
                        <span className="etn-bus-code-pill">{code}</span>
                        <span className="etn-bus-agency-pill">{agency}</span>
                        <span className="etn-bus-stops-meta">
                          {stops > 0 ? `${stops} stops` : 'Official corridor'}
                        </span>
                      </div>
                      <div className="etn-bus-route-line">
                        <span>{startTerminal}</span>
                        <span className="etn-bus-arrow" aria-hidden="true">→</span>
                        <span>{endTerminal}</span>
                      </div>
                    </div>
                    <span className="etn-bus-chevron" aria-hidden="true">
                      {isExpanded ? '▲' : '▼'}
                    </span>
                  </button>

                  {isExpanded && (
                    <div
                      role="region"
                      aria-label={`Route ${code} Details`}
                      className="etn-bus-row-body"
                    >
                      <p className="etn-section-sub" style={{ marginBottom: '0.65rem', fontSize: '0.8rem' }}>
                        <strong>Operator:</strong> {activeBusNetwork.operator}
                        {activeBusNetwork.validUntil ? ` · Schedule valid up to ${activeBusNetwork.validUntil}` : ''}
                      </p>

                      <ol className="etn-rail-timeline" style={{ marginBottom: '0.75rem' }}>
                        <li className="etn-rail-stop">
                          <span className="etn-rail-dot etn-rail-dot--terminal" aria-hidden="true" />
                          <div className="etn-rail-stop-body">
                            <div className="etn-rail-stop-head">
                              <strong>{startTerminal}</strong>
                              <span className="etn-rail-km">From</span>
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
                              <span className="etn-rail-km">Official</span>
                            </div>
                            <div className="etn-rail-stop-meta">
                              Official scheduled corridor · Live GPS shown only when operator feed is active
                            </div>
                          </div>
                        </li>
                        <li className="etn-rail-stop">
                          <span className="etn-rail-dot etn-rail-dot--terminal" aria-hidden="true" />
                          <div className="etn-rail-stop-body">
                            <div className="etn-rail-stop-head">
                              <strong>{endTerminal}</strong>
                              <span className="etn-rail-km">To</span>
                            </div>
                            <div className="etn-rail-stop-meta">Final Terminal · {agency}</div>
                          </div>
                        </li>
                      </ol>

                      <div className="etn-dest-actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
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

          {officialBusMatches.total > officialBusMatches.items.length && (
            <div className="etn-show-more-bar">
              <button
                type="button"
                className="etn-show-more-btn"
                onClick={() => setVisibleBusLimit((prev) => prev + BUS_PAGE_STEP)}
              >
                Show More Routes (+{Math.min(BUS_PAGE_STEP, officialBusMatches.total - officialBusMatches.items.length)})
              </button>
              {visibleBusLimit > INITIAL_BUS_ROWS && (
                <button
                  type="button"
                  className="etn-btn-sm"
                  onClick={() => setVisibleBusLimit(INITIAL_BUS_ROWS)}
                >
                  Compact View
                </button>
              )}
            </div>
          )}

          <div className="etn-honest-callout" style={{ marginTop: '0.85rem' }}>
            <strong>Official Operator Attribution:</strong> {activeBusNetwork.licence}.
            {activeBusNetwork.validUntil ? ` Feed schedule window: up to ${activeBusNetwork.validUntil}.` : ''}
          </div>
        </section>
      )}

      {workspaceTab === 'intercity' && (
        <>
          <section className="etn-planner-card">
            <div className="etn-planner-section-head">
              <div>
                <h2 className="etn-planner-card-title">Search Intercity Buses</h2>
                <p className="etn-section-sub">
                  Check live seats on verified booking portals with zero markup.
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

            <QuickDatePills
              currentDate={departDate}
              onSelectDate={(iso) => setDepartDate(iso)}
              vaultEntry={{
                type: 'Bus',
                title: `${fromCity || 'Origin'} → ${toCity || 'Destination'} (${guests} Seat${guests > 1 ? 's' : ''})`,
                partner: 'Verified Bus Partners',
              }}
            />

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
                <h2 className="etn-planner-card-title">Popular Intercity Corridors</h2>
                <p className="etn-section-sub">
                  Filter by coach style and major boarding hubs.
                </p>
              </div>
              <Link href="/live" className="etn-section-link">
                Live Radar →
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

            <div className="etn-dest-grid" style={{ marginTop: '0.75rem' }}>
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
        </>
      )}
    </div>
  );
}
