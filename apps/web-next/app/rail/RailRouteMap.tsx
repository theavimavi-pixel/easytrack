'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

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
  const [showAllCodes, setShowAllCodes] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  useEffect(() => {
    setSelectedIdx(defaultIdx);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [trainNumber, defaultIdx]);

  const projected = useMemo(() => {
    if (validStops.length < 2) return null;
    const width = 380;
    const height = 210;
    const padX = 36;
    const padY = 28;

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

    const lastDistance = points[points.length - 1]?.distanceKm ?? null;
    const progressPct = Math.round(((Math.max(0, splitIdx) + 1) / points.length) * 100);

    return { width, height, points, fullPath, completedPath, splitIdx, lastDistance, progressPct };
  }, [validStops]);

  if (!projected) return null;

  const safeIdx = Math.max(0, Math.min(projected.points.length - 1, selectedIdx));
  const activePoint = projected.points[safeIdx] ?? projected.points[defaultIdx] ?? projected.points[0]!;
  const remainingKm =
    projected.lastDistance !== null &&
    activePoint.distanceKm !== null &&
    activePoint.distanceKm !== undefined
      ? Math.max(0, Math.round(projected.lastDistance - activePoint.distanceKm))
      : null;

  const viewW = projected.width / zoom;
  const viewH = projected.height / zoom;
  const maxPanX = (projected.width - viewW) / 2;
  const maxPanY = (projected.height - viewH) / 2;
  const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, pan.x));
  const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, pan.y));
  const vbX = (projected.width - viewW) / 2 - clampedPanX;
  const vbY = (projected.height - viewH) / 2 - clampedPanY;

  function adjustZoom(delta: number) {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3.5, Math.round((prev + delta) * 10) / 10));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }

  return (
    <details className="etn-collapse-card etn-route-map-card" open>
      <summary className="etn-collapse-summary">
        <div>
          <h3 className="etn-collapse-summary-title">
            Interactive Live Route Map ({projected.points.length} Geo-Stops · {projected.progressPct}%)
          </h3>
          <p className="etn-collapse-summary-sub">
            Zoom, drag, scrub stops, or tap any station on Train {trainNumber}&apos;s live path.
          </p>
        </div>
        <span className="etn-collapse-toggle">
          <span className="etn-collapse-toggle-open">Show ▼</span>
          <span className="etn-collapse-toggle-close">Hide ▲</span>
        </span>
      </summary>

      <div className="etn-collapse-body">
        {/* Interactive Map Controls Bar */}
        <div className="etn-rail-map-controls">
          <div className="etn-map-ctrl-group">
            <button
              type="button"
              className="etn-map-ctrl-btn etn-map-ctrl-btn--primary"
              onClick={() => {
                setSelectedIdx(defaultIdx);
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              title="Jump back to live train position"
            >
              Live Train ●
            </button>
            <button
              type="button"
              className={`etn-map-ctrl-btn ${showAllCodes ? 'etn-map-ctrl-btn--active' : ''}`}
              onClick={() => setShowAllCodes((v) => !v)}
            >
              {showAllCodes ? 'Codes On' : 'All Codes'}
            </button>
          </div>
          <div className="etn-map-ctrl-group">
            <button
              type="button"
              className="etn-map-ctrl-btn"
              onClick={() => adjustZoom(0.5)}
              aria-label="Zoom in route map"
            >
              +
            </button>
            <button
              type="button"
              className="etn-map-ctrl-btn"
              onClick={() => adjustZoom(-0.5)}
              aria-label="Zoom out route map"
            >
              −
            </button>
            <button
              type="button"
              className="etn-map-ctrl-btn"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
            >
              {Math.round(zoom * 100)}%
            </button>
          </div>
        </div>

        <div
          className={`etn-route-map-canvas ${isDragging ? 'etn-geo-stage--dragging' : ''}`}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('.etn-route-node')) return;
            setIsDragging(true);
            dragStartRef.current = { x: e.clientX, y: e.clientY, panX: clampedPanX, panY: clampedPanY };
            (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!isDragging || !dragStartRef.current) return;
            const dx = (e.clientX - dragStartRef.current.x) / zoom;
            const dy = (e.clientY - dragStartRef.current.y) / zoom;
            setPan({
              x: dragStartRef.current.panX + dx,
              y: dragStartRef.current.panY + dy,
            });
          }}
          onPointerUp={() => {
            setIsDragging(false);
            dragStartRef.current = null;
          }}
          onPointerCancel={() => {
            setIsDragging(false);
            dragStartRef.current = null;
          }}
        >
          <svg
            viewBox={`${vbX.toFixed(1)} ${vbY.toFixed(1)} ${viewW.toFixed(1)} ${viewH.toFixed(1)}`}
            className="etn-route-map-svg"
            role="img"
            aria-label={`Geographic route map for train ${trainNumber}`}
          >
            {/* Subtle geographic gridlines */}
            <line x1="0" y1="52" x2={projected.width} y2="52" stroke="#DFDFE4" strokeWidth="1" />
            <line x1="0" y1="105" x2={projected.width} y2="105" stroke="#DFDFE4" strokeWidth="1" />
            <line x1="0" y1="158" x2={projected.width} y2="158" stroke="#DFDFE4" strokeWidth="1" />
            <line x1="95" y1="0" x2="95" y2={projected.height} stroke="#DFDFE4" strokeWidth="1" />
            <line x1="190" y1="0" x2="190" y2={projected.height} stroke="#DFDFE4" strokeWidth="1" />
            <line x1="285" y1="0" x2="285" y2={projected.height} stroke="#DFDFE4" strokeWidth="1" />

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
              strokeWidth={Math.max(2, 3.5 / Math.sqrt(zoom))}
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
                strokeWidth={Math.max(2.4, 4 / Math.sqrt(zoom))}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Station nodes */}
            {projected.points.map((pt, idx) => {
              const isTerminal = idx === 0 || idx === projected.points.length - 1;
              const isCurrent = pt.status === 'current';
              const isSelected = idx === safeIdx;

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
                  <title>{`${pt.stationCode} — ${pt.stationName}`}</title>
                  {isCurrent && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={12 / Math.sqrt(zoom)}
                      fill="#800020"
                      opacity="0.24"
                      className="etn-map-pulse"
                    />
                  )}
                  {isSelected && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={8.8 / Math.sqrt(zoom)}
                      fill="none"
                      stroke="#4A0012"
                      strokeWidth={Math.max(1.4, 2 / Math.sqrt(zoom))}
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={(isCurrent ? 5.8 : isTerminal ? 5 : 3.8) / Math.sqrt(zoom)}
                    fill={
                      isCurrent
                        ? '#800020'
                        : pt.status === 'departed'
                          ? '#800020'
                          : '#F5F5F5'
                    }
                    stroke="#800020"
                    strokeWidth={Math.max(1.3, 2 / Math.sqrt(zoom))}
                  />
                  {(showAllCodes || isTerminal || isCurrent || isSelected) && (
                    <text
                      x={pt.x}
                      y={pt.y - 10 / Math.sqrt(zoom)}
                      textAnchor="middle"
                      fontSize={Math.max(7.2, 9.5 / Math.sqrt(zoom))}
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

        {/* Route Stop Scrubber */}
        <div className="etn-route-scrubber">
          <button
            type="button"
            className="etn-map-ctrl-btn"
            onClick={() => setSelectedIdx((i) => Math.max(0, i - 1))}
            disabled={safeIdx <= 0}
            aria-label="Previous stop"
          >
            ← Prev
          </button>
          <input
            type="range"
            className="etn-route-slider"
            min={0}
            max={projected.points.length - 1}
            value={safeIdx}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            aria-label="Scrub along train stops"
          />
          <button
            type="button"
            className="etn-map-ctrl-btn"
            onClick={() => setSelectedIdx((i) => Math.min(projected.points.length - 1, i + 1))}
            disabled={safeIdx >= projected.points.length - 1}
            aria-label="Next stop"
          >
            Next →
          </button>
        </div>

        {/* Selected Station Inspector */}
        <div className="etn-route-map-inspector">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.35rem', alignItems: 'center' }}>
            <strong style={{ color: '#1D1D1F', fontSize: '0.86rem' }}>
              {activePoint.stationCode} — {activePoint.stationName}
              {activePoint.platform && (
                <span className="etn-rail-platform-tag">PF {activePoint.platform}</span>
              )}
            </strong>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#800020' }}>
              Stop {safeIdx + 1}/{projected.points.length} ·{' '}
              {activePoint.status === 'current'
                ? 'At Station ●'
                : activePoint.status === 'departed'
                  ? 'Departed ✓'
                  : 'Upcoming'}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', marginTop: '0.3rem' }}>
            <div style={{ fontSize: '0.76rem', color: '#5A5A60' }}>
              {activePoint.distanceKm !== null && activePoint.distanceKm !== undefined
                ? `${Math.round(activePoint.distanceKm)} km`
                : 'Geo-verified stop'}
              {remainingKm !== null ? ` (${remainingKm} km left)` : ''}
              {activePoint.arrival ? ` · Arr ${activePoint.arrival}` : ''}
              {activePoint.departure ? ` · Dep ${activePoint.departure}` : ''}
              {activePoint.delayMinutes !== null &&
              activePoint.delayMinutes !== undefined &&
              activePoint.delayMinutes > 0
                ? ` · Delayed +${Math.round(activePoint.delayMinutes)}m`
                : ''}
            </div>
            <a
              className="etn-map-ctrl-btn"
              href={`https://www.google.com/maps/search/?api=1&query=${activePoint.lat},${activePoint.lng}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Maps ↗
            </a>
          </div>
        </div>
      </div>
    </details>
  );
}
