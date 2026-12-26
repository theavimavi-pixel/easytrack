'use client';

import { useEffect, useState } from 'react';

type TrustLabel =
  | 'VERIFIED_LIVE_GPS'
  | 'OFFICIAL_API'
  | 'OPERATOR_REPORTED'
  | 'THIRD_PARTY_CROWDSOURCED'
  | 'SCHEDULED'
  | 'PREDICTED'
  | 'DATA_UNAVAILABLE';

interface SimulatedVehicle {
  id: string;
  name: string;
  mode: 'Metro' | 'Rail' | 'Bus' | 'Logistics';
  corridorPct: number;
  baseLabel: TrustLabel;
  ageSeconds: number;
  freshLimitSeconds: number;
  maxAgeSeconds: number;
  lat: number;
  lon: number;
  source: string;
}

const INITIAL_VEHICLES: SimulatedVehicle[] = [
  {
    id: 'KMRL-104',
    name: 'Kochi Metro Train 104',
    mode: 'Metro',
    corridorPct: 18,
    baseLabel: 'OFFICIAL_API',
    ageSeconds: 4,
    freshLimitSeconds: 45,
    maxAgeSeconds: 120,
    lat: 10.0912,
    lon: 76.3491,
    source: 'Metro Operator Feed',
  },
  {
    id: 'DL-09',
    name: 'Express Fleet Unit DL09',
    mode: 'Logistics',
    corridorPct: 44,
    baseLabel: 'VERIFIED_LIVE_GPS',
    ageSeconds: 7,
    freshLimitSeconds: 45,
    maxAgeSeconds: 120,
    lat: 10.0261,
    lon: 76.3125,
    source: 'Verified Live GPS',
  },
  {
    id: 'BUS-412',
    name: 'City Bus Route 412',
    mode: 'Bus',
    corridorPct: 67,
    baseLabel: 'OPERATOR_REPORTED',
    ageSeconds: 58,
    freshLimitSeconds: 45,
    maxAgeSeconds: 120,
    lat: 9.9816,
    lon: 76.2999,
    source: 'City Bus Dispatch Feed',
  },
  {
    id: 'RAIL-12951',
    name: 'Mumbai Rajdhani (12951)',
    mode: 'Rail',
    corridorPct: 82,
    baseLabel: 'SCHEDULED',
    ageSeconds: 12,
    freshLimitSeconds: 45,
    maxAgeSeconds: 120,
    lat: 9.9698,
    lon: 76.3189,
    source: 'Official Timetable',
  },
  {
    id: 'MTR-209',
    name: 'Corridor Express (Estimated)',
    mode: 'Metro',
    corridorPct: 33,
    baseLabel: 'PREDICTED',
    ageSeconds: 6,
    freshLimitSeconds: 45,
    maxAgeSeconds: 120,
    lat: 10.0543,
    lon: 76.3221,
    source: 'Estimated Arrival',
  },
  {
    id: 'UNIT-07',
    name: 'Fleet Unit 07',
    mode: 'Logistics',
    corridorPct: 55,
    baseLabel: 'VERIFIED_LIVE_GPS',
    ageSeconds: 145,
    freshLimitSeconds: 45,
    maxAgeSeconds: 120,
    lat: 9.9985,
    lon: 76.3061,
    source: 'GPS Signal Interrupted',
  },
];

const DISPLAY_LABELS: Record<TrustLabel, string> = {
  VERIFIED_LIVE_GPS: 'Live GPS',
  OFFICIAL_API: 'Official Live',
  OPERATOR_REPORTED: 'Operator Update',
  THIRD_PARTY_CROWDSOURCED: 'Passenger GPS',
  SCHEDULED: 'Scheduled',
  PREDICTED: 'Estimated',
  DATA_UNAVAILABLE: 'Signal Unavailable',
};

