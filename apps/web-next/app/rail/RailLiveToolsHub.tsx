'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';

type ToolTab = 'station' | 'exceptions' | 'delay' | 'coaches';

interface CoachPositionItem {
  position: number;
  code: string;
  coachClass: string;
  label: string;
}

interface CoachCompositionData {
  trainNumber: string;
  trainName: string;
  totalCoaches: number;
  coaches: CoachPositionItem[];
  classSummary: string[];
  reversalStations: string[];
}

interface StationBoardTrain {
  number: string;
  name: string;
  scheduledArrival: string | null;
  scheduledDeparture: string | null;
  expectedArrival: string | null;
  expectedDeparture: string | null;
  delayMinutes: number | null;
  platform: string | null;
  status: string;
}

interface ExceptionItem {
  number: string;
  name: string;
  category: string;
  route: string | null;
  detail: string | null;
}

interface DelayReportData {
  trainNumber: string;
  trainName: string;
  averageDelayMinutes: number | null;
  onTimePercentage: number | null;
  maxDelayMinutes: number | null;
  sampleRuns: number | null;
  stations: Array<{ code: string; name: string; avgDelayMinutes: number | null }>;
}

const POPULAR_STATIONS = [
  { code: 'NDLS', label: 'New Delhi (NDLS)' },
  { code: 'MMCT', label: 'Mumbai Central (MMCT)' },
  { code: 'CSMT', label: 'Mumbai CSMT' },
  { code: 'HWH', label: 'Howrah (HWH)' },
  { code: 'SBC', label: 'Bengaluru (SBC)' },
  { code: 'MAS', label: 'Chennai (MAS)' },
  { code: 'CNB', label: 'Kanpur (CNB)' },
  { code: 'PUNE', label: 'Pune (PUNE)' },
] as const;

const POPULAR_DELAY_TRAINS = [
  { number: '12951', label: '12951 Tejas Rajdhani' },
  { number: '12919', label: '12919 Malwa Express' },
  { number: '12301', label: '12301 Howrah Rajdhani' },
  { number: '12002', label: '12002 Bhopal Shatabdi' },
] as const;

