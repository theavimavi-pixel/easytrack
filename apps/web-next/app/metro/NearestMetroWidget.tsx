'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { CompactStationItem } from './MetroStationsExplorer';

interface NearestMetroWidgetProps {
  networkId: string;
  networkName: string;
  stations: readonly CompactStationItem[];
}

interface NearbyMatch {
  station: CompactStationItem;
  distanceKm: number;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(km: number): string {
  if (km < 1) {
    const meters = Math.round(km * 1000);
    const walkMin = Math.max(1, Math.round(meters / 80));
    return `${meters} m · ~${walkMin} min walk`;
  }
  return `${km.toFixed(1)} km away`;
}

export function NearestMetroWidget({
  networkId,
  networkName,
  stations,
}: NearestMetroWidgetProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [matches, setMatches] = useState<NearbyMatch[]>([]);

  function handleFindNearest() {
    setErrorMsg('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg('Location is not supported in this browser.');
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const ranked: NearbyMatch[] = stations
          .filter((s) => typeof s.lat === 'number' && typeof s.lon === 'number')
          .map((s) => ({
            station: s,
            distanceKm: haversineKm(latitude, longitude, s.lat!, s.lon!),
          }))
          .sort((a, b) => a.distanceKm - b.distanceKm)
          .slice(0, 5);

        setMatches(ranked);
        setLoading(false);
      },
      () => {
        setErrorMsg('Allow location permission to find the closest metro stations near you.');
        setLoading(false);
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 60000 },
    );
  }

  return (
    <section className="etn-nearby-card" aria-label="Find Nearest Metro Stations">
      <div className="etn-nearby-head">
        <div>
          <h2 className="etn-nearby-title">Nearest {networkName} Stations</h2>
          <p className="etn-nearby-sub">
            1-tap single-shot GPS check against {stations.length} official GTFS stations — zero
            background tracking.
          </p>
        </div>
        <button
          type="button"
          onClick={handleFindNearest}
          disabled={loading}
          className="etn-btn-primary"
          style={{ whiteSpace: 'nowrap' }}
        >
          {loading ? 'Locating…' : '◎ Near Me'}
        </button>
      </div>

      {errorMsg && <p className="etn-nearby-error">{errorMsg}</p>}

      {matches.length > 0 && (
        <ul className="etn-nearby-list">
          {matches.map(({ station, distanceKm }) => (
            <li key={station.id}>
              <Link
                href={`/metro/${networkId}/${encodeURIComponent(station.id)}`}
                className="etn-nearby-item"
              >
                <div>
                  <strong className="etn-nearby-name">{station.name}</strong>
                  <span className="etn-nearby-lines">{station.lineLabels.join(' · ')}</span>
                </div>
                <span className="etn-nearby-dist">{formatDistance(distanceKm)} →</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
