'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BOOKINGS_KEY, type BookingReference } from '../components/auth-store';

type FlightToolTab = 'status' | 'radar' | 'airport' | 'delays' | 'routes';

interface LiveFlightStatusData {
  flightIata: string;
  airlineName: string;
  airlineIata: string;
  status: string;
  depIata: string;
  depName: string;
  depTerminal: string | null;
  depGate: string | null;
  depTime: string | null;
  depEstimated: string | null;
  depDelayedMinutes: number | null;
  arrIata: string;
  arrName: string;
  arrTerminal: string | null;
  arrGate: string | null;
  arrBaggage: string | null;
  arrTime: string | null;
  arrEstimated: string | null;
  arrDelayedMinutes: number | null;
  durationMinutes: number | null;
  aircraftReg: string | null;
  aircraftIcao: string | null;
  lat: number | null;
  lng: number | null;
  altMeters: number | null;
  speedKmh: number | null;
  headingDeg: number | null;
}

interface AirportBoardRow {
  flightIata: string;
  airlineIata: string;
  counterpartIata: string;
  terminal: string | null;
  gate: string | null;
  scheduledTime: string | null;
  estimatedTime: string | null;
  delayMinutes: number | null;
  status: string;
}

interface RadarAircraft {
  hex: string;
  flightIata: string;
  airlineIata: string;
  regNumber: string | null;
  depIata: string | null;
  arrIata: string | null;
  lat: number;
  lng: number;
  altMeters: number | null;
  speedKmh: number | null;
  dirDeg: number | null;
  status: string;
}

interface DirectRouteItem {
  flightIata: string;
  airlineIata: string;
  depIata: string;
  arrIata: string;
  depTime: string | null;
  arrTime: string | null;
  durationMinutes: number | null;
  days: string[];
  aircraftIcao: string | null;
  depTerminal: string | null;
  arrTerminal: string | null;
}

const POPULAR_AIRPORTS = [
  { code: 'DEL', label: 'Delhi (DEL)' },
  { code: 'BOM', label: 'Mumbai (BOM)' },
  { code: 'BLR', label: 'Bengaluru (BLR)' },
  { code: 'HYD', label: 'Hyderabad (HYD)' },
  { code: 'MAA', label: 'Chennai (MAA)' },
  { code: 'CCU', label: 'Kolkata (CCU)' },
  { code: 'GOX', label: 'Goa (GOX)' },
  { code: 'DXB', label: 'Dubai (DXB)' },
] as const;

const SAMPLE_FLIGHTS = ['6E204', 'AI101', 'AI865', 'QP1120', 'EK511'] as const;

const RADAR_PRESETS = [
  { id: 'india', label: 'India Sky (Live)', param: '' },
  { id: '6E', label: 'IndiGo (6E)', param: 'airline=6E' },
  { id: 'AI', label: 'Air India (AI)', param: 'airline=AI' },
  { id: 'QP', label: 'Akasa (QP)', param: 'airline=QP' },
  { id: 'SG', label: 'SpiceJet (SG)', param: 'airline=SG' },
  { id: 'DEL', label: 'From DEL', param: 'airport=DEL' },
  { id: 'BOM', label: 'From BOM', param: 'airport=BOM' },
] as const;

const INDIA_HUB_PINS = [
  { code: 'DEL', lat: 28.5562, lng: 77.1 },
  { code: 'BOM', lat: 19.0896, lng: 72.8656 },
  { code: 'BLR', lat: 13.1986, lng: 77.7066 },
  { code: 'HYD', lat: 17.2403, lng: 78.4294 },
  { code: 'MAA', lat: 12.9941, lng: 80.1709 },
  { code: 'CCU', lat: 22.6547, lng: 88.4467 },
  { code: 'GOX', lat: 15.731, lng: 73.868 },
  { code: 'AMD', lat: 23.0772, lng: 72.6347 },
] as const;

function projectIndia(lat: number, lng: number): { x: number; y: number } {
  // Maps India bbox lat [6.5..35.5], lng [68.0..97.5] into SVG 600x340
  const x = ((lng - 68.0) / (97.5 - 68.0)) * 540 + 30;
  const y = ((35.5 - lat) / (35.5 - 6.5)) * 290 + 25;
  return {
    x: Math.max(18, Math.min(582, x)),
    y: Math.max(18, Math.min(322, y)),
  };
}

function formatClock(raw: string | null): string {
  if (!raw) return '—';
  const match = raw.match(/(\d{2}:\d{2})/);
  return match ? match[1] : raw;
}

