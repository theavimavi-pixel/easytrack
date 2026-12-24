'use client';

import { useEffect, useMemo, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import { OSM_ATTRIBUTION, resolveMapConfig } from '../../../../packages/ui/src/map-config.ts';

export interface MapStationPoint {
  id: string;
  name: string;
  lat: number | null;
  lon: number | null;
}

interface MetroMapProps {
  networkName: string;
  stations: readonly MapStationPoint[];
}

export default function MetroMap({ networkName, stations }: MetroMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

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

  const mappedStations = useMemo(
    () => stations.filter((s): s is { id: string; name: string; lat: number; lon: number } => s.lat !== null && s.lon !== null),
    [stations],
  );

  useEffect(() => {
    if (!resolved.ok) return;
    if (resolved.config.kind === 'schematic_fallback') return;
    if (!containerRef.current) return;

    const protocol = new Protocol();
    maplibregl.addProtocol('pmtiles', protocol.tile);

    const center: [number, number] =
      mappedStations.length > 0 ? [mappedStations[0].lon, mappedStations[0].lat] : [76.299, 10.0005];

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
              { id: 'background', type: 'background', paint: { 'background-color': '#f4f6f9' } },
            ],
          };

    const map = new maplibregl.Map({
      container: containerRef.current,
      style,
      center,
      zoom: 11.5,
      attributionControl: { compact: false, customAttribution: resolved.config.attribution },
    });

    for (const st of mappedStations) {
      new maplibregl.Marker({ color: '#1f5fbf' })
        .setLngLat([st.lon, st.lat])
        .setPopup(new maplibregl.Popup().setText(st.name))
        .addTo(map);
    }

    return () => {
      map.remove();
      maplibregl.removeProtocol('pmtiles');
    };
  }, [resolved, mappedStations]);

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

  if (resolved.config.kind === 'schematic_fallback') {
    return (
      <div className="etn-map-shell">
        <div className="etn-map-fallback">
          <strong>{networkName} — MapLibre Vector / PMTiles Ready</strong>
          <p style={{ marginTop: '0.4rem' }}>{resolved.config.reason}</p>
          <p style={{ marginTop: '0.4rem' }}>
            Plotted stations with coordinates: <strong>{mappedStations.length}</strong> / {stations.length}.
            Set <code>NEXT_PUBLIC_MAP_STYLE_URL</code> or <code>NEXT_PUBLIC_PMTILES_URL</code> to activate interactive
            vector tiles.
          </p>
          <p style={{ marginTop: '0.4rem', fontSize: '0.85rem', opacity: 0.8 }}>
            Attribution: {resolved.config.attribution}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="etn-map-shell">
      <div ref={containerRef} className="etn-map-canvas" aria-label={`${networkName} interactive map`} />
    </div>
  );
}
