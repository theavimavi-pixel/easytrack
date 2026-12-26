'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

type TrustLabel =
  | 'VERIFIED_LIVE_GPS'
  | 'OFFICIAL_API'
  | 'OPERATOR_REPORTED'
  | 'THIRD_PARTY_CROWDSOURCED'
  | 'SCHEDULED'
  | 'PREDICTED'
  | 'DATA_UNAVAILABLE';

type TransportMode = 'Metro' | 'Rail' | 'Bus' | 'Flight' | 'Logistics';

interface CorridorStop {
  name: string;
  pct: number;
  hubTag?: string;
}

interface CorridorVehicle {
  id: string;
  name: string;
  mode: TransportMode;
  corridorPct: number;
  speedKmh: number;
  headwayMin: number | null;
  baseLabel: TrustLabel;
  ageSeconds: number;
  freshLimitSeconds: number;
  maxAgeSeconds: number;
  lat: number;
  lon: number;
  source: string;
  actionHref: string;
  actionLabel: string;
  offlineLocked?: boolean;
}

interface CorridorPreset {
  id: 'delhi' | 'kochi' | 'mumbai' | 'bengaluru';
  city: string;
  title: string;
  subtitle: string;
  lengthKm: string;
  stops: CorridorStop[];
  vehicles: CorridorVehicle[];
}

