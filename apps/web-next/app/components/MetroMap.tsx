'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import { OSM_ATTRIBUTION, resolveMapConfig } from '../../../../packages/ui/src/map-config.ts';

export interface MapStationPoint {
  id: string;
  name: string;
  lat: number | null;
  lon: number | null;
}

interface MappedStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

interface MetroMapProps {
  networkName: string;
  stations: readonly MapStationPoint[];
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function MetroMap({ networkName, stations }: MetroMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<maplibregl.Map | null>(null);

  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAllLabels, setShowAllLabels] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const [userLoc, setUserLoc] = useState<{ lat: number; lon: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>('');

  const resolved = useMemo(() => {
    try {
      return {
        ok: true as const,
        config: resolveMapConfig({
          styleUrl: process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? null,
          pmtilesUrl: process.env.NEXT_PUBLIC_PMTILES_URL ?? null,
          attribution: OSM_ATTRIBUTION,
        }),
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'invalid_map_config',
      };
    }
  }, []);

  const mappedStations = useMemo<MappedStation[]>(
    () =>
      stations.filter(
        (s): s is MappedStation =>
          typeof s.lat === 'number' &&
          typeof s.lon === 'number' &&
          Number.isFinite(s.lat) &&
          Number.isFinite(s.lon),
      ),
    [stations],
  );

  // Reset selection & viewport when network changes
  useEffect(() => {
    setSelectedIdx(0);
    setSearchQuery('');
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [networkName, mappedStations.length]);

  const matchingIndices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return new Set<number>();
    const set = new Set<number>();
    mappedStations.forEach((st, idx) => {
      if (st.name.toLowerCase().includes(q) || st.id.toLowerCase().includes(q)) {
        set.add(idx);
      }
    });
    return set;
  }, [mappedStations, searchQuery]);

  const nearestStation = useMemo(() => {
    if (!userLoc || mappedStations.length === 0) return null;
    let bestIdx = 0;
    let bestKm = Infinity;
    mappedStations.forEach((st, idx) => {
      const d = haversineKm(userLoc.lat, userLoc.lon, st.lat, st.lon);
      if (d < bestKm) {
        bestKm = d;
        bestIdx = idx;
      }
    });
    return { idx: bestIdx, km: bestKm };
  }, [userLoc, mappedStations]);

  const projected = useMemo(() => {
    if (mappedStations.length === 0) return null;
    const width = 560;
    const height = 310;
    const padX = 44;
    const padY = 34;

    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLon = Infinity;
    let maxLon = -Infinity;

    for (const s of mappedStations) {
      if (s.lat < minLat) minLat = s.lat;
      if (s.lat > maxLat) maxLat = s.lat;
      if (s.lon < minLon) minLon = s.lon;
      if (s.lon > maxLon) maxLon = s.lon;
    }

    const latSpan = Math.max(0.03, maxLat - minLat);
    const lonSpan = Math.max(0.03, maxLon - minLon);

    const projectPoint = (lat: number, lon: number) => ({
      x: Math.round((padX + ((lon - minLon) / lonSpan) * (width - padX * 2)) * 10) / 10,
      y: Math.round((height - padY - ((lat - minLat) / latSpan) * (height - padY * 2)) * 10) / 10,
    });

    const points = mappedStations.map((s) => ({
      ...s,
      ...projectPoint(s.lat, s.lon),
    }));

    const userPt = userLoc ? projectPoint(userLoc.lat, userLoc.lon) : null;

    // Connect nearby consecutive stations with subtle corridor segments (skip long jumps across separate lines)
    const segments: string[] = [];
    for (let i = 1; i < points.length; i += 1) {
      const prev = points[i - 1]!;
      const curr = points[i]!;
      const km = haversineKm(prev.lat, prev.lon, curr.lat, curr.lon);
      if (km <= 5.5) {
        segments.push(`M ${prev.x} ${prev.y} L ${curr.x} ${curr.y}`);
      }
    }

    return { width, height, points, userPt, corridorPath: segments.join(' ') };
  }, [mappedStations, userLoc]);