function getProgressPct(status: string): number {
  const s = status.toLowerCase();
  if (s.includes('land') || s.includes('arrived')) return 100;
  if (s.includes('en-route') || s.includes('active') || s.includes('air')) return 56;
  if (s.includes('cancel')) return 0;
  return 12;
}

export function FlightLiveToolsHub({
  initialFrom = 'DEL',
  initialTo = 'GOX',
}: {
  initialFrom?: string;
  initialTo?: string;
}) {
  const [activeTab, setActiveTab] = useState<FlightToolTab>('status');

  // 1. Live Flight Status
  const [flightInput, setFlightInput] = useState('6E204');
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [statusResult, setStatusResult] = useState<LiveFlightStatusData | null>(null);
  const [savedFlight, setSavedFlight] = useState(false);

  // 2. Live Sky Radar
  const [radarPreset, setRadarPreset] = useState<string>('india');
  const [radarLoading, setRadarLoading] = useState(false);
  const [radarError, setRadarError] = useState('');
  const [radarData, setRadarData] = useState<{ filterLabel: string; aircraft: RadarAircraft[] } | null>(null);
  const [selectedPlane, setSelectedPlane] = useState<RadarAircraft | null>(null);

  // 3. Live Airport Board
  const [airportInput, setAirportInput] = useState('DEL');
  const [boardMode, setBoardMode] = useState<'departures' | 'arrivals'>('departures');
  const [boardFilter, setBoardFilter] = useState('');
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardError, setBoardError] = useState('');
  const [boardResult, setBoardResult] = useState<{
    airportCode: string;
    mode: 'departures' | 'arrivals';
    flights: AirportBoardRow[];
  } | null>(null);

  // 4. Live Delays (>30m)
  const [delayAirport, setDelayAirport] = useState('DEL');
  const [delayMode, setDelayMode] = useState<'departures' | 'arrivals'>('departures');
  const [delayLoading, setDelayLoading] = useState(false);
  const [delayError, setDelayError] = useState('');
  const [delayResult, setDelayResult] = useState<{
    airportCode: string;
    mode: 'departures' | 'arrivals';
    flights: AirportBoardRow[];
  } | null>(null);

  // 5. Direct Routes
  const [routeFrom, setRouteFrom] = useState(initialFrom || 'DEL');
  const [routeTo, setRouteTo] = useState(initialTo || 'GOX');
  const [routesLoading, setRoutesLoading] = useState(false);
  const [routesError, setRoutesError] = useState('');
  const [routesResult, setRoutesResult] = useState<{
    fromCode: string;
    toCode: string;
    routes: DirectRouteItem[];
  } | null>(null);

  useEffect(() => {
    if (initialFrom) setRouteFrom(initialFrom);
    if (initialTo) setRouteTo(initialTo);
  }, [initialFrom, initialTo]);

  async function loadFlightStatus(rawCode: string) {
    const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z0-9]{2,3}\d{1,5}$/.test(clean)) {
      setStatusError('Enter a valid flight number (e.g. 6E204, AI101, EK511).');
      return;
    }
    setFlightInput(clean);
    setActiveTab('status');
    setStatusLoading(true);
    setStatusError('');
    setSavedFlight(false);
    try {
      const res = await fetch(`/api/flights/tools?type=status&flight=${encodeURIComponent(clean)}`);
      const json = (await res.json()) as Partial<LiveFlightStatusData> & {
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        setStatusResult(null);
        setStatusError(json.message ?? 'Live flight status is temporarily unavailable.');
      } else {
        setStatusResult(json as LiveFlightStatusData);
      }
    } catch {
      setStatusResult(null);
      setStatusError('Could not load live flight status right now.');
    } finally {
      setStatusLoading(false);
    }
  }

  function saveCurrentFlightToVault() {
    if (!statusResult) return;
    try {
      const raw = window.localStorage.getItem(BOOKINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const existing: BookingReference[] = Array.isArray(parsed) ? parsed : [];
      const already = existing.some(
        (b) => b.refCode === statusResult.flightIata && b.type === 'Flight',
      );
      if (!already) {
        const entry: BookingReference = {
          id: `etn_flt_${Date.now().toString(36)}`,
          type: 'Flight',
          title: `${statusResult.flightIata} · ${statusResult.depIata} → ${statusResult.arrIata}`,
          refCode: statusResult.flightIata,
          travelDate: (statusResult.depTime ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10),
          partner: statusResult.airlineName,
        };
        window.localStorage.setItem(BOOKINGS_KEY, JSON.stringify([entry, ...existing].slice(0, 20)));
      }
      setSavedFlight(true);
    } catch {
      // ignore
    }
  }

  async function loadRadar(presetId: string) {
    const preset = RADAR_PRESETS.find((p) => p.id === presetId) ?? RADAR_PRESETS[0];
    setRadarPreset(preset.id);
    setRadarLoading(true);
    setRadarError('');
    setSelectedPlane(null);
    try {
      const url = preset.param
        ? `/api/flights/tools?type=radar&${preset.param}`
        : '/api/flights/tools?type=radar';
      const res = await fetch(url);
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        filterLabel?: string;
        aircraft?: RadarAircraft[];
      };
      if (!res.ok || !json.ok) {
        setRadarData(null);
        setRadarError(json.message ?? 'Live sky radar is temporarily unavailable.');
      } else {
        const list = Array.isArray(json.aircraft) ? json.aircraft : [];
        setRadarData({
          filterLabel: json.filterLabel ?? preset.label,
          aircraft: list,
        });
        if (list.length > 0) setSelectedPlane(list[0]);
      }
    } catch {
      setRadarData(null);
      setRadarError('Could not load live sky radar right now.');
    } finally {
      setRadarLoading(false);
    }
  }

  async function loadAirportBoard(rawCode: string, modeOverride?: 'departures' | 'arrivals') {
    const clean = rawCode.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    const chosenMode = modeOverride ?? boardMode;
    if (clean.length !== 3) {
      setBoardError('Enter a valid 3-letter airport IATA code (e.g. DEL, BOM, BLR).');
      return;
    }
    setAirportInput(clean);
    setBoardMode(chosenMode);
    setBoardLoading(true);
    setBoardError('');
    try {
      const res = await fetch(
        `/api/flights/tools?type=airport&code=${encodeURIComponent(clean)}&mode=${chosenMode}`,
      );
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        airportCode?: string;
        mode?: 'departures' | 'arrivals';
        flights?: AirportBoardRow[];
      };
      if (!res.ok || !json.ok) {
        setBoardResult(null);
        setBoardError(json.message ?? 'Live airport board is temporarily unavailable.');
      } else {
        setBoardResult({
          airportCode: json.airportCode ?? clean,
          mode: json.mode ?? chosenMode,
          flights: Array.isArray(json.flights) ? json.flights : [],
        });
      }
    } catch {
      setBoardResult(null);
      setBoardError('Could not load live airport board right now.');
    } finally {
      setBoardLoading(false);
    }
  }

  async function loadDelays(rawCode: string, modeOverride?: 'departures' | 'arrivals') {
    const clean = rawCode.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    const chosenMode = modeOverride ?? delayMode;
    if (clean.length !== 3) {
      setDelayError('Enter a valid 3-letter airport IATA code (e.g. DEL, BOM, BLR).');
      return;
    }
    setDelayAirport(clean);
    setDelayMode(chosenMode);
    setDelayLoading(true);
    setDelayError('');
    try {
      const res = await fetch(
        `/api/flights/tools?type=delays&code=${encodeURIComponent(clean)}&mode=${chosenMode}`,
      );
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        airportCode?: string;
        mode?: 'departures' | 'arrivals';
        flights?: AirportBoardRow[];
      };
      if (!res.ok || !json.ok) {
        setDelayResult(null);
        setDelayError(json.message ?? 'Live airport delays are temporarily unavailable.');
      } else {
        setDelayResult({
          airportCode: json.airportCode ?? clean,
          mode: json.mode ?? chosenMode,
          flights: Array.isArray(json.flights) ? json.flights : [],
        });
      }
    } catch {
      setDelayResult(null);
      setDelayError('Could not load live delays right now.');
    } finally {
      setDelayLoading(false);
    }
  }

  async function loadDirectRoutes(fromStr?: string, toStr?: string) {
    const f = (fromStr ?? routeFrom).trim();
    const t = (toStr ?? routeTo).trim();
    if (!f || !t) {
      setRoutesError('Enter From and To cities or IATA codes (e.g. DEL to GOX).');
      return;
    }
    setRoutesLoading(true);
    setRoutesError('');
    try {
      const res = await fetch(
        `/api/flights/tools?type=routes&from=${encodeURIComponent(f)}&to=${encodeURIComponent(t)}`,
      );
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        fromCode?: string;
        toCode?: string;
        routes?: DirectRouteItem[];
      };
      if (!res.ok || !json.ok) {
        setRoutesResult(null);
        setRoutesError(json.message ?? 'Direct flight routes are temporarily unavailable.');
      } else {
        setRoutesResult({
          fromCode: json.fromCode ?? f,
          toCode: json.toCode ?? t,
          routes: Array.isArray(json.routes) ? json.routes : [],
        });
      }
    } catch {
      setRoutesResult(null);
      setRoutesError('Could not load direct flight routes right now.');
    } finally {
      setRoutesLoading(false);
    }
  }

  const filteredBoardFlights = useMemo(() => {
    if (!boardResult) return [];
    const q = boardFilter.trim().toLowerCase();
    if (!q) return boardResult.flights;
    return boardResult.flights.filter(
      (f) =>
        f.flightIata.toLowerCase().includes(q) ||
        f.counterpartIata.toLowerCase().includes(q) ||
        (f.terminal ?? '').toLowerCase().includes(q) ||
        (f.gate ?? '').toLowerCase().includes(q),
    );
  }, [boardResult, boardFilter]);

  function onStatusSubmit(e: FormEvent) {
    e.preventDefault();
    void loadFlightStatus(flightInput);
  }

  function onBoardSubmit(e: FormEvent) {
    e.preventDefault();
    void loadAirportBoard(airportInput);
  }

  function onDelaySubmit(e: FormEvent) {
    e.preventDefault();
    void loadDelays(delayAirport);
  }

  function onRoutesSubmit(e: FormEvent) {
    e.preventDefault();
    void loadDirectRoutes();
  }

  return (
    <section
      id="flight-live-hub"
      className="etn-rail-tools-hub"
      aria-label="Interactive Live Flight Tracker, Sky Radar, Airport Board, Delays and Direct Routes"
    >
      <div className="etn-rail-tools-head">
        <div>
          <span className="etn-compare-badge">02 · Live AirLabs Command Hub</span>
          <h2 className="etn-rail-tools-title">Live Flight Tracker, Sky Radar, Airport Board &amp; Delays</h2>
          <p className="etn-rail-tools-sub">
            Track live flights with progress &amp; telemetry, tap live planes on the India sky radar, check airport boards, monitor 30m+ delays, or browse direct routes.
          </p>
        </div>
        <div className="etn-rail-hub-tabs" role="tablist" aria-label="Live flight tools">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'status'}
            className={`etn-rail-hub-tab ${activeTab === 'status' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => setActiveTab('status')}
          >
            Flight Status
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'radar'}
            className={`etn-rail-hub-tab ${activeTab === 'radar' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => {
              setActiveTab('radar');
              if (!radarData && !radarLoading) void loadRadar('india');
            }}
          >
            Live Sky Radar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'airport'}
            className={`etn-rail-hub-tab ${activeTab === 'airport' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => setActiveTab('airport')}
          >
            Airport Board
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'delays'}
            className={`etn-rail-hub-tab ${activeTab === 'delays' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => setActiveTab('delays')}
          >
            Delays (30m+)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'routes'}
            className={`etn-rail-hub-tab ${activeTab === 'routes' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => setActiveTab('routes')}
          >
            Direct Routes
          </button>
        </div>
      </div>

      {/* TAB 1: LIVE FLIGHT STATUS */}
      {activeTab === 'status' && (
        <div className="etn-rail-tools-body">
          <form className="etn-rail-quick-pnr" onSubmit={onStatusSubmit}>
            <div className="etn-rail-quick-input-wrap">
              <input
                type="text"
                maxLength={8}
                autoComplete="off"
                value={flightInput}
                onChange={(e) => {
                  setFlightInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                  if (statusError) setStatusError('');
                }}
                placeholder="Flight number (e.g. 6E204, AI101, QP1120, EK511)"
                aria-label="Flight IATA number"
              />
            </div>
            <button type="submit" className="etn-rail-quick-btn" disabled={statusLoading}>
              {statusLoading ? 'Tracking…' : 'Track Live Flight'}
            </button>
          </form>

          <div className="etn-rail-quick-links">
            {SAMPLE_FLIGHTS.map((code) => (
              <button
                key={code}
                type="button"
                className={`etn-compare-preset ${statusResult?.flightIata === code ? 'etn-compare-preset--active' : ''}`}
                onClick={() => void loadFlightStatus(code)}
              >
                {code}
              </button>
            ))}
          </div>

          {statusError && (
            <p className="etn-rail-quick-err" role="alert">
              {statusError}
            </p>
          )}

          {statusResult && (
            <div className="etn-pnr-result-card">
              <div className="etn-pnr-result-head">
                <div>
                  <span className="etn-station-train-num">{statusResult.flightIata}</span>{' '}
                  <strong>{statusResult.airlineName}</strong>
                  <p className="etn-pnr-result-route">
                    {statusResult.depName || statusResult.depIata} ({statusResult.depIata}) →{' '}
                    {statusResult.arrName || statusResult.arrIata} ({statusResult.arrIata})
                    {statusResult.durationMinutes
                      ? ` · ${Math.floor(statusResult.durationMinutes / 60)}h ${statusResult.durationMinutes % 60}m`
                      : ''}
                  </p>
                </div>
                <div className="etn-pnr-result-badges">
                  <span className="etn-station-pf">{statusResult.status.toUpperCase()}</span>
                  {statusResult.aircraftIcao && (
                    <span className="etn-compare-preset">{statusResult.aircraftIcao}</span>
                  )}
                  <button
                    type="button"
                    className="etn-compare-preset"
                    onClick={saveCurrentFlightToVault}
                  >
                    {savedFlight ? 'Saved ✓' : '+ Save to My Trips'}
                  </button>
                </div>
              </div>

              {/* Interactive Visual Flight Progress Track */}
              <div className="etn-flight-progress-box">
                <div className="etn-flight-progress-ends">
                  <strong>{statusResult.depIata}</strong>
                  <span>{statusResult.status.toUpperCase()}</span>
                  <strong>{statusResult.arrIata}</strong>
                </div>
                <div className="etn-flight-progress-track" aria-hidden="true">
                  <div
                    className="etn-flight-progress-fill"
                    style={{ width: `${getProgressPct(statusResult.status)}%` }}
                  />
                  <span
                    className="etn-flight-progress-plane"
                    style={{ left: `${getProgressPct(statusResult.status)}%` }}
                  >
                    ✈
                  </span>
                </div>
              </div>

              <div className="etn-delay-metrics">
                <div className="etn-delay-metric-card">
                  <span>Departure ({statusResult.depIata})</span>
                  <strong>{formatClock(statusResult.depEstimated ?? statusResult.depTime)}</strong>
                  <span>
                    {[
                      statusResult.depTerminal ? `T${statusResult.depTerminal}` : null,
                      statusResult.depGate ? `Gate ${statusResult.depGate}` : null,
                      statusResult.depDelayedMinutes && statusResult.depDelayedMinutes > 5
                        ? `+${Math.round(statusResult.depDelayedMinutes)}m late`
                        : 'On Schedule',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
                <div className="etn-delay-metric-card">
                  <span>Arrival ({statusResult.arrIata})</span>
                  <strong>{formatClock(statusResult.arrEstimated ?? statusResult.arrTime)}</strong>
                  <span>
                    {[
                      statusResult.arrTerminal ? `T${statusResult.arrTerminal}` : null,
                      statusResult.arrGate ? `Gate ${statusResult.arrGate}` : null,
                      statusResult.arrBaggage ? `Belt ${statusResult.arrBaggage}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Scheduled'}
                  </span>
                </div>
                {statusResult.altMeters !== null && (
                  <div className="etn-delay-metric-card">
                    <span>Live Altitude &amp; Speed</span>
                    <strong>{Math.round(statusResult.altMeters * 3.28084).toLocaleString()} ft</strong>
                    <span>
                      {statusResult.speedKmh ? `${Math.round(statusResult.speedKmh)} km/h` : 'Airborne'}
                      {statusResult.headingDeg !== null ? ` · HDG ${Math.round(statusResult.headingDeg)}°` : ''}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: LIVE INTERACTIVE SKY RADAR */}
      {activeTab === 'radar' && (
        <div className="etn-rail-tools-body">
          <div className="etn-rail-quick-links">
            {RADAR_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`etn-compare-preset ${radarPreset === p.id ? 'etn-compare-preset--active' : ''}`}
                onClick={() => void loadRadar(p.id)}
                disabled={radarLoading}
              >
                {p.label}
              </button>
            ))}
          </div>

          {radarError && (
            <p className="etn-rail-quick-err" role="alert">
              {radarError}
            </p>
          )}

          {radarLoading && (
            <p className="etn-rail-tools-empty">Scanning live airborne ADS-B transponders…</p>
          )}

          {radarData && !radarLoading && (
            <div className="etn-radar-wrap">
              <div className="etn-station-board-head">
                <strong>{radarData.filterLabel} · Live Sky Radar</strong>
                <span>{radarData.aircraft.length} live aircraft plotted (tap any plane)</span>
              </div>

              <div className="etn-radar-canvas-box">
                <svg
                  viewBox="0 0 600 340"
                  className="etn-radar-svg"
                  role="img"
                  aria-label="Interactive live aircraft radar map over India"
                >
                  {/* Radar Grid Rings */}
                  <rect x="0" y="0" width="600" height="340" fill="#ECECEC" rx="12" />
                  <circle cx="300" cy="170" r="65" fill="none" stroke="#D8D8DE" strokeDasharray="4 4" />
                  <circle cx="300" cy="170" r="130" fill="none" stroke="#D8D8DE" strokeDasharray="4 4" />
                  <circle cx="300" cy="170" r="195" fill="none" stroke="#D8D8DE" strokeDasharray="4 4" />
                  <line x1="300" y1="10" x2="300" y2="330" stroke="#DFDFE4" />
                  <line x1="20" y1="170" x2="580" y2="170" stroke="#DFDFE4" />

                  {/* Major Indian Airport Reference Pins */}
                  {INDIA_HUB_PINS.map((hub) => {
                    const pt = projectIndia(hub.lat, hub.lng);
                    return (
                      <g key={hub.code}>
                        <circle cx={pt.x} cy={pt.y} r="3" fill="#6E6E73" />
                        <text
                          x={pt.x + 6}
                          y={pt.y + 3}
                          fontSize="9"
                          fontWeight="600"
                          fill="#5A5A60"
                        >
                          {hub.code}
                        </text>
                      </g>
                    );
                  })}

                  {/* Interactive Clickable Live Aircraft */}
                  {radarData.aircraft.map((ac) => {
                    const pt = projectIndia(ac.lat, ac.lng);
                    const isSel = selectedPlane?.hex === ac.hex;
                    const rot = ac.dirDeg ?? 0;
                    const routeLabel =
                      ac.depIata && ac.arrIata ? `${ac.depIata} to ${ac.arrIata}` : 'Airborne';
                    return (
                      <g
                        key={ac.hex}
                        transform={`translate(${pt.x}, ${pt.y})`}
                        style={{ cursor: 'pointer' }}
                        role="button"
                        tabIndex={0}
                        aria-label={`Select flight ${ac.flightIata} (${routeLabel})`}
                        onClick={() => setSelectedPlane(ac)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedPlane(ac);
                          }
                        }}
                      >
                        <title>{`${ac.flightIata} · ${routeLabel}`}</title>
                        <circle
                          r={isSel ? 11 : 7}
                          fill={isSel ? '#800020' : 'rgba(128, 0, 32, 0.14)'}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={isSel ? '12' : '10'}
                          fill={isSel ? '#FFFFFF' : '#800020'}
                          transform={`rotate(${rot - 90})`}
                        >
                          ✈
                        </text>
                      </g>
                    );
                  })}
                </svg>
                {radarData.aircraft.length === 0 && (
                  <p className="etn-rail-tools-empty">
                    No airborne aircraft matched this filter right now — try India Sky (Live).
                  </p>
                )}
              </div>

              {selectedPlane && (
                <div className="etn-pnr-result-card">
                  <div className="etn-pnr-result-head">
                    <div>
                      <span className="etn-station-train-num">{selectedPlane.flightIata}</span>{' '}
                      <strong>
                        {selectedPlane.depIata && selectedPlane.arrIata
                          ? `${selectedPlane.depIata} → ${selectedPlane.arrIata}`
                          : selectedPlane.regNumber ?? 'Live Airborne'}
                      </strong>
                      <p className="etn-pnr-result-route">
                        GPS {selectedPlane.lat.toFixed(2)}°N, {selectedPlane.lng.toFixed(2)}°E
                        {selectedPlane.altMeters
                          ? ` · ${Math.round(selectedPlane.altMeters * 3.28084).toLocaleString()} ft`
                          : ''}
                        {selectedPlane.speedKmh ? ` · ${Math.round(selectedPlane.speedKmh)} km/h` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="etn-rail-quick-btn"
                      onClick={() => void loadFlightStatus(selectedPlane.flightIata)}
                    >
                      Track Full Status →
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LIVE AIRPORT BOARD */}
      {activeTab === 'airport' && (
        <div className="etn-rail-tools-body">
          <form className="etn-rail-quick-pnr" onSubmit={onBoardSubmit}>
            <div className="etn-rail-quick-input-wrap">
              <input
                type="text"
                maxLength={3}
                autoComplete="off"
                value={airportInput}
                onChange={(e) => {
                  setAirportInput(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''));
                  if (boardError) setBoardError('');
                }}
                placeholder="Airport IATA (e.g. DEL, BOM, BLR)"
                aria-label="Airport IATA code"
              />
            </div>
            <button type="submit" className="etn-rail-quick-btn" disabled={boardLoading}>
              {boardLoading ? 'Loading…' : 'Load Board'}
            </button>
          </form>

          <div className="etn-rail-quick-links">
            <button
              type="button"
              className={`etn-compare-preset ${boardMode === 'departures' ? 'etn-compare-preset--active' : ''}`}
              onClick={() => void loadAirportBoard(airportInput, 'departures')}
            >
              Departures
            </button>
            <button
              type="button"
              className={`etn-compare-preset ${boardMode === 'arrivals' ? 'etn-compare-preset--active' : ''}`}
              onClick={() => void loadAirportBoard(airportInput, 'arrivals')}
            >
              Arrivals
            </button>
            {POPULAR_AIRPORTS.map((ap) => (
              <button
                key={ap.code}
                type="button"
                className={`etn-compare-preset ${boardResult?.airportCode === ap.code ? 'etn-compare-preset--active' : ''}`}
                onClick={() => void loadAirportBoard(ap.code)}
              >
                {ap.label}
              </button>
            ))}
          </div>

          {boardError && (
            <p className="etn-rail-quick-err" role="alert">
              {boardError}
            </p>
          )}

          {boardResult && (
            <div className="etn-station-board-wrap">
              <div className="etn-station-board-head">
                <strong>
                  {boardResult.airportCode} · {boardResult.mode === 'arrivals' ? 'Live Arrivals' : 'Live Departures'}
                </strong>
                <span>{filteredBoardFlights.length} flights</span>
              </div>
              <input
                type="search"
                className="etn-board-filter-input"
                value={boardFilter}
                onChange={(e) => setBoardFilter(e.target.value)}
                placeholder="Filter by flight #, destination IATA, or terminal…"
                aria-label="Filter airport board flights"
              />
              {filteredBoardFlights.length === 0 ? (
                <p className="etn-rail-tools-empty">
                  No matching flights found for {boardResult.airportCode}.
                </p>
              ) : (
                <div className="etn-station-board-list">
                  {filteredBoardFlights.map((f, idx) => (
                    <div key={`${f.flightIata}-${idx}`} className="etn-station-board-row">
                      <div className="etn-station-board-main">
                        <span className="etn-station-train-num">{f.flightIata}</span>
                        <span className="etn-station-train-name">
                          {boardResult.mode === 'arrivals' ? `From ${f.counterpartIata}` : `To ${f.counterpartIata}`}
                        </span>
                      </div>
                      <div className="etn-station-board-meta">
                        <span>
                          <strong>{formatClock(f.estimatedTime ?? f.scheduledTime)}</strong>
                        </span>
                        {f.terminal && <span className="etn-station-pf">T{f.terminal}</span>}
                        {f.gate && <span className="etn-station-pf">Gate {f.gate}</span>}
                        <span
                          className={`etn-station-delay ${
                            f.delayMinutes !== null && f.delayMinutes > 15 ? 'etn-station-delay--late' : ''
                          }`}
                        >
                          {f.delayMinutes !== null && f.delayMinutes > 5
                            ? `+${f.delayMinutes}m late`
                            : f.status}
                        </span>
                        <button
                          type="button"
                          className="etn-compare-preset"
                          onClick={() => void loadFlightStatus(f.flightIata)}
                        >
                          Track →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: LIVE AIRPORT DELAYS (>30m) */}
      {activeTab === 'delays' && (
        <div className="etn-rail-tools-body">
          <form className="etn-rail-quick-pnr" onSubmit={onDelaySubmit}>
            <div className="etn-rail-quick-input-wrap">
              <input
                type="text"
                maxLength={3}
                autoComplete="off"
                value={delayAirport}
                onChange={(e) => {
                  setDelayAirport(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''));
                  if (delayError) setDelayError('');
                }}
                placeholder="Airport IATA (e.g. DEL, BOM, BLR)"
                aria-label="Airport code for live delays"
              />
            </div>
            <button type="submit" className="etn-rail-quick-btn" disabled={delayLoading}>
              {delayLoading ? 'Checking…' : 'Check 30m+ Delays'}
            </button>
          </form>

          <div className="etn-rail-quick-links">
            <button
              type="button"
              className={`etn-compare-preset ${delayMode === 'departures' ? 'etn-compare-preset--active' : ''}`}
              onClick={() => void loadDelays(delayAirport, 'departures')}
            >
              Delayed Departures
            </button>
            <button
              type="button"
              className={`etn-compare-preset ${delayMode === 'arrivals' ? 'etn-compare-preset--active' : ''}`}
              onClick={() => void loadDelays(delayAirport, 'arrivals')}
            >
              Delayed Arrivals
            </button>
            {POPULAR_AIRPORTS.slice(0, 6).map((ap) => (
              <button
                key={ap.code}
                type="button"
                className={`etn-compare-preset ${delayResult?.airportCode === ap.code ? 'etn-compare-preset--active' : ''}`}
                onClick={() => void loadDelays(ap.code)}
              >
                {ap.label}
              </button>
            ))}
          </div>

          {delayError && (
            <p className="etn-rail-quick-err" role="alert">
              {delayError}
            </p>
          )}

          {delayResult && (
            <div className="etn-station-board-wrap">
              <div className="etn-station-board-head">
                <strong>
                  {delayResult.airportCode} · Live Delays ({delayResult.mode})
                </strong>
                <span>{delayResult.flights.length} flights delayed &gt;30m</span>
              </div>
              {delayResult.flights.length === 0 ? (
                <p className="etn-rail-tools-empty">
                  Good news — no flights delayed over 30 minutes right now at {delayResult.airportCode}.
                </p>
              ) : (
                <div className="etn-station-board-list">
                  {delayResult.flights.map((f, idx) => (
                    <div key={`${f.flightIata}-${idx}`} className="etn-station-board-row">
                      <div className="etn-station-board-main">
                        <span className="etn-station-train-num">{f.flightIata}</span>
                        <span className="etn-station-train-name">
                          {delayResult.mode === 'arrivals' ? `From ${f.counterpartIata}` : `To ${f.counterpartIata}`}
                        </span>
                      </div>
                      <div className="etn-station-board-meta">
                        <span>Sch: {formatClock(f.scheduledTime)} → Est: <strong>{formatClock(f.estimatedTime)}</strong></span>
                        <span className="etn-station-delay etn-station-delay--late">
                          +{f.delayMinutes ?? 30}m late
                        </span>
                        <button
                          type="button"
                          className="etn-compare-preset"
                          onClick={() => void loadFlightStatus(f.flightIata)}
                        >
                          Track →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: DIRECT AIRLINE ROUTES & WEEKLY SCHEDULES */}
      {activeTab === 'routes' && (
        <div className="etn-rail-tools-body">
          <form className="etn-rail-quick-pnr" onSubmit={onRoutesSubmit}>
            <div className="etn-rail-quick-input-wrap">
              <input
                type="text"
                value={routeFrom}
                onChange={(e) => setRouteFrom(e.target.value)}
                placeholder="From (e.g. DEL / Delhi)"
                aria-label="Origin airport"
              />
            </div>
            <div className="etn-rail-quick-input-wrap">
              <input
                type="text"
                value={routeTo}
                onChange={(e) => setRouteTo(e.target.value)}
                placeholder="To (e.g. GOX / Dubai)"
                aria-label="Destination airport"
              />
            </div>
            <button type="submit" className="etn-rail-quick-btn" disabled={routesLoading}>
              {routesLoading ? 'Searching…' : 'Show Direct Flights'}
            </button>
          </form>

          {routesError && (
            <p className="etn-rail-quick-err" role="alert">
              {routesError}
            </p>
          )}

          {routesResult && (
            <div className="etn-station-board-wrap">
              <div className="etn-station-board-head">
                <strong>
                  {routesResult.fromCode} → {routesResult.toCode} · Nonstop Schedule Directory
                </strong>
                <span>{routesResult.routes.length} direct flights</span>
              </div>
              {routesResult.routes.length === 0 ? (
                <p className="etn-rail-tools-empty">
                  No direct nonstop flights listed between {routesResult.fromCode} and {routesResult.toCode}.
                </p>
              ) : (
                <div className="etn-station-board-list">
                  {routesResult.routes.map((rt, idx) => (
                    <div key={`${rt.flightIata}-${idx}`} className="etn-station-board-row">
                      <div className="etn-station-board-main">
                        <span className="etn-station-train-num">{rt.flightIata}</span>
                        <span className="etn-station-train-name">
                          {rt.depTime ?? '—'} → {rt.arrTime ?? '—'}
                          {rt.durationMinutes
                            ? ` (${Math.floor(rt.durationMinutes / 60)}h ${rt.durationMinutes % 60}m)`
                            : ''}
                        </span>
                      </div>
                      <div className="etn-station-board-meta">
                        {rt.depTerminal && <span className="etn-station-pf">Dep T{rt.depTerminal}</span>}
                        {rt.aircraftIcao && <span className="etn-station-pf">{rt.aircraftIcao}</span>}
                        {rt.days.length > 0 && (
                          <span>{rt.days.length === 7 ? 'Daily' : rt.days.join(', ')}</span>
                        )}
                        <button
                          type="button"
                          className="etn-compare-preset"
                          onClick={() => void loadFlightStatus(rt.flightIata)}
                        >
                          Track →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