const CORRIDOR_PRESETS: readonly CorridorPreset[] = [
  {
    id: 'delhi',
    city: 'Delhi NCR',
    title: 'Delhi Metro, Airport Express & Rail Corridor',
    subtitle: 'Kashmere Gate ↔ Rajiv Chowk ↔ New Delhi ↔ IGI Airport T3 ↔ Gurugram',
    lengthKm: '49.3 km',
    stops: [
      { name: 'Kashmere Gate', pct: 0, hubTag: '3-Line Interchange' },
      { name: 'Rajiv Chowk', pct: 25, hubTag: 'Yellow + Blue' },
      { name: 'New Delhi', pct: 50, hubTag: 'NDLS Rail + Airport Exp' },
      { name: 'IGI Airport T3', pct: 75, hubTag: 'DEL Flight Hub' },
      { name: 'Millennium City', pct: 100, hubTag: 'Gurugram Terminal' },
    ],
    vehicles: [
      {
        id: 'DMRC-Y18',
        name: 'Yellow Line Metro Train Y18',
        mode: 'Metro',
        corridorPct: 22,
        speedKmh: 58,
        headwayMin: 3,
        baseLabel: 'OFFICIAL_API',
        ageSeconds: 4,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 28.6328,
        lon: 77.2197,
        source: 'DMRC Operator Schedule Feed',
        actionHref: '/metro?network=delhi',
        actionLabel: 'Plan Delhi Metro Route →',
      },
      {
        id: 'AERO-04',
        name: 'Airport Express High-Speed #04',
        mode: 'Metro',
        corridorPct: 68,
        speedKmh: 96,
        headwayMin: 10,
        baseLabel: 'VERIFIED_LIVE_GPS',
        ageSeconds: 6,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 28.5562,
        lon: 77.1,
        source: 'Verified Live GPS',
        actionHref: '/metro?network=delhi',
        actionLabel: 'Open Airport Express →',
      },
      {
        id: '12951-RJ',
        name: 'Mumbai Rajdhani (12951)',
        mode: 'Rail',
        corridorPct: 49,
        speedKmh: 84,
        headwayMin: null,
        baseLabel: 'SCHEDULED',
        ageSeconds: 10,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 28.6429,
        lon: 77.2191,
        source: 'Official Indian Railways Timetable',
        actionHref: '/rail',
        actionLabel: 'Track Train 12951 →',
      },
      {
        id: '6E204',
        name: 'IndiGo 6E204 (DEL Departing)',
        mode: 'Flight',
        corridorPct: 76,
        speedKmh: 420,
        headwayMin: null,
        baseLabel: 'OFFICIAL_API',
        ageSeconds: 9,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 28.5665,
        lon: 77.1031,
        source: 'AirLabs ADS-B Feed',
        actionHref: '/flights',
        actionLabel: 'Open Live Flight Radar →',
      },
      {
        id: 'DTC-534',
        name: 'DTC AC Electric Bus 534',
        mode: 'Bus',
        corridorPct: 36,
        speedKmh: 28,
        headwayMin: 12,
        baseLabel: 'OPERATOR_REPORTED',
        ageSeconds: 52,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 28.6139,
        lon: 77.209,
        source: 'Delhi Bus Dispatch Feed',
        actionHref: '/buses',
        actionLabel: 'Browse Delhi Bus Routes →',
      },
      {
        id: 'UNIT-07',
        name: 'NCR Express Fleet Unit 07',
        mode: 'Logistics',
        corridorPct: 84,
        speedKmh: 0,
        headwayMin: null,
        baseLabel: 'VERIFIED_LIVE_GPS',
        ageSeconds: 148,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 28.4595,
        lon: 77.0266,
        source: 'GPS Signal Interrupted',
        actionHref: '/status',
        actionLabel: 'Check System Status →',
        offlineLocked: true,
      },
    ],
  },
  {
    id: 'kochi',
    city: 'Kochi',
    title: 'Kochi Metro Line 1 & Water/Bus Feeder',
    subtitle: 'Aluva ↔ Edapally ↔ M. G. Road ↔ Vyttila Mobility Hub ↔ Pettah',
    lengthKm: '25.6 km',
    stops: [
      { name: 'Aluva', pct: 0, hubTag: 'COK Airport Feeder' },
      { name: 'Edapally', pct: 25, hubTag: 'NH-66 Interchange' },
      { name: 'M. G. Road', pct: 50, hubTag: 'City Centre' },
      { name: 'Vyttila', pct: 75, hubTag: 'Mobility Hub' },
      { name: 'Pettah', pct: 100, hubTag: 'South Terminal' },
    ],
    vehicles: [
      {
        id: 'KMRL-104',
        name: 'Kochi Metro Train 104',
        mode: 'Metro',
        corridorPct: 18,
        speedKmh: 54,
        headwayMin: 7,
        baseLabel: 'OFFICIAL_API',
        ageSeconds: 4,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 10.0912,
        lon: 76.3491,
        source: 'KMRL Operator Feed',
        actionHref: '/metro?network=kochi',
        actionLabel: 'Plan Kochi Metro Route →',
      },
      {
        id: 'MTR-209',
        name: 'Kochi Metro Express #209',
        mode: 'Metro',
        corridorPct: 62,
        speedKmh: 48,
        headwayMin: 7,
        baseLabel: 'PREDICTED',
        ageSeconds: 6,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 9.9816,
        lon: 76.2999,
        source: 'Estimated Arrival Model',
        actionHref: '/metro?network=kochi',
        actionLabel: 'View Kochi Stations →',
      },
      {
        id: 'BUS-412',
        name: 'KSRTC Airport Feeder 412',
        mode: 'Bus',
        corridorPct: 8,
        speedKmh: 34,
        headwayMin: 20,
        baseLabel: 'OPERATOR_REPORTED',
        ageSeconds: 56,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 10.1076,
        lon: 76.3516,
        source: 'City Bus Dispatch Feed',
        actionHref: '/buses',
        actionLabel: 'Browse Bus Routes →',
      },
      {
        id: 'KL-09',
        name: 'Vyttila Express Logistics KL09',
        mode: 'Logistics',
        corridorPct: 74,
        speedKmh: 42,
        headwayMin: null,
        baseLabel: 'VERIFIED_LIVE_GPS',
        ageSeconds: 7,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 9.9672,
        lon: 76.3183,
        source: 'Verified Live GPS',
        actionHref: '/status',
        actionLabel: 'View Feed Health →',
      },
    ],
  },
  {
    id: 'mumbai',
    city: 'Mumbai',
    title: 'Mumbai Western Rail, Aqua Line & Airport Link',
    subtitle: 'Churchgate ↔ Dadar ↔ Bandra ↔ CSMIA Airport ↔ Borivali',
    lengthKm: '34.0 km',
    stops: [
      { name: 'Churchgate', pct: 0, hubTag: 'South Terminus' },
      { name: 'Dadar', pct: 25, hubTag: 'WR + CR Hub' },
      { name: 'Bandra', pct: 50, hubTag: 'BKC Connector' },
      { name: 'CSMIA T2', pct: 75, hubTag: 'BOM Flight Hub' },
      { name: 'Borivali', pct: 100, hubTag: 'North Suburb' },
    ],
    vehicles: [
      {
        id: 'MMRC-A12',
        name: 'Aqua Line 3 Train A12',
        mode: 'Metro',
        corridorPct: 58,
        speedKmh: 62,
        headwayMin: 5,
        baseLabel: 'OFFICIAL_API',
        ageSeconds: 5,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 19.0607,
        lon: 72.8656,
        source: 'Mumbai Metro Operator Feed',
        actionHref: '/metro?network=mumbai',
        actionLabel: 'Plan Mumbai Metro →',
      },
      {
        id: 'WR-90412',
        name: 'Western Fast Local (Borivali)',
        mode: 'Rail',
        corridorPct: 31,
        speedKmh: 68,
        headwayMin: 4,
        baseLabel: 'SCHEDULED',
        ageSeconds: 11,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 19.0178,
        lon: 72.8478,
        source: 'Official Suburban Timetable',
        actionHref: '/rail',
        actionLabel: 'Open Rail Tools →',
      },
      {
        id: 'AI865',
        name: 'Air India AI865 (BOM Approach)',
        mode: 'Flight',
        corridorPct: 77,
        speedKmh: 380,
        headwayMin: null,
        baseLabel: 'OFFICIAL_API',
        ageSeconds: 8,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 19.0896,
        lon: 72.8656,
        source: 'AirLabs ADS-B Feed',
        actionHref: '/flights',
        actionLabel: 'Track Flight AI865 →',
      },
      {
        id: 'BEST-A1',
        name: 'BEST AC Bus A-1 Express',
        mode: 'Bus',
        corridorPct: 16,
        speedKmh: 24,
        headwayMin: 15,
        baseLabel: 'VERIFIED_LIVE_GPS',
        ageSeconds: 12,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 18.969,
        lon: 72.8205,
        source: 'Verified Live GPS',
        actionHref: '/buses',
        actionLabel: 'Browse City Buses →',
      },
    ],
  },
  {
    id: 'bengaluru',
    city: 'Bengaluru',
    title: 'Namma Metro Purple Line & KIA Airport Corridor',
    subtitle: 'Majestic ↔ M. G. Road ↔ Indiranagar ↔ Hebbal ↔ KIA Airport',
    lengthKm: '38.2 km',
    stops: [
      { name: 'Majestic', pct: 0, hubTag: 'Purple + Green + Rail' },
      { name: 'M. G. Road', pct: 25, hubTag: 'CBD Hub' },
      { name: 'Indiranagar', pct: 50, hubTag: 'East Metro' },
      { name: 'Hebbal', pct: 75, hubTag: 'Airport Flyover' },
      { name: 'KIA Airport', pct: 100, hubTag: 'BLR Flight Hub' },
    ],
    vehicles: [
      {
        id: 'BMRCL-P7',
        name: 'Namma Metro Purple Train P7',
        mode: 'Metro',
        corridorPct: 34,
        speedKmh: 55,
        headwayMin: 5,
        baseLabel: 'OFFICIAL_API',
        ageSeconds: 4,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 12.9756,
        lon: 77.6066,
        source: 'BMRCL Operator Feed',
        actionHref: '/metro?network=bengaluru',
        actionLabel: 'Plan Namma Metro →',
      },
      {
        id: 'KIA-7A',
        name: 'BMTC Vayu Vajra KIA-7A',
        mode: 'Bus',
        corridorPct: 79,
        speedKmh: 52,
        headwayMin: 20,
        baseLabel: 'VERIFIED_LIVE_GPS',
        ageSeconds: 9,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 13.0358,
        lon: 77.597,
        source: 'Verified Live GPS',
        actionHref: '/buses',
        actionLabel: 'Browse BMTC Routes →',
      },
      {
        id: 'QP1120',
        name: 'Akasa Air QP1120 (BLR)',
        mode: 'Flight',
        corridorPct: 96,
        speedKmh: 360,
        headwayMin: null,
        baseLabel: 'OFFICIAL_API',
        ageSeconds: 11,
        freshLimitSeconds: 45,
        maxAgeSeconds: 120,
        lat: 13.1986,
        lon: 77.7066,
        source: 'AirLabs ADS-B Feed',
        actionHref: '/flights',
        actionLabel: 'Track Flight QP1120 →',
      },
    ],
  },
];