export function RailLiveToolsHub({ initialTrainNumber = '' }: { initialTrainNumber?: string }) {
  const [activeTab, setActiveTab] = useState<ToolTab>('station');

  // Live Station Board state
  const [stationInput, setStationInput] = useState('NDLS');
  const [stationLoading, setStationLoading] = useState(false);
  const [stationError, setStationError] = useState('');
  const [stationResult, setStationResult] = useState<{
    stationCode: string;
    stationName: string;
    trains: StationBoardTrain[];
  } | null>(null);

  // Cancelled & Diverted state
  const [excLoading, setExcLoading] = useState(false);
  const [excError, setExcError] = useState('');
  const [excLoaded, setExcLoaded] = useState(false);
  const [excItems, setExcItems] = useState<ExceptionItem[]>([]);
  const [excQuery, setExcQuery] = useState('');
  const [excFilter, setExcFilter] = useState<'all' | 'cancelled' | 'diverted' | 'rescheduled'>('all');

  // Delay / Punctuality Report state
  const [delayInput, setDelayInput] = useState(initialTrainNumber || '12951');
  const [delayLoading, setDelayLoading] = useState(false);
  const [delayError, setDelayError] = useState('');
  const [delayResult, setDelayResult] = useState<DelayReportData | null>(null);

  // Live Coach Position & Rake Layout state
  const [coachInput, setCoachInput] = useState(initialTrainNumber || '12951');
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState('');
  const [coachResult, setCoachResult] = useState<CoachCompositionData | null>(null);

  async function loadStationBoard(rawCode: string) {
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length < 2 || code.length > 6) {
      setStationError('Enter a valid station code (e.g. NDLS, MMCT, HWH, SBC).');
      return;
    }
    setStationInput(code);
    setStationLoading(true);
    setStationError('');
    try {
      const res = await fetch(`/api/rail/tools?type=station&code=${encodeURIComponent(code)}`);
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        stationCode?: string;
        stationName?: string;
        trains?: StationBoardTrain[];
      };
      if (!res.ok || !json.ok) {
        setStationError(json.message ?? 'Live station board is temporarily unavailable.');
        setStationResult(null);
      } else {
        setStationResult({
          stationCode: json.stationCode ?? code,
          stationName: json.stationName ?? code,
          trains: Array.isArray(json.trains) ? json.trains : [],
        });
      }
    } catch {
      setStationError('Could not load live station board right now. Please try again.');
    } finally {
      setStationLoading(false);
    }
  }

  async function loadExceptions() {
    setExcLoading(true);
    setExcError('');
    try {
      const res = await fetch('/api/rail/tools?type=exceptions');
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        items?: ExceptionItem[];
      };
      if (!res.ok || !json.ok) {
        setExcError(json.message ?? 'Cancelled & diverted train list is temporarily unavailable.');
      } else {
        setExcItems(Array.isArray(json.items) ? json.items : []);
        setExcLoaded(true);
      }
    } catch {
      setExcError('Could not fetch today’s train alerts right now.');
    } finally {
      setExcLoading(false);
    }
  }

  async function loadDelayReport(rawTrain: string) {
    const digits = rawTrain.replace(/\D/g, '').slice(0, 5);
    if (digits.length !== 5) {
      setDelayError('Enter a valid 5-digit Indian Railways train number.');
      return;
    }
    setDelayInput(digits);
    setDelayLoading(true);
    setDelayError('');
    try {
      const res = await fetch(`/api/rail/tools?type=delay&train=${encodeURIComponent(digits)}`);
      const json = (await res.json()) as Partial<DelayReportData> & {
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        setDelayError(json.message ?? 'Punctuality report is temporarily unavailable.');
        setDelayResult(null);
      } else {
        setDelayResult({
          trainNumber: json.trainNumber ?? digits,
          trainName: json.trainName ?? `Train ${digits}`,
          averageDelayMinutes: json.averageDelayMinutes ?? null,
          onTimePercentage: json.onTimePercentage ?? null,
          maxDelayMinutes: json.maxDelayMinutes ?? null,
          sampleRuns: json.sampleRuns ?? null,
          stations: Array.isArray(json.stations) ? json.stations : [],
        });
      }
    } catch {
      setDelayError('Could not load train punctuality report right now.');
    } finally {
      setDelayLoading(false);
    }
  }

  async function loadCoachLayout(rawTrain: string) {
    const digits = rawTrain.replace(/\D/g, '').slice(0, 5);
    if (digits.length !== 5) {
      setCoachError('Enter a valid 5-digit Indian Railways train number.');
      return;
    }
    setCoachInput(digits);
    setCoachLoading(true);
    setCoachError('');
    try {
      const res = await fetch(`/api/rail/tools?type=coaches&train=${encodeURIComponent(digits)}`);
      const json = (await res.json()) as Partial<CoachCompositionData> & {
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        setCoachError(json.message ?? 'Coach layout is temporarily unavailable for this train.');
        setCoachResult(null);
      } else {
        setCoachResult({
          trainNumber: json.trainNumber ?? digits,
          trainName: json.trainName ?? `Train ${digits}`,
          totalCoaches: json.totalCoaches ?? (Array.isArray(json.coaches) ? json.coaches.length : 0),
          coaches: Array.isArray(json.coaches) ? json.coaches : [],
          classSummary: Array.isArray(json.classSummary) ? json.classSummary : [],
          reversalStations: Array.isArray(json.reversalStations) ? json.reversalStations : [],
        });
      }
    } catch {
      setCoachError('Could not load coach position layout right now.');
    } finally {
      setCoachLoading(false);
    }
  }

  function onStationSubmit(e: FormEvent) {
    e.preventDefault();
    void loadStationBoard(stationInput);
  }

  function onDelaySubmit(e: FormEvent) {
    e.preventDefault();
    void loadDelayReport(delayInput);
  }

  function onCoachSubmit(e: FormEvent) {
    e.preventDefault();
    void loadCoachLayout(coachInput);
  }

  const filteredExceptions = excItems.filter((item) => {
    const cat = item.category.toLowerCase();
    if (excFilter === 'cancelled' && !cat.includes('cancel')) return false;
    if (excFilter === 'diverted' && !cat.includes('divert')) return false;
    if (excFilter === 'rescheduled' && !cat.includes('resched')) return false;
    const q = excQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.number.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      (item.route ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <section className="etn-rail-tools-hub" aria-label="Live Station Board, Train Alerts and Punctuality">
      <div className="etn-rail-tools-head">
        <div>
          <span className="etn-compare-badge">Live Rail Tools</span>
          <h2 className="etn-rail-tools-title">Station Board, Cancelled Trains &amp; Punctuality</h2>
          <p className="etn-rail-tools-sub">
            Check live platform arrivals at any station, today&apos;s cancelled or diverted trains, and historical delay trends.
          </p>
        </div>
        <div className="etn-rail-hub-tabs" role="tablist" aria-label="Rail live tools">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'station'}
            className={`etn-rail-hub-tab ${activeTab === 'station' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => setActiveTab('station')}
          >
            Live Station
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'exceptions'}
            className={`etn-rail-hub-tab ${activeTab === 'exceptions' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => {
              setActiveTab('exceptions');
              if (!excLoaded && !excLoading) {
                void loadExceptions();
              }
            }}
          >
            Cancelled / Diverted
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'delay'}
            className={`etn-rail-hub-tab ${activeTab === 'delay' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => setActiveTab('delay')}
          >
            Delay Report
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'coaches'}
            className={`etn-rail-hub-tab ${activeTab === 'coaches' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => setActiveTab('coaches')}
          >
            Coach Layout
          </button>
        </div>
      </div>

      {activeTab === 'station' && (
        <div className="etn-rail-tools-body">
          <form className="etn-rail-quick-pnr" onSubmit={onStationSubmit}>
            <div className="etn-rail-quick-input-wrap">
              <input
                type="text"
                maxLength={6}
                autoComplete="off"
                value={stationInput}
                onChange={(e) => {
                  setStationInput(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''));
                  if (stationError) setStationError('');
                }}
                placeholder="Station code (e.g. NDLS, MMCT, HWH)"
                aria-label="Station code"
              />
            </div>
            <button type="submit" className="etn-rail-quick-btn" disabled={stationLoading}>
              {stationLoading ? 'Loading…' : 'Check Live Board'}
            </button>
          </form>

          <div className="etn-rail-quick-links">
            {POPULAR_STATIONS.map((st) => (
              <button
                key={st.code}
                type="button"
                className={`etn-compare-preset ${stationResult?.stationCode === st.code ? 'etn-compare-preset--active' : ''}`}
                onClick={() => void loadStationBoard(st.code)}
              >
                {st.label}
              </button>
            ))}
          </div>

          {stationError && (
            <p className="etn-rail-quick-err" role="alert">
              {stationError}
            </p>
          )}

          {stationResult && (
            <div className="etn-station-board-wrap">
              <div className="etn-station-board-head">
                <strong>
                  {stationResult.stationName} ({stationResult.stationCode})
                </strong>
                <span>{stationResult.trains.length} trains listed</span>
              </div>
              {stationResult.trains.length === 0 ? (
                <p className="etn-rail-tools-empty">
                  No upcoming trains returned for {stationResult.stationCode} in this window.
                </p>
              ) : (
                <div className="etn-station-board-list">
                  {stationResult.trains.map((t, idx) => (
                    <div key={`${t.number}-${idx}`} className="etn-station-board-row">
                      <div className="etn-station-board-main">
                        <span className="etn-station-train-num">{t.number || '—'}</span>
                        <span className="etn-station-train-name">{t.name}</span>
                      </div>
                      <div className="etn-station-board-meta">
                        <span>
                          Arr: <strong>{t.expectedArrival ?? t.scheduledArrival ?? '—'}</strong> · Dep:{' '}
                          <strong>{t.expectedDeparture ?? t.scheduledDeparture ?? '—'}</strong>
                        </span>
                        {t.platform && <span className="etn-station-pf">PF {t.platform}</span>}
                        <span
                          className={`etn-station-delay ${
                            t.delayMinutes !== null && t.delayMinutes > 10 ? 'etn-station-delay--late' : ''
                          }`}
                        >
                          {t.delayMinutes !== null
                            ? t.delayMinutes <= 2
                              ? 'On Time'
                              : `+${t.delayMinutes}m late`
                            : t.status}
                        </span>
                        {/^\d{5}$/.test(t.number) && (
                          <Link href={`/rail?train=${t.number}`} className="etn-compare-preset">
                            Track →
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'exceptions' && (
        <div className="etn-rail-tools-body">
          <div className="etn-rail-quick-pnr">
            <div className="etn-rail-quick-input-wrap">
              <input
                type="search"
                value={excQuery}
                onChange={(e) => setExcQuery(e.target.value)}
                placeholder="Filter by train number, name, or route…"
                aria-label="Filter cancelled or diverted trains"
              />
            </div>
            <button
              type="button"
              className="etn-rail-quick-btn"
              onClick={() => void loadExceptions()}
              disabled={excLoading}
            >
              {excLoading ? 'Refreshing…' : 'Refresh List'}
            </button>
          </div>

          <div className="etn-rail-quick-links">
            {(['all', 'cancelled', 'diverted', 'rescheduled'] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={`etn-compare-preset ${excFilter === f ? 'etn-compare-preset--active' : ''}`}
                onClick={() => setExcFilter(f)}
              >
                {f === 'all'
                  ? `All (${excItems.length})`
                  : f === 'cancelled'
                    ? 'Cancelled'
                    : f === 'diverted'
                      ? 'Diverted'
                      : 'Rescheduled'}
              </button>
            ))}
          </div>

          {excError && (
            <p className="etn-rail-quick-err" role="alert">
              {excError}
            </p>
          )}

          {excLoaded && !excError && (
            <div className="etn-station-board-list">
              {filteredExceptions.length === 0 ? (
                <p className="etn-rail-tools-empty">
                  No matching cancelled or diverted trains found for this filter.
                </p>
              ) : (
                filteredExceptions.slice(0, 20).map((item, idx) => (
                  <div key={`${item.number}-${idx}`} className="etn-station-board-row">
                    <div className="etn-station-board-main">
                      <span className="etn-station-train-num">{item.number || '—'}</span>
                      <span className="etn-station-train-name">{item.name}</span>
                      <span className="etn-station-delay etn-station-delay--late">{item.category}</span>
                    </div>
                    {(item.route || item.detail) && (
                      <div className="etn-station-board-meta">
                        {item.route && <span>{item.route}</span>}
                        {item.detail && <span>{item.detail}</span>}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'delay' && (
        <div className="etn-rail-tools-body">
          <form className="etn-rail-quick-pnr" onSubmit={onDelaySubmit}>
            <div className="etn-rail-quick-input-wrap">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={5}
                autoComplete="off"
                value={delayInput}
                onChange={(e) => {
                  setDelayInput(e.target.value.replace(/\D/g, '').slice(0, 5));
                  if (delayError) setDelayError('');
                }}
                placeholder="5-digit train number (e.g. 12951)"
                aria-label="5-digit train number for punctuality report"
              />
            </div>
            <button type="submit" className="etn-rail-quick-btn" disabled={delayLoading}>
              {delayLoading ? 'Checking…' : 'Check Punctuality'}
            </button>
          </form>

          <div className="etn-rail-quick-links">
            {POPULAR_DELAY_TRAINS.map((tr) => (
              <button
                key={tr.number}
                type="button"
                className={`etn-compare-preset ${delayResult?.trainNumber === tr.number ? 'etn-compare-preset--active' : ''}`}
                onClick={() => void loadDelayReport(tr.number)}
              >
                {tr.label}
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
                  {delayResult.trainNumber} · {delayResult.trainName}
                </strong>
                <Link href={`/rail?train=${delayResult.trainNumber}`} className="etn-compare-preset">
                  Track Live →
                </Link>
              </div>
              <div className="etn-delay-metrics">
                <div className="etn-delay-metric-card">
                  <span>Average Delay</span>
                  <strong>
                    {delayResult.averageDelayMinutes !== null
                      ? delayResult.averageDelayMinutes <= 2
                        ? 'On Time'
                        : `${delayResult.averageDelayMinutes} min`
                      : 'N/A'}
                  </strong>
                </div>
                <div className="etn-delay-metric-card">
                  <span>On-Time Score</span>
                  <strong>
                    {delayResult.onTimePercentage !== null ? `${delayResult.onTimePercentage}%` : 'N/A'}
                  </strong>
                </div>
                <div className="etn-delay-metric-card">
                  <span>Max Observed Delay</span>
                  <strong>
                    {delayResult.maxDelayMinutes !== null ? `${delayResult.maxDelayMinutes} min` : 'N/A'}
                  </strong>
                </div>
                {delayResult.sampleRuns !== null && (
                  <div className="etn-delay-metric-card">
                    <span>Runs Analyzed</span>
                    <strong>{delayResult.sampleRuns}</strong>
                  </div>
                )}
              </div>

              {delayResult.stations.length > 0 && (
                <div className="etn-station-board-list">
                  {delayResult.stations.map((s, idx) => (
                    <div key={`${s.code}-${idx}`} className="etn-station-board-row">
                      <div className="etn-station-board-main">
                        <span className="etn-station-train-num">{s.code || '—'}</span>
                        <span className="etn-station-train-name">{s.name}</span>
                      </div>
                      <span
                        className={`etn-station-delay ${
                          s.avgDelayMinutes !== null && s.avgDelayMinutes > 15
                            ? 'etn-station-delay--late'
                            : ''
                        }`}
                      >
                        {s.avgDelayMinutes !== null
                          ? s.avgDelayMinutes <= 2
                            ? 'Usually On Time'
                            : `Avg +${Math.round(s.avgDelayMinutes)}m`
                          : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'coaches' && (
        <div className="etn-rail-tools-body">
          <form className="etn-rail-quick-pnr" onSubmit={onCoachSubmit}>
            <div className="etn-rail-quick-input-wrap">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={5}
                autoComplete="off"
                value={coachInput}
                onChange={(e) => {
                  setCoachInput(e.target.value.replace(/\D/g, '').slice(0, 5));
                  if (coachError) setCoachError('');
                }}
                placeholder="5-digit train number (e.g. 12951)"
                aria-label="5-digit train number for coach layout"
              />
            </div>
            <button type="submit" className="etn-rail-quick-btn" disabled={coachLoading}>
              {coachLoading ? 'Loading…' : 'Show Coach Order'}
            </button>
          </form>

          <div className="etn-rail-quick-links">
            {POPULAR_DELAY_TRAINS.map((tr) => (
              <button
                key={tr.number}
                type="button"
                className={`etn-compare-preset ${coachResult?.trainNumber === tr.number ? 'etn-compare-preset--active' : ''}`}
                onClick={() => void loadCoachLayout(tr.number)}
              >
                {tr.label}
              </button>
            ))}
          </div>

          {coachError && (
            <p className="etn-rail-quick-err" role="alert">
              {coachError}
            </p>
          )}

          {coachResult && (
            <div className="etn-station-board-wrap">
              <div className="etn-station-board-head">
                <strong>
                  {coachResult.trainNumber} · {coachResult.trainName}
                </strong>
                <span>{coachResult.totalCoaches} coaches (from Engine)</span>
              </div>
              {coachResult.coaches.length === 0 ? (
                <p className="etn-rail-tools-empty">Coach rake sequence is not available for this train.</p>
              ) : (
                <div className="etn-coach-rake-strip" role="list" aria-label="Coach sequence from locomotive">
                  {coachResult.coaches.map((c) => (
                    <div
                      key={`${c.position}-${c.code}`}
                      role="listitem"
                      className={`etn-coach-box ${
                        c.code.toUpperCase().includes('ENG') || c.coachClass.toUpperCase() === 'LOCO'
                          ? 'etn-coach-box--engine'
                          : ''
                      }`}
                    >
                      <span className="etn-coach-pos">#{c.position}</span>
                      <strong className="etn-coach-code">{c.code}</strong>
                      <span className="etn-coach-cls">{c.coachClass}</span>
                    </div>
                  ))}
                </div>
              )}
              {coachResult.reversalStations.length > 0 && (
                <p className="etn-pnr-source-note">
                  Loco reversal stations: {coachResult.reversalStations.join(', ')}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
