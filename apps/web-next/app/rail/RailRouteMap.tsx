'use client';

import { useMemo, useState } from 'react';

export interface RouteMapStop {
  stationCode: string;
  stationName: string;
  lat: number;
  lng: number;
  status: 'departed' | 'current' | 'upcoming';
  distanceKm?: number | null;
  platform?: string | null;
  arrival?: string | null;
  departure?: string | null;
  delayMinutes?: number | null;
}

interface RailRouteMapProps {
  trainNumber: string;
  stops: readonly RouteMapStop[];
}

export function RailRouteMap({ trainNumber, stops }: RailRouteMapProps) {
  const validStops = useMemo(
    () =>
      stops.filter(
        (s) =>
          typeof s.lat === 'number' &&
          typeof s.lng === 'number' &&
          Number.isFinite(s.lat) &&
          Number.isFinite(s.lng) &&
          (s.lat !== 0 || s.lng !== 0),
      ),
    [stops],
  );

  const defaultIdx = useMemo(() => {
    const curr = validStops.findIndex((s) => s.status === 'current');
    if (curr >= 0) return curr;
    const firstUp = validStops.findIndex((s) => s.status === 'upcoming');
    return firstUp >= 0 ? firstUp : Math.max(0, validStops.length - 1);
  }, [validStops]);

  const [selectedIdx, setSelectedIdx] = useState<number>(defaultIdx);

  const projected = useMemo(() => {
    if (validStops.length < 2) return null;
    const width = 340;
    const height = 186;
    const padX = 34;
    const padY = 26;

    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;

    for (const s of validStops) {
      if (s.lat < minLat) minLat = s.lat;
      if (s.lat > maxLat) maxLat = s.lat;
      if (s.lng < minLng) minLng = s.lng;
      if (s.lng > maxLng) maxLng = s.lng;
    }

    const latSpan = Math.max(0.15, maxLat - minLat);
    const lngSpan = Math.max(0.15, maxLng - minLng);

    const points = validStops.map((s) => {
      const x = padX + ((s.lng - minLng) / lngSpan) * (width - padX * 2);
      const y = height - padY - ((s.lat - minLat) / latSpan) * (height - padY * 2);
      return { ...s, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    });

    const currentIdx = points.findIndex((p) => p.status === 'current');
    let lastDepartedIdx = -1;
    for (let i = 0; i < points.length; i += 1) {
      if (points[i]!.status === 'departed') lastDepartedIdx = i;
    }
    const splitIdx = currentIdx >= 0 ? currentIdx : lastDepartedIdx;

    const fullPath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');
    const completedPath =
      splitIdx > 0
        ? points
            .slice(0, splitIdx + 1)
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
            .join(' ')
        : '';

    return { width, height, points, fullPath, completedPath };
  }, [validStops]);

  if (!projected) return null;

  const activePoint =
    projected.points[selectedIdx] ?? projected.points[defaultIdx] ?? projected.points[0]!;

  return (
    <details className="etn-collapse-card etn-route-map-card" open>
      <summary className="etn-collapse-summary">
        <div>
          <h3 className="etn-collapse-summary-title">
            Interactive Live Route Map ({projected.points.length} Geo-Stops)
          </h3>
          <p className="etn-collapse-summary-sub">
            Real lat/lng path for Train {trainNumber} — tap any station dot to inspect platform &amp; timing.
          </p>
        </div>
        <span className="etn-collapse-toggle">
          <span className="etn-collapse-toggle-open">Show ▼</span>
          <span className="etn-collapse-toggle-close">Hide ▲</span>
        </span>
      </summary>

      <div className="etn-collapse-body">
        <div className="etn-route-map-canvas">
          <svg
            viewBox={`0 0 ${projected.width} ${projected.height}`}
            className="etn-route-map-svg"
            role="img"
            aria-label={`Geographic route map for train ${trainNumber}`}
          >
            {/* Subtle geographic gridlines */}
            <line x1="0" y1="46" x2={projected.width} y2="46" stroke="#DFDFE4" strokeWidth="1" />
            <line x1="0" y1="93" x2={projected.width} y2="93" stroke="#DFDFE4" strokeWidth="1" />
            <line x1="0" y1="140" x2={projected.width} y2="140" stroke="#DFDFE4" strokeWidth="1" />
            <line x1="85" y1="0" x2="85" y2={projected.height} stroke="#DFDFE4" strokeWidth="1" />
            <line x1="170" y1="0" x2="170" y2={projected.height} stroke="#DFDFE4" strokeWidth="1" />
            <line x1="255" y1="0" x2="255" y2={projected.height} stroke="#DFDFE4" strokeWidth="1" />

            {/* Compass marker */}
            <text
              x={projected.width - 16}
              y="18"
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              fill="#800020"
            >
              N↑
            </text>

            {/* Full upcoming dashed route */}
            <path
              d={projected.fullPath}
              fill="none"
              stroke="#C58B99"
              strokeWidth="3.5"
              strokeDasharray="6 5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Completed solid burgundy route */}
            {projected.completedPath && (
              <path
                d={projected.completedPath}
                fill="none"
                stroke="#800020"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Station nodes */}
            {projected.points.map((pt, idx) => {
              const isTerminal = idx === 0 || idx === projected.points.length - 1;
              const isCurrent = pt.status === 'current';
              const isSelected = idx === selectedIdx;

              return (
                <g
                  key={`${pt.stationCode}-${idx}`}
                  className="etn-route-node"
                  onClick={() => setSelectedIdx(idx)}
                  role="button"
                  tabIndex={0}
                  aria-label={`${pt.stationCode} ${pt.stationName}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedIdx(idx);
                    }
                  }}
                >
                  {isCurrent && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="11"
                      fill="#800020"
                      opacity="0.22"
                    />
                  )}
                  {isSelected && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="8.5"
                      fill="none"
                      stroke="#4A0012"
                      strokeWidth="2"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isCurrent ? 5.8 : isTerminal ? 5 : 3.8}
                    fill={
                      isCurrent
                        ? '#800020'
                        : pt.status === 'departed'
                          ? '#800020'
                          : '#F5F5F5'
                    }
                    stroke="#800020"
                    strokeWidth="2"
                  />
                  {(isTerminal || isCurrent || isSelected) && (
                    <text
                      x={pt.x}
                      y={pt.y - 10}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="800"
                      fill="#1D1D1F"
                    >
                      {pt.stationCode}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="etn-route-map-inspector">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.35rem' }}>
            <strong style={{ color: '#1D1D1F', fontSize: '0.86rem' }}>
              {activePoint.stationCode} — {activePoint.stationName}
              {activePoint.platform && (
                <span className="etn-rail-platform-tag">PF {activePoint.platform}</span>
              )}
            </strong>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#800020' }}>
              {activePoint.status === 'current'
                ? 'At Station ●'
                : activePoint.status === 'departed'
                  ? 'Departed ✓'
                  : 'Upcoming'}
            </span>
          </div>
          <div style={{ fontSize: '0.76rem', color: '#5A5A60', marginTop: '0.2rem' }}>
            {activePoint.distanceKm !== null && activePoint.distanceKm !== undefined
              ? `${Math.round(activePoint.distanceKm)} km`
              : 'Geo-verified stop'}
            {activePoint.arrival ? ` · Arr ${activePoint.arrival}` : ''}
            {activePoint.departure ? ` · Dep ${activePoint.departure}` : ''}
            {activePoint.delayMinutes !== null &&
            activePoint.delayMinutes !== undefined &&
            activePoint.delayMinutes > 0
              ? ` · Delayed +${Math.round(activePoint.delayMinutes)}m`
              : ''}
          </div>
        </div>
      </div>
    </details>
  );
}
