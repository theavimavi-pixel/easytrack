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

export interface MapMetroLine {
  id: string;
  name: string;
  colour: string;
  stationIds: readonly string[];
}

interface MappedStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
  lines: { label: string; colour: string }[];
  primaryColour: string;
  isInterchange: boolean;
}

interface MetroMapProps {
  networkName: string;
  stations: readonly MapStationPoint[];
  lines?: readonly MapMetroLine[];
}

type BasemapMode = 'streets' | 'light' | 'dark';

const BASEMAP_STYLES: Record<BasemapMode, { label: string; url: string }> = {
  streets: {
    label: 'Streets',
    url: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
  },
  light: {
    label: 'Detailed',
    url: 'https://tiles.openfreemap.org/styles/liberty',
  },
  dark: {
    label: 'Dark',
    url: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  },
};

function shortLineLabel(rawName: string): string {
  return (rawName.split(' (')[0] ?? rawName).trim();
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

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function MetroMap({ networkName, stations, lines = [] }: MetroMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);

  const [basemap, setBasemap] = useState<BasemapMode>('streets');
  const [activeLineLabel, setActiveLineLabel] = useState<string>('ALL');
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [userLoc, setUserLoc] = useState<{ lat: number; lon: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>('');
  const [mapReady, setMapReady] = useState<boolean>(false);

  const customEnvStyle = process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? null;
  const customEnvPmtiles = process.env.NEXT_PUBLIC_PMTILES_URL ?? null;

  const resolved = useMemo(() => {
    const activeStyleUrl = customEnvStyle ?? BASEMAP_STYLES[basemap].url;
    try {
      return {
        ok: true as const,
        config: resolveMapConfig({
          styleUrl: activeStyleUrl,
          pmtilesUrl: customEnvPmtiles,
          attribution: OSM_ATTRIBUTION,
        }),
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'invalid_map_config',
      };
    }
  }, [basemap, customEnvStyle, customEnvPmtiles]);

  // Unique line legend entries grouped by short line name (e.g. merges Blue Line branches cleanly)
  const legendLines = useMemo(() => {
    const map = new Map<string, { label: string; colour: string; stationIds: Set<string> }>();
    for (const l of lines) {
      const label = shortLineLabel(l.name);
      const existing = map.get(label);
      if (existing) {
        l.stationIds.forEach((id) => existing.stationIds.add(id));
      } else {
        map.set(label, {
          label,
          colour: l.colour || '#800020',
          stationIds: new Set(l.stationIds),
        });
      }
    }
    return Array.from(map.values());
  }, [lines]);

  // Enrich stations with their official line colors & interchange status
  const mappedStations = useMemo<MappedStation[]>(() => {
    const stationLines = new Map<string, { label: string; colour: string }[]>();
    for (const l of lines) {
      const label = shortLineLabel(l.name);
      const colour = l.colour || '#800020';
      for (const sid of l.stationIds) {
        const arr = stationLines.get(sid) ?? [];
        if (!arr.some((item) => item.label === label)) {
          arr.push({ label, colour });
        }
        stationLines.set(sid, arr);
      }
    }

    return stations
      .filter(
        (s): s is { id: string; name: string; lat: number; lon: number } =>
          typeof s.lat === 'number' &&
          typeof s.lon === 'number' &&
          Number.isFinite(s.lat) &&
          Number.isFinite(s.lon),
      )
      .map((s) => {
        const lineList = stationLines.get(s.id) ?? [{ label: networkName, colour: '#800020' }];
        return {
          ...s,
          lines: lineList,
          primaryColour: lineList[0]?.colour ?? '#800020',
          isInterchange: lineList.length > 1,
        };
      });
  }, [stations, lines, networkName]);

  const stationById = useMemo(() => {
    const m = new Map<string, MappedStation>();
    mappedStations.forEach((s) => m.set(s.id, s));
    return m;
  }, [mappedStations]);

  // Build GeoJSON for color-coded metro lines
  const linesGeoJson = useMemo(() => {
    const features = lines
      .map((line) => {
        const coords: [number, number][] = [];
        for (const sid of line.stationIds) {
          const st = stationById.get(sid);
          if (st) coords.push([st.lon, st.lat]);
        }
        if (coords.length < 2) return null;
        return {
          type: 'Feature' as const,
          properties: {
            id: line.id,
            name: line.name,
            label: shortLineLabel(line.name),
            colour: line.colour || '#800020',
          },
          geometry: {
            type: 'LineString' as const,
            coordinates: coords,
          },
        };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null);

    return { type: 'FeatureCollection' as const, features };
  }, [lines, stationById]);

  // Build GeoJSON for station dots & labels
  const stationsGeoJson = useMemo(() => {
    const features = mappedStations.map((st, idx) => ({
      type: 'Feature' as const,
      properties: {
        idx,
        id: st.id,
        name: st.name,
        colour: st.primaryColour,
        isInterchange: st.isInterchange ? 1 : 0,
        lineLabels: st.lines.map((l) => l.label).join(' · '),
        lineKeys: `|${st.lines.map((l) => l.label).join('|')}|`,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [st.lon, st.lat] as [number, number],
      },
    }));
    return { type: 'FeatureCollection' as const, features };
  }, [mappedStations]);

  // Reset state when switching city network
  useEffect(() => {
    setSelectedIdx(0);
    setActiveLineLabel('ALL');
    setSearchQuery('');
    setGpsStatus('');
  }, [networkName, mappedStations.length]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: number[] = [];
    mappedStations.forEach((st, idx) => {
      if (
        st.name.toLowerCase().includes(q) ||
        st.lines.some((l) => l.label.toLowerCase().includes(q))
      ) {
        hits.push(idx);
      }
    });
    return hits.slice(0, 7);
  }, [mappedStations, searchQuery]);

  function openStationPopup(map: maplibregl.Map, st: MappedStation) {
    if (popupRef.current) popupRef.current.remove();
    const badges = st.lines
      .map(
        (l) =>
          `<span style="display:inline-block;padding:2px 7px;border-radius:999px;background:${escapeHtml(
            l.colour,
          )};color:#fff;font-size:11px;font-weight:700;margin:2px 4px 0 0;">${escapeHtml(l.label)}</span>`,
      )
      .join('');
    const html = `
      <div style="font-family:system-ui,-apple-system,sans-serif;min-width:165px;">
        <div style="font-weight:800;font-size:13.5px;color:#1D1D1F;margin-bottom:3px;">${escapeHtml(st.name)}</div>
        <div>${badges}</div>
        <div style="margin-top:6px;">
          <a href="https://www.google.com/maps/search/?api=1&query=${st.lat},${st.lon}" target="_blank" rel="noopener noreferrer" style="font-size:11.5px;font-weight:700;color:#800020;text-decoration:none;">Open in Google Maps ↗</a>
        </div>
      </div>
    `;
    popupRef.current = new maplibregl.Popup({ offset: 14, closeButton: true })
      .setLngLat([st.lon, st.lat])
      .setHTML(html)
      .addTo(map);
  }

  // Initialize MapLibre GL real interactive street + colored metro lines map
  useEffect(() => {
    if (!resolved.ok) return;
    if (resolved.config.kind === 'schematic_fallback') return;
    if (!containerRef.current) return;

    setMapReady(false);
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
      zoom: 11.4,
      pitch: 0,
      attributionControl: { compact: true, customAttribution: resolved.config.attribution },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'top-right');
    map.addControl(new maplibregl.FullscreenControl(), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left');

    mapRef.current = map;

    const addTransitLayers = () => {
      if (map.getSource('etn-metro-lines')) return;

      map.addSource('etn-metro-lines', {
        type: 'geojson',
        data: linesGeoJson,
      });

      map.addSource('etn-metro-stations', {
        type: 'geojson',
        data: stationsGeoJson,
      });

      // White casing under metro lines so every line pops clearly over streets & labels
      map.addLayer({
        id: 'etn-metro-lines-casing',
        type: 'line',
        source: 'etn-metro-lines',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#FFFFFF',
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, 4.5, 13, 7.5, 16, 10],
          'line-opacity': 0.9,
        },
      });

      // Official color-coded metro lines (Red, Yellow, Blue, Pink, Magenta, Violet, Green, Orange, etc.)
      map.addLayer({
        id: 'etn-metro-lines-stroke',
        type: 'line',
        source: 'etn-metro-lines',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'colour'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, 2.8, 13, 4.6, 16, 6.4],
          'line-opacity': 0.95,
        },
      });

      // Station circles (interchange stations rendered slightly larger)
      map.addLayer({
        id: 'etn-metro-stations-circle',
        type: 'circle',
        source: 'etn-metro-stations',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            9,
            ['case', ['==', ['get', 'isInterchange'], 1], 4.8, 3.2],
            13,
            ['case', ['==', ['get', 'isInterchange'], 1], 7.2, 5.2],
            16,
            ['case', ['==', ['get', 'isInterchange'], 1], 9.5, 7],
          ],
          'circle-color': '#FFFFFF',
          'circle-stroke-color': ['get', 'colour'],
          'circle-stroke-width': ['case', ['==', ['get', 'isInterchange'], 1], 3.2, 2.2],
        },
      });

      // Station name labels (appear cleanly when zoomed in)
      map.addLayer({
        id: 'etn-metro-stations-label',
        type: 'symbol',
        source: 'etn-metro-stations',
        minzoom: 12,
        layout: {
          'text-field': ['get', 'name'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 12, 10.5, 15, 13],
          'text-offset': [0, 1.15],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': basemap === 'dark' ? '#F5F5F5' : '#1D1D1F',
          'text-halo-color': basemap === 'dark' ? '#141418' : '#FFFFFF',
          'text-halo-width': 1.6,
        },
      });

      map.on('mouseenter', 'etn-metro-stations-circle', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'etn-metro-stations-circle', () => {
        map.getCanvas().style.cursor = '';
      });
      map.on('click', 'etn-metro-stations-circle', (e) => {
        const feat = e.features?.[0];
        const idx = Number(feat?.properties?.idx);
        if (Number.isFinite(idx) && mappedStations[idx]) {
          setSelectedIdx(idx);
          openStationPopup(map, mappedStations[idx]!);
          map.easeTo({ center: [mappedStations[idx]!.lon, mappedStations[idx]!.lat], zoom: Math.max(map.getZoom(), 13.8), duration: 450 });
        }
      });

      // Fit full network cleanly on first load
      if (mappedStations.length >= 2) {
        const bounds = new maplibregl.LngLatBounds();
        mappedStations.forEach((st) => bounds.extend([st.lon, st.lat]));
        map.fitBounds(bounds, { padding: 38, maxZoom: 13.2, duration: 0 });
      }
      setMapReady(true);
    };

    map.on('load', addTransitLayers);

    // Resize smoothly whenever <details> opens or window resizes
    const ro = new ResizeObserver(() => {
      map.resize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      mapRef.current = null;
      map.remove();
      maplibregl.removeProtocol('pmtiles');
    };
  }, [resolved, linesGeoJson, stationsGeoJson, mappedStations, basemap]);

  // Apply line filter highlight & auto-fit to selected corridor
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (!map.getLayer('etn-metro-lines-stroke')) return;

    if (activeLineLabel === 'ALL') {
      map.setPaintProperty('etn-metro-lines-stroke', 'line-opacity', 0.95);
      map.setPaintProperty('etn-metro-lines-casing', 'line-opacity', 0.9);
      map.setPaintProperty('etn-metro-stations-circle', 'circle-opacity', 1);
      map.setPaintProperty('etn-metro-stations-circle', 'circle-stroke-opacity', 1);
      if (mappedStations.length >= 2) {
        const bounds = new maplibregl.LngLatBounds();
        mappedStations.forEach((st) => bounds.extend([st.lon, st.lat]));
        map.fitBounds(bounds, { padding: 38, maxZoom: 13.2, duration: 600 });
      }
      return;
    }

    map.setPaintProperty('etn-metro-lines-stroke', 'line-opacity', [
      'case',
      ['==', ['get', 'label'], activeLineLabel],
      1,
      0.2,
    ]);
    map.setPaintProperty('etn-metro-lines-casing', 'line-opacity', [
      'case',
      ['==', ['get', 'label'], activeLineLabel],
      0.95,
      0.15,
    ]);
    const matchToken = `|${activeLineLabel}|`;
    map.setPaintProperty('etn-metro-stations-circle', 'circle-opacity', [
      'case',
      ['!=', ['index-of', matchToken, ['get', 'lineKeys']], -1],
      1,
      0.22,
    ]);
    map.setPaintProperty('etn-metro-stations-circle', 'circle-stroke-opacity', [
      'case',
      ['!=', ['index-of', matchToken, ['get', 'lineKeys']], -1],
      1,
      0.22,
    ]);

    const lineStations = mappedStations.filter((st) =>
      st.lines.some((l) => l.label === activeLineLabel),
    );
    if (lineStations.length >= 2) {
      const bounds = new maplibregl.LngLatBounds();
      lineStations.forEach((st) => bounds.extend([st.lon, st.lat]));
      map.fitBounds(bounds, { padding: 48, maxZoom: 13.8, duration: 650 });
    }
  }, [activeLineLabel, mapReady, mappedStations]);

  function selectStation(idx: number, fly = true) {
    const safeIdx = Math.max(0, Math.min(mappedStations.length - 1, idx));
    setSelectedIdx(safeIdx);
    const target = mappedStations[safeIdx];
    const map = mapRef.current;
    if (target && map) {
      openStationPopup(map, target);
      if (fly) {
        map.flyTo({ center: [target.lon, target.lat], zoom: 14.6, duration: 700 });
      }
    }
  }

  function handleFitAll() {
    setActiveLineLabel('ALL');
    const map = mapRef.current;
    if (!map || mappedStations.length < 2) return;
    const bounds = new maplibregl.LngLatBounds();
    mappedStations.forEach((st) => bounds.extend([st.lon, st.lat]));
    map.fitBounds(bounds, { padding: 38, maxZoom: 13.2, duration: 600 });
  }

  function handleLocateMe() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('GPS is unavailable on this browser.');
      return;
    }
    setGpsStatus('Finding your location & nearest metro...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLoc = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setUserLoc(nextLoc);
        const map = mapRef.current;
        if (map) {
          if (userMarkerRef.current) userMarkerRef.current.remove();
          const el = document.createElement('div');
          el.className = 'etn-user-gps-dot';
          userMarkerRef.current = new maplibregl.Marker({ element: el })
            .setLngLat([nextLoc.lon, nextLoc.lat])
            .setPopup(new maplibregl.Popup({ offset: 12 }).setText('You are here'))
            .addTo(map);
        }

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
          const nearest = mappedStations[bestIdx]!;
          setGpsStatus(`Nearest: ${nearest.name} (${bestKm.toFixed(1)} km away)`);
          if (map) {
            openStationPopup(map, nearest);
            const bounds = new maplibregl.LngLatBounds();
            bounds.extend([nextLoc.lon, nextLoc.lat]);
            bounds.extend([nearest.lon, nearest.lat]);
            map.fitBounds(bounds, { padding: 70, maxZoom: 14.8, duration: 750 });
          }
        }
      },
      () => {
        setGpsStatus('Location permission denied — tap any station on the map.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }

  if (!resolved.ok) {
    return (
      <div className="etn-map-shell">
        <div className="etn-map-fallback" role="alert">
          <strong>Map configuration blocked ({resolved.error}).</strong>
        </div>
      </div>
    );
  }

  const activeStation = mappedStations[selectedIdx] ?? mappedStations[0] ?? null;
  const activeDistanceKm =
    activeStation && userLoc
      ? haversineKm(userLoc.lat, userLoc.lon, activeStation.lat, activeStation.lon)
      : null;

  return (
    <div className="etn-map-shell">
      {/* Search + GPS + Basemap Switcher Toolbar */}
      <div className="etn-map-toolbar">
        <div className="etn-map-search-wrap">
          <input
            type="search"
            className="etn-map-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${mappedStations.length} ${networkName} stations or lines...`}
            aria-label={`Search ${networkName} stations`}
          />
        </div>
        <div className="etn-map-ctrl-group">
          <button
            type="button"
            className="etn-map-ctrl-btn etn-map-ctrl-btn--primary"
            onClick={handleLocateMe}
            title="Show your location and nearest metro station"
          >
            Near Me
          </button>
          <button type="button" className="etn-map-ctrl-btn" onClick={handleFitAll} title="Fit full metro network">
            Fit All
          </button>
          {!customEnvStyle &&
            (['streets', 'light', 'dark'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`etn-map-ctrl-btn ${basemap === mode ? 'etn-map-ctrl-btn--active' : ''}`}
                onClick={() => setBasemap(mode)}
              >
                {BASEMAP_STYLES[mode].label}
              </button>
            ))}
        </div>
      </div>

      {/* Color-Coded Metro Line Legend & Filter Bar */}
      {legendLines.length > 0 && (
        <div className="etn-map-legend" role="group" aria-label="Filter metro lines by color">
          <button
            type="button"
            className={`etn-line-pill ${activeLineLabel === 'ALL' ? 'etn-line-pill--active' : ''}`}
            onClick={() => setActiveLineLabel('ALL')}
          >
            All Lines ({legendLines.length})
          </button>
          {legendLines.map((line) => (
            <button
              key={line.label}
              type="button"
              className={`etn-line-pill ${activeLineLabel === line.label ? 'etn-line-pill--active' : ''}`}
              onClick={() => setActiveLineLabel((prev) => (prev === line.label ? 'ALL' : line.label))}
            >
              <span className="etn-line-dot" style={{ background: line.colour }} aria-hidden="true" />
              {line.label}
            </button>
          ))}
        </div>
      )}

      {/* Search Result Chips */}
      {searchResults.length > 0 && (
        <div className="etn-map-search-chips" role="listbox" aria-label="Matching stations">
          {searchResults.map((idx) => {
            const st = mappedStations[idx]!;
            return (
              <button
                key={st.id}
                type="button"
                className={`etn-map-chip ${idx === selectedIdx ? 'etn-map-chip--active' : ''}`}
                onClick={() => selectStation(idx, true)}
              >
                <span className="etn-line-dot" style={{ background: st.primaryColour }} aria-hidden="true" />
                {st.name}
              </button>
            );
          })}
        </div>
      )}

      {gpsStatus && <div className="etn-map-status-bar">{gpsStatus}</div>}

      {/* Real Interactive WebGL Street + Colored Metro Lines Map */}
      <div
        ref={containerRef}
        className="etn-map-canvas etn-map-canvas--tall"
        aria-label={`${networkName} interactive street and metro lines map`}
      />

      {/* Selected Station Inspector */}
      {activeStation && (
        <div className="etn-map-inspector">
          <div className="etn-map-inspector-main">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
              <strong>{activeStation.name}</strong>
              {activeStation.lines.map((l) => (
                <span
                  key={l.label}
                  className="etn-station-line-badge"
                  style={{ background: l.colour }}
                >
                  {l.label}
                </span>
              ))}
            </div>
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
              onClick={() => selectStation(selectedIdx - 1, true)}
              disabled={selectedIdx <= 0}
            >
              ← Prev
            </button>
            <button
              type="button"
              className="etn-map-ctrl-btn"
              onClick={() => selectStation(selectedIdx + 1, true)}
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
    </div>
  );
}