  useEffect(() => {
    if (!resolved.ok) return;
    if (resolved.config.kind === 'schematic_fallback') return;
    if (!containerRef.current) return;

    const protocol = new Protocol();
    maplibregl.addProtocol('pmtiles', protocol.tile);

    const center: [number, number] =
      mappedStations.length > 0 ? [mappedStations[0]!.lon, mappedStations[0]!.lat] : [77.209, 28.6139];

    const style: string | maplibregl.StyleSpecification =
      resolved.config.kind === 'commercial_style'
        ? resolved.config.styleUrl
        : {
            version: 8,
            sources: {
              etn_pmtiles: {
                type: 'vector',
                url: resolved.config.pmtilesUrl.startsWith('pmtiles://')
                  ? resolved.config.pmtilesUrl
                  : `pmtiles://${resolved.config.pmtilesUrl}`,
                attribution: resolved.config.attribution,
              },
            },
            layers: [
              { id: 'background', type: 'background', paint: { 'background-color': '#ECECEC' } },
            ],
          };

    const map = new maplibregl.Map({
      container: containerRef.current,
      style,
      center,
      zoom: 11.5,
      attributionControl: { compact: false, customAttribution: resolved.config.attribution },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    map.addControl(
      new maplibregl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: false,
      }),
      'top-right',
    );

    const bounds = new maplibregl.LngLatBounds();
    for (const st of mappedStations) {
      bounds.extend([st.lon, st.lat]);
      new maplibregl.Marker({ color: '#800020' })
        .setLngLat([st.lon, st.lat])
        .setPopup(new maplibregl.Popup({ offset: 18 }).setText(st.name))
        .addTo(map);
    }

    if (mappedStations.length >= 2) {
      map.fitBounds(bounds, { padding: 40, maxZoom: 13.5, duration: 0 });
    }

    mapInstanceRef.current = map;

    return () => {
      mapInstanceRef.current = null;
      map.remove();
      maplibregl.removeProtocol('pmtiles');
    };
  }, [resolved, mappedStations]);

