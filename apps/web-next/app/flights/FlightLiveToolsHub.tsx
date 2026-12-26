'use client';

import { useState, type FormEvent } from 'react';

type FlightToolTab = 'status' | 'airport';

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

const POPULAR_AIRPORTS = [
  { code: 'DEL', label: 'Delhi (DEL)' },
  { code: 'BOM', label: 'Mumbai (BOM)' },
  { code: 'BLR', label: 'Bengaluru (BLR)' },
  { code: 'HYD', label: 'Hyderabad (HYD)' },
  { code: 'MAA', label: 'Chennai (MAA)' },
  { code: 'GOX', label: 'Goa Mopa (GOX)' },
  { code: 'DXB', label: 'Dubai (DXB)' },
  { code: 'SIN', label: 'Singapore (SIN)' },
] as const;

const SAMPLE_FLIGHTS = ['6E204', 'AI101', 'AI865', 'EK511'] as const;

function formatClock(raw: string | null): string {
  if (!raw) return '—';
  const match = raw.match(/(\d{2}:\d{2})/);
  return match ? match[1] : raw;
}

export function FlightLiveToolsHub() {
  const [activeTab, setActiveTab] = useState<FlightToolTab>('status');

  // Live Flight Status state
  const [flightInput, setFlightInput] = useState('6E204');
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [statusResult, setStatusResult] = useState<LiveFlightStatusData | null>(null);

  // Live Airport Board state
  const [airportInput, setAirportInput] = useState('DEL');
  const [boardMode, setBoardMode] = useState<'departures' | 'arrivals'>('departures');
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardError, setBoardError] = useState('');
  const [boardResult, setBoardResult] = useState<{
    airportCode: string;
    mode: 'departures' | 'arrivals';
    flights: AirportBoardRow[];
  } | null>(null);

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

  function onStatusSubmit(e: FormEvent) {
    e.preventDefault();
    void loadFlightStatus(flightInput);
  }

  function onBoardSubmit(e: FormEvent) {
    e.preventDefault();
    void loadAirportBoard(airportInput);
  }

  return (
    <section className="etn-rail-tools-hub" aria-label="Live Flight Tracker and Airport Board">
      <div className="etn-rail-tools-head">
        <div>
          <span className="etn-compare-badge">Live AirLabs API</span>
          <h2 className="etn-rail-tools-title">Live Flight Tracker &amp; Airport Departures Board</h2>
          <p className="etn-rail-tools-sub">
            Track real-time flight status, terminal/gate, delays, live altitude &amp; speed, or inspect any airport&apos;s live board.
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
            Live Flight Status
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
        </div>
      </div>

      {activeTab === 'status' ? (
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
                placeholder="Flight number (e.g. 6E204, AI101, EK511)"
                aria-label="Flight IATA number"
              />
            </div>
            <button type="submit" className="etn-rail-quick-btn" disabled={statusLoading}>
              {statusLoading ? 'Tracking…' : 'Track Flight'}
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
                    {statusResult.durationMinutes ? ` · ${Math.floor(statusResult.durationMinutes / 60)}h ${statusResult.durationMinutes % 60}m` : ''}
                  </p>
                </div>
                <div className="etn-pnr-result-badges">
                  <span className="etn-station-pf">{statusResult.status.toUpperCase()}</span>
                  {statusResult.aircraftIcao && (
                    <span className="etn-compare-preset">{statusResult.aircraftIcao}</span>
                  )}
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
                    <span>Live Altitude</span>
                    <strong>{Math.round(statusResult.altMeters * 3.28084).toLocaleString()} ft</strong>
                    <span>{statusResult.speedKmh ? `${Math.round(statusResult.speedKmh)} km/h` : 'Airborne'}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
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
                <span>{boardResult.flights.length} flights listed</span>
              </div>
              {boardResult.flights.length === 0 ? (
                <p className="etn-rail-tools-empty">
                  No upcoming flights returned for {boardResult.airportCode} in this window.
                </p>
              ) : (
                <div className="etn-station-board-list">
                  {boardResult.flights.map((f, idx) => (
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
    </section>
  );
}