function evaluateTrust(v: SimulatedVehicle) {
  const isNonLiveType = v.baseLabel === 'SCHEDULED' || v.baseLabel === 'PREDICTED';
  if (isNonLiveType) {
    return {
      effectiveLabel: v.baseLabel,
      liveAllowed: false,
      hidePosition: false,
      statusText: v.baseLabel === 'SCHEDULED' ? 'Based on official timetable' : 'Estimated arrival time',
    };
  }
  if (v.ageSeconds >= v.maxAgeSeconds) {
    return {
      effectiveLabel: 'DATA_UNAVAILABLE' as TrustLabel,
      liveAllowed: false,
      hidePosition: true,
      statusText: 'Signal offline — location hidden',
    };
  }
  if (v.ageSeconds > v.freshLimitSeconds) {
    return {
      effectiveLabel: v.baseLabel,
      liveAllowed: false,
      hidePosition: false,
      statusText: 'Delayed update — waiting for fresh GPS',
    };
  }
  return {
    effectiveLabel: v.baseLabel,
    liveAllowed: true,
    hidePosition: false,
    statusText: 'Live GPS active',
  };
}

function badgeClass(label: TrustLabel): string {
  switch (label) {
    case 'VERIFIED_LIVE_GPS':
      return 'etn-trust-badge--gps';
    case 'OFFICIAL_API':
      return 'etn-trust-badge--official';
    case 'OPERATOR_REPORTED':
      return 'etn-trust-badge--operator';
    case 'THIRD_PARTY_CROWDSOURCED':
      return 'etn-trust-badge--crowd';
    case 'SCHEDULED':
      return 'etn-trust-badge--scheduled';
    case 'PREDICTED':
      return 'etn-trust-badge--predicted';
    default:
      return 'etn-trust-badge--unavailable';
  }
}