const DISPLAY_LABELS: Record<TrustLabel, string> = {
  VERIFIED_LIVE_GPS: 'Simulated GPS',
  OFFICIAL_API: 'Simulated Feed',
  OPERATOR_REPORTED: 'Simulated Dispatch',
  THIRD_PARTY_CROWDSOURCED: 'Simulated Crowd',
  SCHEDULED: 'Scheduled',
  PREDICTED: 'Estimated',
  DATA_UNAVAILABLE: 'Signal Unavailable',
};

function evaluateTrust(v: CorridorVehicle) {
  const isNonLiveType = v.baseLabel === 'SCHEDULED' || v.baseLabel === 'PREDICTED';
  if (isNonLiveType) {
    return {
      effectiveLabel: v.baseLabel,
      liveAllowed: false,
      hidePosition: false,
      statusText:
        v.baseLabel === 'SCHEDULED'
          ? 'Demo preview · Based on published timetable'
          : 'Demo preview · Estimated arrival model',
    };
  }
  if (v.ageSeconds >= v.maxAgeSeconds) {
    return {
      effectiveLabel: 'DATA_UNAVAILABLE' as TrustLabel,
      liveAllowed: false,
      hidePosition: true,
      statusText: 'Signal offline (>120s) — location automatically hidden',
    };
  }
  if (v.ageSeconds > v.freshLimitSeconds) {
    return {
      effectiveLabel: v.baseLabel,
      liveAllowed: false,
      hidePosition: false,
      statusText: 'Simulated delayed update — waiting for fresh ping',
    };
  }
  return {
    effectiveLabel: v.baseLabel,
    liveAllowed: true,
    hidePosition: false,
    statusText: 'Interactive corridor simulation (demo preview)',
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

function getNextStopInfo(corridorPct: number, stops: CorridorStop[], speedKmh: number) {
  const next = stops.find((s) => s.pct > corridorPct) ?? stops[stops.length - 1];
  const remainingPct = Math.max(0, next.pct - corridorPct);
  const etaMin = speedKmh > 0 ? Math.max(1, Math.round((remainingPct / 100) * 36 * (55 / Math.max(20, speedKmh)))) : null;
  return { nextStop: next.name, etaMin };
}

export function LiveTelemetryBoard() {
  const [corridorId, setCorridorId] = useState<CorridorPreset['id']>('delhi');
  const activeCorridor = useMemo(
    () => CORRIDOR_PRESETS.find((c) => c.id === corridorId) ?? CORRIDOR_PRESETS[0],
    [corridorId],
  );

  const [vehicles, setVehicles] = useState<CorridorVehicle[]>(CORRIDOR_PRESETS[0].vehicles);
  const [selectedId, setSelectedId] = useState<string>(CORRIDOR_PRESETS[0].vehicles[0].id);
  const [selectedStopName, setSelectedStopName] = useState<string | null>(null);
  const [running, setRunning] = useState(true);
  const [filter, setFilter] = useState<'all' | 'live' | 'nonlive' | 'unavailable'>('all');
  const [modeFilter, setModeFilter] = useState<'All' | TransportMode>('All');
  const [searchQuery, setSearchQuery] = useState('');

  function switchCorridor(nextId: CorridorPreset['id']) {
    const preset = CORRIDOR_PRESETS.find((c) => c.id === nextId) ?? CORRIDOR_PRESETS[0];
    setCorridorId(preset.id);
    setVehicles(preset.vehicles);
    setSelectedId(preset.vehicles[0]?.id ?? '');
    setSelectedStopName(null);
    setModeFilter('All');
    setFilter('all');
    setSearchQuery('');
  }

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setVehicles((prev) =>
        prev.map((v) => {
          const evalRes = evaluateTrust(v);
          const step = v.mode === 'Flight' ? 1.8 : v.mode === 'Bus' ? 0.8 : 1.2;
          const nextPct = evalRes.liveAllowed
            ? v.corridorPct + step > 96
              ? 6
              : v.corridorPct + step
            : v.corridorPct;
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
      prev.map((v) => (v.offlineLocked ? v : { ...v, ageSeconds: 2 })),
    );
  }

  const evaluated = useMemo(
    () => vehicles.map((v) => ({ vehicle: v, trust: evaluateTrust(v) })),
    [vehicles],
  );

  const liveCount = evaluated.filter((e) => e.trust.liveAllowed).length;
  const scheduledCount = evaluated.filter((e) => !e.trust.liveAllowed && !e.trust.hidePosition).length;
  const offlineCount = evaluated.filter((e) => e.trust.hidePosition).length;

  const modeScoped =
    modeFilter === 'All'
      ? evaluated
      : evaluated.filter(({ vehicle }) => vehicle.mode === modeFilter);

  const filtered = modeScoped.filter(({ vehicle, trust }) => {
    if (filter === 'live' && !trust.liveAllowed) return false;
    if (filter === 'nonlive' && (trust.liveAllowed || trust.hidePosition)) return false;
    if (filter === 'unavailable' && !trust.hidePosition) return false;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const hay = `${vehicle.id} ${vehicle.name} ${vehicle.mode} ${vehicle.source}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const visibleOnRadar = modeScoped.filter(({ trust }) => !trust.hidePosition);
  const selectedEntry =
    evaluated.find((e) => e.vehicle.id === selectedId) ?? filtered[0] ?? evaluated[0] ?? null;

  return (
    <div id="corridor-radar" className="etn-live-hub-wrap">
      {/* Multi-Corridor Switcher */}
      <div className="etn-corridor-switcher" role="tablist" aria-label="Select Indian transit corridor">
        {CORRIDOR_PRESETS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={corridorId === c.id}
            className={`etn-corridor-tab ${corridorId === c.id ? 'etn-corridor-tab--active' : ''}`}
            onClick={() => switchCorridor(c.id)}
          >
            <strong>{c.city}</strong>
            <span>{c.lengthKm} · {c.vehicles.length} units</span>
          </button>
        ))}
      </div>

      <div className="etn-split-workspace">
        {/* LEFT: INTERACTIVE CORRIDOR RADAR + UNIT INSPECTOR */}
        <section className="etn-panel-card etn-panel-card--map" aria-label="Interactive Corridor Simulation Radar">
          <div className="etn-panel-head">
            <div>
              <h2>{activeCorridor.title}</h2>
              <p>{activeCorridor.subtitle} · Demo simulation preview — tap any unit or station.</p>
            </div>
            <div className="etn-radar-controls">
              <button
                type="button"
                className="etn-btn-sm"
                onClick={() => setRunning((r) => !r)}
              >
                {running ? 'Pause Demo' : 'Resume Demo'}
              </button>
              <button type="button" className="etn-btn-sm" onClick={refreshFreshSignals}>
                Reset Signals
              </button>
            </div>
          </div>

          <div className="etn-live-mini-stats">
            <span><strong>{liveCount}</strong> Active (Demo)</span>
            <span><strong>{scheduledCount}</strong> Scheduled / Delayed</span>
            <span><strong>{offlineCount}</strong> Offline (Hidden)</span>
            <span>Corridor: <strong>{activeCorridor.lengthKm}</strong></span>
          </div>

          <div className="etn-radar-canvas">
            <svg
              viewBox="0 0 760 270"
              width="100%"
              className="etn-radar-svg"
              role="img"
              aria-label={`${activeCorridor.title} interactive radar`}
            >
              <rect width="760" height="270" rx="14" fill="#F5F5F5" stroke="#DCDCE2" />
              {/* Main Corridor Track */}
              <line
                x1="60"
                y1="142"
                x2="700"
                y2="142"
                stroke="#DCDCE2"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <line
                x1="60"
                y1="142"
                x2="700"
                y2="142"
                stroke="#800020"
                strokeWidth="3"
                strokeDasharray="10 6"
              />

              {/* Clickable Corridor Stations */}
              {activeCorridor.stops.map((st) => {
                const sx = 60 + (st.pct / 100) * 640;
                const isSelectedStop = selectedStopName === st.name;
                return (
                  <g
                    key={st.name}
                    style={{ cursor: 'pointer' }}
                    role="button"
                    tabIndex={0}
                    aria-label={`Inspect station ${st.name}`}
                    onClick={() => setSelectedStopName(isSelectedStop ? null : st.name)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedStopName(isSelectedStop ? null : st.name);
                      }
                    }}
                  >
                    <title>{`${st.name}${st.hubTag ? ` · ${st.hubTag}` : ''}`}</title>
                    <circle
                      cx={sx}
                      cy={142}
                      r={isSelectedStop ? 10 : 7}
                      fill={isSelectedStop ? '#800020' : '#FFFFFF'}
                      stroke="#800020"
                      strokeWidth="2.5"
                    />
                    <text
                      x={sx}
                      y={170}
                      textAnchor="middle"
                      fill="#1D1D1F"
                      fontSize="11.5"
                      fontWeight="600"
                    >
                      {st.name}
                    </text>
                    {st.hubTag && (
                      <text
                        x={sx}
                        y={184}
                        textAnchor="middle"
                        fill="#6E6E73"
                        fontSize="9.5"
                        fontWeight="500"
                      >
                        {st.hubTag}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Interactive Clickable Vehicles */}
              {visibleOnRadar.map(({ vehicle, trust }, idx) => {
                const cx = 60 + (vehicle.corridorPct / 100) * 640;
                const cy = idx % 2 === 0 ? 84 : 226;
                const isSelected = selectedEntry?.vehicle.id === vehicle.id;
                const dotFill = trust.liveAllowed
                  ? '#800020'
                  : trust.effectiveLabel === 'SCHEDULED' || trust.effectiveLabel === 'PREDICTED'
                    ? '#5A5A60'
                    : '#9A3412';
                return (
                  <g
                    key={vehicle.id}
                    style={{ cursor: 'pointer' }}
                    role="button"
                    tabIndex={0}
                    aria-label={`Select ${vehicle.name}`}
                    onClick={() => setSelectedId(vehicle.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(vehicle.id);
                      }
                    }}
                  >
                    <title>{`${vehicle.name} (${DISPLAY_LABELS[trust.effectiveLabel]})`}</title>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={cx}
                      y2={142}
                      stroke={dotFill}
                      strokeWidth={isSelected ? '2.2' : '1.4'}
                      strokeDasharray="3 3"
                      opacity={isSelected ? '0.95' : '0.6'}
                    />
                    {isSelected && (
                      <circle cx={cx} cy={cy} r="17" fill="#800020" opacity="0.16" />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 10 : 8}
                      fill={dotFill}
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                    />
                    <rect
                      x={cx - 34}
                      y={idx % 2 === 0 ? cy - 30 : cy + 14}
                      width="68"
                      height="18"
                      rx="9"
                      fill={isSelected ? '#800020' : '#FFFFFF'}
                      stroke={isSelected ? '#800020' : '#D4D4DA'}
                    />
                    <text
                      x={cx}
                      y={idx % 2 === 0 ? cy - 18 : cy + 26}
                      textAnchor="middle"
                      fill={isSelected ? '#FFFFFF' : '#1D1D1F'}
                      fontSize="10"
                      fontWeight="600"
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
              <i className="etn-dot etn-dot--live" /> Simulated Active Unit
            </span>
            <span>
              <i className="etn-dot etn-dot--stale" /> Delayed Update
            </span>
            <span>
              <i className="etn-dot etn-dot--sched" /> Scheduled / Estimated
            </span>
            <span>
              <i className="etn-dot etn-dot--unavail" /> Offline (Location Hidden)
            </span>
          </div>

          {selectedStopName && (
            <div className="etn-stop-callout">
              <strong>Selected Stop: {selectedStopName}</strong>
              <span>
                {activeCorridor.stops.find((s) => s.name === selectedStopName)?.hubTag ?? 'Corridor Station'} ·{' '}
                {visibleOnRadar.length} tracked units currently active on this corridor.
              </span>
            </div>
          )}

          {/* Selected Unit Live Telemetry Inspector */}
          {selectedEntry && (
            <div className="etn-unit-inspector" aria-live="polite">
              <div className="etn-unit-inspector-head">
                <div>
                  <span className="etn-station-train-num">{selectedEntry.vehicle.id}</span>{' '}
                  <strong>{selectedEntry.vehicle.name}</strong>
                  <p className="etn-unit-inspector-sub">
                    {selectedEntry.trust.statusText} · Source: {selectedEntry.vehicle.source}
                  </p>
                </div>
                <span className={`etn-trust-badge ${badgeClass(selectedEntry.trust.effectiveLabel)}`}>
                  {DISPLAY_LABELS[selectedEntry.trust.effectiveLabel]}
                </span>
              </div>

              {(() => {
                const { nextStop, etaMin } = getNextStopInfo(
                  selectedEntry.vehicle.corridorPct,
                  activeCorridor.stops,
                  selectedEntry.vehicle.speedKmh,
                );
                return (
                  <div className="etn-unit-inspector-grid">
                    <div className="etn-unit-metric">
                      <span>Next Major Hub</span>
                      <strong>{nextStop}</strong>
                      <span>{etaMin ? `Est. ~${etaMin} min` : 'Check schedule'}</span>
                    </div>
                    <div className="etn-unit-metric">
                      <span>Corridor Progress</span>
                      <strong>{Math.round(selectedEntry.vehicle.corridorPct)}%</strong>
                      <span>
                        {selectedEntry.vehicle.speedKmh > 0
                          ? `${selectedEntry.vehicle.speedKmh} km/h`
                          : 'Stationary / Offline'}
                      </span>
                    </div>
                    <div className="etn-unit-metric">
                      <span>Signal Freshness</span>
                      <strong>{selectedEntry.vehicle.ageSeconds}s ago</strong>
                      <span>
                        {selectedEntry.vehicle.headwayMin
                          ? `Every ~${selectedEntry.vehicle.headwayMin} min`
                          : selectedEntry.vehicle.mode}
                      </span>
                    </div>
                    <div className="etn-unit-metric">
                      <span>GPS Position</span>
                      <strong>
                        {selectedEntry.trust.hidePosition
                          ? 'Hidden'
                          : `${selectedEntry.vehicle.lat.toFixed(3)}°N`}
                      </strong>
                      <span>
                        {selectedEntry.trust.hidePosition
                          ? 'Signal offline >120s'
                          : `${selectedEntry.vehicle.lon.toFixed(3)}°E`}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="etn-unit-inspector-actions">
                <Link href={selectedEntry.vehicle.actionHref} className="etn-btn-sm etn-btn-sm--link">
                  {selectedEntry.vehicle.actionLabel}
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT: SEARCHABLE ACTIVE CORRIDOR FEED */}
        <aside className="etn-panel-card etn-panel-card--sheet" aria-label="Live Corridor Feed">
          <div className="etn-panel-head">
            <div>
              <h2>Active Corridor Feed ({filtered.length})</h2>
              <p>Tap any unit to inspect live ETA, speed, and GPS trust state.</p>
            </div>
          </div>

          <input
            type="search"
            className="etn-board-filter-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by train/flight #, bus, or source…"
            aria-label="Filter corridor units"
          />

          <div className="etn-live-mode-row" role="tablist" aria-label="Filter telemetry by transport mode">
            {(['All', 'Metro', 'Rail', 'Bus', 'Flight', 'Logistics'] as const).map((m) => (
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

          {filtered.length === 0 ? (
            <p className="etn-rail-tools-empty">
              No corridor units match this filter. Try switching to All Modes or clearing search.
            </p>
          ) : (
            <ul className="etn-feed-list">
              {filtered.map(({ vehicle, trust }) => {
                const isSelected = selectedEntry?.vehicle.id === vehicle.id;
                const { nextStop, etaMin } = getNextStopInfo(
                  vehicle.corridorPct,
                  activeCorridor.stops,
                  vehicle.speedKmh,
                );
                return (
                  <li key={vehicle.id}>
                    <button
                      type="button"
                      className={`etn-feed-card etn-feed-card-btn ${
                        isSelected ? 'etn-feed-card--selected' : ''
                      }`}
                      onClick={() => setSelectedId(vehicle.id)}
                    >
                      <div className="etn-feed-card-top">
                        <strong>{vehicle.name}</strong>
                        <span className="etn-feed-age">{vehicle.ageSeconds}s ago</span>
                      </div>
                      <div className="etn-feed-badges">
                        <span className={`etn-trust-badge ${badgeClass(trust.effectiveLabel)}`}>
                          {DISPLAY_LABELS[trust.effectiveLabel]}
                        </span>
                        <span className="etn-feed-mode">{vehicle.mode}</span>
                        <span className="etn-feed-next">
                          Next: {nextStop}{etaMin ? ` (~${etaMin}m)` : ''}
                        </span>
                      </div>
                      <div className="etn-feed-status">{trust.statusText}</div>
                      <div className="etn-feed-meta">
                        <span>{vehicle.source}</span>
                        <span>
                          {trust.hidePosition
                            ? 'Location hidden (offline)'
                            : `${vehicle.lat.toFixed(3)}°N, ${vehicle.lon.toFixed(3)}°E`}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