  function handleLocateMe() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('GPS is unavailable on this browser.');
      return;
    }
    setGpsStatus('Finding nearest station...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLoc = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setUserLoc(nextLoc);
        if (mappedStations.length > 0) {
          let bestIdx = 0;
          let bestKm = Infinity;
          mappedStations.forEach((st, idx) => {
            const d = haversineKm(nextLoc.lat, nextLoc.lon, st.lat, st.lon);
            if (d < bestKm) {
              bestKm = d;
              bestIdx = idx;
            }
          });
          setSelectedIdx(bestIdx);
          setGpsStatus(`Nearest: ${mappedStations[bestIdx]!.name} (${bestKm.toFixed(1)} km)`);
          if (mapInstanceRef.current) {
            mapInstanceRef.current.flyTo({
              center: [mappedStations[bestIdx]!.lon, mappedStations[bestIdx]!.lat],
              zoom: 14,
              duration: 700,
            });
          }
        }
      },
      () => {
        setGpsStatus('Location permission denied — tap any station on the map.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }

  function selectStation(idx: number) {
    const safeIdx = Math.max(0, Math.min(mappedStations.length - 1, idx));
    setSelectedIdx(safeIdx);
    const target = mappedStations[safeIdx];
    if (target && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo({ center: [target.lon, target.lat], zoom: 14, duration: 650 });
    }
  }

  function adjustZoom(delta: number) {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3.5, Math.round((prev + delta) * 10) / 10));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  if (!resolved.ok) {
    return (
      <div className="etn-map-shell">
        <div className="etn-map-fallback" role="alert">
          <strong>Map configuration blocked ({resolved.error}).</strong>
          <p>
            Configure <code>NEXT_PUBLIC_MAP_STYLE_URL</code> (commercial HTTPS vector style) or{' '}
            <code>NEXT_PUBLIC_PMTILES_URL</code> (self-hosted PMTiles). Community OpenStreetMap tile servers are
            blocked by policy.
          </p>
        </div>
      </div>
    );
  }

  const activeStation = mappedStations[selectedIdx] ?? mappedStations[0] ?? null;
  const activeDistanceKm =
    activeStation && userLoc ? haversineKm(userLoc.lat, userLoc.lon, activeStation.lat, activeStation.lon) : null;

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return Array.from(matchingIndices).slice(0, 6);
  }, [matchingIndices, searchQuery]);

  if (resolved.config.kind === 'schematic_fallback') {
    const w = projected?.width ?? 560;
    const h = projected?.height ?? 310;
    const viewW = w / zoom;
    const viewH = h / zoom;
    const maxPanX = (w - viewW) / 2;
    const maxPanY = (h - viewH) / 2;
    const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, pan.x));
    const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, pan.y));
    const vbX = (w - viewW) / 2 - clampedPanX;
    const vbY = (h - viewH) / 2 - clampedPanY;

    return (
      <div className="etn-map-shell">
        <div className="etn-map-toolbar">
          <div className="etn-map-search-wrap">
            <input
              type="search"
              className="etn-map-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${mappedStations.length} ${networkName} stations...`}
              aria-label={`Search ${networkName} stations on map`}
            />
          </div>
          <div className="etn-map-ctrl-group">
            <button
              type="button"
              className="etn-map-ctrl-btn etn-map-ctrl-btn--primary"
              onClick={handleLocateMe}
              title="Find nearest metro station using GPS"
            >
              Near Me
            </button>
            <button
              type="button"
              className={`etn-map-ctrl-btn ${showAllLabels ? 'etn-map-ctrl-btn--active' : ''}`}
              onClick={() => setShowAllLabels((v) => !v)}
              title="Toggle station labels"
            >
              {showAllLabels ? 'Labels On' : 'Labels'}
            </button>
            <button
              type="button"
              className="etn-map-ctrl-btn"
              onClick={() => adjustZoom(0.5)}
              aria-label="Zoom in map"
              title="Zoom in"
            >
              +
            </button>
            <button
              type="button"
              className="etn-map-ctrl-btn"
              onClick={() => adjustZoom(-0.5)}
              aria-label="Zoom out map"
              title="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              className="etn-map-ctrl-btn"
              onClick={resetView}
              title="Reset zoom and pan"
            >
              Reset
            </button>
          </div>
        </div>

        {searchResults.length > 0 && (
          <div className="etn-map-search-chips" role="listbox" aria-label="Matching stations">
            {searchResults.map((idx) => {
              const st = mappedStations[idx]!;
              return (
                <button
                  key={st.id}
                  type="button"
                  className={`etn-map-chip ${idx === selectedIdx ? 'etn-map-chip--active' : ''}`}
                  onClick={() => {
                    selectStation(idx);
                    if (zoom < 1.5) setZoom(1.5);
                  }}
                >
                  {st.name}
                </button>
              );
            })}
          </div>
        )}

        {gpsStatus && <div className="etn-map-status-bar">{gpsStatus}</div>}

        {projected ? (
          <div
            className={`etn-geo-stage ${isDragging ? 'etn-geo-stage--dragging' : ''}`}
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
              className="etn-geo-svg"
              role="img"
              aria-label={`${networkName} interactive station map`}
            >
              {/* Geographic grid */}
              {[0.2, 0.4, 0.6, 0.8].map((ratio) => (
                <g key={ratio}>
                  <line x1="0" y1={h * ratio} x2={w} y2={h * ratio} stroke="#DFDFE4" strokeWidth="1" />
                  <line x1={w * ratio} y1="0" x2={w * ratio} y2={h} stroke="#DFDFE4" strokeWidth="1" />
                </g>
              ))}

              {/* Compass */}
              <text x={w - 18} y="20" textAnchor="middle" fontSize="10" fontWeight="800" fill="#800020">
                N↑
              </text>

              {/* Metro corridors */}
              {projected.corridorPath && (
                <path
                  d={projected.corridorPath}
                  fill="none"
                  stroke="#C58B99"
                  strokeWidth={Math.max(1.8, 3 / Math.sqrt(zoom))}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* User GPS marker if available */}
              {projected.userPt && (
                <g>
                  <circle
                    cx={projected.userPt.x}
                    cy={projected.userPt.y}
                    r={11 / Math.sqrt(zoom)}
                    fill="#800020"
                    opacity="0.2"
                    className="etn-map-pulse"
                  />
                  <circle
                    cx={projected.userPt.x}
                    cy={projected.userPt.y}
                    r={4.5 / Math.sqrt(zoom)}
                    fill="#1D1D1F"
                    stroke="#FFFFFF"
                    strokeWidth={1.6 / Math.sqrt(zoom)}
                  />
                </g>
              )}

              {/* Station nodes */}
              {projected.points.map((pt, idx) => {
                const isSelected = idx === selectedIdx;
                const isMatch = matchingIndices.has(idx);
                const isNearest = nearestStation?.idx === idx;
                const showLabel =
                  isSelected ||
                  isNearest ||
                  isMatch ||
                  (showAllLabels && (zoom >= 1.5 || projected.points.length <= 28));
                const baseR = isSelected ? 6.2 : isMatch || isNearest ? 5 : 3.4;

                return (
                  <g
                    key={`${pt.id}-${idx}`}
                    className="etn-route-node"
                    onClick={() => selectStation(idx)}
                    role="button"
                    tabIndex={0}
                    aria-label={pt.name}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectStation(idx);
                      }
                    }}
                  >
                    <title>{pt.name}</title>
                    {isSelected && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={11 / Math.sqrt(zoom)}
                        fill="#800020"
                        opacity="0.2"
                        className="etn-map-pulse"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={baseR / Math.sqrt(zoom)}
                      fill={isSelected ? '#800020' : isMatch ? '#4A0012' : '#F5F5F5'}
                      stroke="#800020"
                      strokeWidth={Math.max(1.2, 2 / Math.sqrt(zoom))}
                    />
                    {showLabel && (
                      <text
                        x={pt.x}
                        y={pt.y - 8 / Math.sqrt(zoom)}
                        textAnchor="middle"
                        fontSize={Math.max(7, 9.5 / Math.sqrt(zoom))}
                        fontWeight={isSelected ? '800' : '700'}
                        fill="#1D1D1F"
                      >
                        {pt.name.length > 20 ? `${pt.name.slice(0, 18)}…` : pt.name}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
            <div className="etn-map-zoom-badge">
              {Math.round(zoom * 100)}% · Drag to pan · {mappedStations.length} stations
            </div>
          </div>
        ) : (
          <div className="etn-map-fallback">
            <strong>{networkName}</strong> — No geo-coordinates available for this network yet.
          </div>
        )}

        {activeStation && (
          <div className="etn-map-inspector">
            <div className="etn-map-inspector-main">
              <strong>{activeStation.name}</strong>
              <span>
                Station {selectedIdx + 1} of {mappedStations.length} · {activeStation.lat.toFixed(4)}°N,{' '}
                {activeStation.lon.toFixed(4)}°E
                {activeDistanceKm !== null ? ` · ${activeDistanceKm.toFixed(1)} km away` : ''}
              </span>
            </div>
            <div className="etn-map-inspector-actions">
              <button
                type="button"
                className="etn-map-ctrl-btn"
                onClick={() => selectStation(selectedIdx - 1)}
                disabled={selectedIdx <= 0}
              >
                ← Prev
              </button>
              <button
                type="button"
                className="etn-map-ctrl-btn"
                onClick={() => selectStation(selectedIdx + 1)}
                disabled={selectedIdx >= mappedStations.length - 1}
              >
                Next →
              </button>
              <a
                className="etn-map-ctrl-btn etn-map-ctrl-btn--primary"
                href={`https://www.google.com/maps/search/?api=1&query=${activeStation.lat},${activeStation.lon}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Google Maps ↗
              </a>
            </div>
          </div>
        )}

        <div className="etn-map-attrib">
          {networkName} Interactive Geo-Map · {resolved.config.attribution}
        </div>
      </div>
    );
  }

  return (
    <div className="etn-map-shell">
      <div className="etn-map-toolbar">
        <div className="etn-map-search-wrap">
          <input
            type="search"
            className="etn-map-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Jump to ${networkName} station...`}
            aria-label={`Jump to ${networkName} station`}
          />
        </div>
        <div className="etn-map-ctrl-group">
          <button
            type="button"
            className="etn-map-ctrl-btn etn-map-ctrl-btn--primary"
            onClick={handleLocateMe}
          >
            Near Me
          </button>
        </div>
      </div>
      {searchResults.length > 0 && (
        <div className="etn-map-search-chips">
          {searchResults.map((idx) => {
            const st = mappedStations[idx]!;
            return (
              <button
                key={st.id}
                type="button"
                className={`etn-map-chip ${idx === selectedIdx ? 'etn-map-chip--active' : ''}`}
                onClick={() => selectStation(idx)}
              >
                {st.name}
              </button>
            );
          })}
        </div>
      )}
      {gpsStatus && <div className="etn-map-status-bar">{gpsStatus}</div>}
      <div ref={containerRef} className="etn-map-canvas" aria-label={`${networkName} interactive map`} />
    </div>
  );
}