export function LiveTelemetryBoard() {
  const [vehicles, setVehicles] = useState<SimulatedVehicle[]>(INITIAL_VEHICLES);
  const [running, setRunning] = useState(true);
  const [filter, setFilter] = useState<'all' | 'live' | 'nonlive' | 'unavailable'>('all');
  const [modeFilter, setModeFilter] = useState<'All' | SimulatedVehicle['mode']>('All');

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setVehicles((prev) =>
        prev.map((v) => {
          const evalRes = evaluateTrust(v);
          const nextPct =
            evalRes.liveAllowed ? (v.corridorPct + 1.2 > 94 ? 8 : v.corridorPct + 1.2) : v.corridorPct;
          return {
            ...v,
            corridorPct: nextPct,
            ageSeconds: v.ageSeconds + 1,
          };
        }),
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [running]);

  function refreshFreshSignals() {
    setVehicles((prev) =>
      prev.map((v) => (v.id === 'FLEET-LOST-07' ? v : { ...v, ageSeconds: 2 })),
    );
  }



  const evaluated = vehicles.map((v) => ({ vehicle: v, trust: evaluateTrust(v) }));
  const modeScoped = modeFilter === 'All' ? evaluated : evaluated.filter(({ vehicle }) => vehicle.mode === modeFilter);
  const filtered = modeScoped.filter(({ trust }) => {
    if (filter === 'live') return trust.liveAllowed;
    if (filter === 'nonlive') return !trust.liveAllowed && !trust.hidePosition;
    if (filter === 'unavailable') return trust.hidePosition;
    return true;
  });

  const visibleOnRadar = modeScoped.filter(({ trust }) => !trust.hidePosition);

  return (
    <div className="etn-split-workspace">
      <section className="etn-panel-card etn-panel-card--map" aria-label="Live Corridor Radar">
        <div className="etn-panel-head">
          <div>
            <h2>Live Corridor Radar</h2>
            <p>
              Active live units pulse on the corridor; scheduled or offline units are clearly
              separated.
            </p>
          </div>
          <div className="etn-radar-controls">
            <button
              type="button"
              className="etn-btn-sm"
              onClick={() => setRunning((r) => !r)}
            >
              {running ? 'Pause Live' : 'Resume Live'}
            </button>
            <button type="button" className="etn-btn-sm" onClick={refreshFreshSignals}>
              Refresh
            </button>
          </div>
        </div>

        <div className="etn-radar-canvas">
          <svg viewBox="0 0 760 280" width="100%" role="img" aria-label="Live corridor radar">
            <defs>
              <linearGradient id="radarBg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0B132B" />
                <stop offset="100%" stopColor="#1E293B" />
              </linearGradient>
            </defs>
            <rect width="760" height="280" rx="16" fill="url(#radarBg)" />
            {/* Subtle radar grid */}
            <line x1="60" y1="140" x2="700" y2="140" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
            <line x1="60" y1="140" x2="700" y2="140" stroke="#A31236" strokeWidth="2.5" strokeDasharray="8 8" />

            {[
              { x: 60, name: 'Aluva' },
              { x: 220, name: 'Edapally' },
              { x: 380, name: 'M. G. Road' },
              { x: 540, name: 'Vyttila' },
              { x: 700, name: 'Pettah' },
            ].map((st) => (
              <g key={st.name}>
                <circle cx={st.x} cy={140} r="7" fill="#0F172A" stroke="#94A3B8" strokeWidth="2.5" />
                <text
                  x={st.x}
                  y={174}
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="12"
                  fontWeight="700"
                >
                  {st.name}
                </text>
              </g>
            ))}

            {visibleOnRadar.map(({ vehicle, trust }, idx) => {
              const cx = 60 + (vehicle.corridorPct / 100) * 640;
              const cy = idx % 2 === 0 ? 102 : 212;
              const color = trust.liveAllowed
                ? '#E34C72'
                : trust.effectiveLabel === 'SCHEDULED'
                  ? '#94A3B8'
                  : trust.effectiveLabel === 'PREDICTED'
                    ? '#A78BFA'
                    : '#FBBF24';
              return (
                <g key={vehicle.id}>
                  <line x1={cx} y1={cy} x2={cx} y2={140} stroke={color} strokeWidth="1.5" strokeDasharray="3 3" opacity="0.7" />
                  {trust.liveAllowed && <circle cx={cx} cy={cy} r="15" fill={color} opacity="0.22" />}
                  <circle cx={cx} cy={cy} r="8" fill={color} stroke="#0F172A" strokeWidth="2" />
                  <text
                    x={cx}
                    y={cy - 14}
                    textAnchor="middle"
                    fill="#F5F5F5"
                    fontSize="11"
                    fontWeight="800"
                  >
                    {vehicle.id}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="etn-radar-legend">
          <span>
            <i className="etn-dot etn-dot--live" /> Live GPS
          </span>
          <span>
            <i className="etn-dot etn-dot--stale" /> Delayed Update
          </span>
          <span>
            <i className="etn-dot etn-dot--sched" /> Scheduled / Estimated
          </span>
          <span>
            <i className="etn-dot etn-dot--unavail" /> Signal Offline
          </span>
        </div>
      </section>

      <aside className="etn-panel-card etn-panel-card--sheet" aria-label="Live Corridor Feed">
        <div className="etn-panel-head">
          <div>
            <h2>Active Corridor Feed ({filtered.length})</h2>
            <p>Filter by transport mode or live GPS availability.</p>
          </div>
        </div>

        <div className="etn-live-mode-row" role="tablist" aria-label="Filter telemetry by transport mode">
          {(['All', 'Metro', 'Rail', 'Bus', 'Logistics'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={modeFilter === m}
              className={`etn-live-mode-pill ${modeFilter === m ? 'etn-live-mode-pill--active' : ''}`}
              onClick={() => setModeFilter(m)}
            >
              {m === 'All' ? 'All Modes' : m}
            </button>
          ))}
        </div>

        <div className="etn-filter-row" role="tablist" aria-label="Filter telemetry by trust state">
          {(
            [
              ['all', 'All'],
              ['live', 'Live GPS'],
              ['nonlive', 'Scheduled'],
              ['unavailable', 'Offline'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={`etn-filter-chip ${filter === id ? 'etn-filter-chip--active' : ''}`}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <ul className="etn-feed-list">
          {filtered.map(({ vehicle, trust }) => (
            <li key={vehicle.id} className="etn-feed-card">
              <div className="etn-feed-card-top">
                <strong>{vehicle.name}</strong>
                <span className="etn-feed-age">{vehicle.ageSeconds}s ago</span>
              </div>
              <div className="etn-feed-badges">
                <span className={`etn-trust-badge ${badgeClass(trust.effectiveLabel)}`}>
                  {DISPLAY_LABELS[trust.effectiveLabel]}
                </span>
                <span className="etn-feed-mode">{vehicle.mode}</span>
              </div>
              <div className="etn-feed-status">{trust.statusText}</div>
              <div className="etn-feed-meta">
                <span>{vehicle.source}</span>
                <span>
                  {trust.hidePosition
                    ? 'Location temporarily unavailable'
                    : `${vehicle.lat.toFixed(4)}, ${vehicle.lon.toFixed(4)}`}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
