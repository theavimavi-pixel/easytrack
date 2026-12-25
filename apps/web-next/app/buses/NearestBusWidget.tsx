'use client';

import { useState } from 'react';

interface BusHubCoord {
  id: string;
  networkId: 'delhi-dtc' | 'goa-ktcl';
  name: string;
  area: string;
  searchTerm: string;
  lat: number;
  lon: number;
}

const VERIFIED_BUS_HUBS: readonly BusHubCoord[] = [
  // Delhi NCR (DTC & DIMTS Cluster)
  { id: 'del-kashmere', networkId: 'delhi-dtc', name: 'ISBT Kashmere Gate', area: 'North / Central Delhi', searchTerm: 'Kashmere Gate', lat: 28.6675, lon: 77.2282 },
  { id: 'del-anand-vihar', networkId: 'delhi-dtc', name: 'Anand Vihar ISBT', area: 'East Delhi', searchTerm: 'Anand Vihar', lat: 28.6469, lon: 77.3160 },
  { id: 'del-sarai-kale', networkId: 'delhi-dtc', name: 'ISBT Sarai Kale Khan', area: 'South-East Delhi', searchTerm: 'Sarai Kale Khan', lat: 28.5892, lon: 77.2569 },
  { id: 'del-ndls', networkId: 'delhi-dtc', name: 'New Delhi Railway Station', area: 'Central Delhi', searchTerm: 'New Delhi Railway Station', lat: 28.6429, lon: 77.2191 },
  { id: 'del-odls', networkId: 'delhi-dtc', name: 'Old Delhi Railway Station', area: 'Chandni Chowk', searchTerm: 'Old Delhi Railway Station', lat: 28.6619, lon: 77.2279 },
  { id: 'del-kendriya', networkId: 'delhi-dtc', name: 'Kendriya Terminal', area: 'Central Secretariat', searchTerm: 'Kendriya Terminal', lat: 28.6177, lon: 77.2036 },
  { id: 'del-shivaji', networkId: 'delhi-dtc', name: 'Shivaji Stadium Terminal', area: 'Connaught Place', searchTerm: 'Shivaji Stadium', lat: 28.6289, lon: 77.2117 },
  { id: 'del-nehru-place', networkId: 'delhi-dtc', name: 'Nehru Place Terminal', area: 'South Delhi', searchTerm: 'Nehru Place', lat: 28.5494, lon: 77.2528 },
  { id: 'del-uttam-nagar', networkId: 'delhi-dtc', name: 'Uttam Nagar Terminal', area: 'West Delhi', searchTerm: 'Uttam Nagar', lat: 28.6246, lon: 77.0653 },
  { id: 'del-dwarka', networkId: 'delhi-dtc', name: 'Dwarka More / Sec-10', area: 'South-West Delhi', searchTerm: 'Dwarka', lat: 28.5921, lon: 77.0460 },
  { id: 'del-igi', networkId: 'delhi-dtc', name: 'IGI Airport T2 / T3', area: 'Airport Corridor', searchTerm: 'IGI Airport', lat: 28.5562, lon: 77.0999 },
  { id: 'del-hauz-khas', networkId: 'delhi-dtc', name: 'Hauz Khas / IIT Gate', area: 'South Delhi', searchTerm: 'Hauz Khas', lat: 28.5433, lon: 77.2067 },
  { id: 'del-lajpat', networkId: 'delhi-dtc', name: 'Lajpat Nagar Ring Road', area: 'South Delhi', searchTerm: 'Lajpat Nagar', lat: 28.5677, lon: 77.2433 },
  { id: 'del-nizamuddin', networkId: 'delhi-dtc', name: 'Nizamuddin Railway Station', area: 'South-East Delhi', searchTerm: 'Nizamuddin', lat: 28.5880, lon: 77.2535 },
  { id: 'del-azadpur', networkId: 'delhi-dtc', name: 'Azadpur Terminal', area: 'North Delhi', searchTerm: 'Azadpur', lat: 28.7070, lon: 77.1800 },
  { id: 'del-shahdara', networkId: 'delhi-dtc', name: 'Shahdara / Seelampur', area: 'North-East Delhi', searchTerm: 'Shahdara', lat: 28.6731, lon: 77.2899 },
  { id: 'del-badarpur', networkId: 'delhi-dtc', name: 'Badarpur Border Terminal', area: 'South-East Border', searchTerm: 'Badarpur', lat: 28.4933, lon: 77.3031 },
  { id: 'del-rohini', networkId: 'delhi-dtc', name: 'Rohini / Rithala', area: 'North-West Delhi', searchTerm: 'Rohini', lat: 28.7208, lon: 77.1072 },
  // Goa State Buses (KTCL)
  { id: 'goa-panaji', networkId: 'goa-ktcl', name: 'Panaji Bus Stand', area: 'North Goa Capital', searchTerm: 'Panaji', lat: 15.4967, lon: 73.8344 },
  { id: 'goa-margao', networkId: 'goa-ktcl', name: 'Margao Bus Stand', area: 'South Goa Hub', searchTerm: 'Margao', lat: 15.2832, lon: 73.9660 },
  { id: 'goa-mapusa', networkId: 'goa-ktcl', name: 'Mapusa Bus Stand', area: 'North Goa Market', searchTerm: 'Mapusa', lat: 15.5915, lon: 73.8101 },
  { id: 'goa-vasco', networkId: 'goa-ktcl', name: 'Vasco Bus Stand', area: 'Airport / Port Town', searchTerm: 'Vasco', lat: 15.3982, lon: 73.8113 },
  { id: 'goa-ponda', networkId: 'goa-ktcl', name: 'Ponda Bus Stand', area: 'Central Goa', searchTerm: 'Ponda', lat: 15.4027, lon: 74.0078 },
  { id: 'goa-calangute', networkId: 'goa-ktcl', name: 'Calangute / Baga Belt', area: 'North Goa Beaches', searchTerm: 'Calangute', lat: 15.5439, lon: 73.7553 },
  { id: 'goa-bicholim', networkId: 'goa-ktcl', name: 'Bicholim Bus Stand', area: 'North-East Goa', searchTerm: 'Bicholim', lat: 15.5955, lon: 73.9519 },
  { id: 'goa-canacona', networkId: 'goa-ktcl', name: 'Canacona / Chaudi', area: 'Far South Goa', searchTerm: 'Canacona', lat: 15.0170, lon: 74.0480 },
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDist(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

interface NearestBusWidgetProps {
  onSelectHub: (networkId: string, searchTerm: string) => void;
}

export function NearestBusWidget({ onSelectHub }: NearestBusWidgetProps) {
  const [status, setStatus] = useState<'idle' | 'locating' | 'ready' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [results, setResults] = useState<Array<BusHubCoord & { distKm: number }>>([]);

  function locateNearbyHubs() {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setStatus('error');
      setErrorMsg('Location is not supported in this browser.');
      return;
    }
    setStatus('locating');
    setErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const ranked = VERIFIED_BUS_HUBS.map((hub) => ({
          ...hub,
          distKm: haversineKm(latitude, longitude, hub.lat, hub.lon),
        }))
          .sort((a, b) => a.distKm - b.distKm)
          .slice(0, 4);
        setResults(ranked);
        setStatus('ready');
      },
      (err) => {
        setStatus('error');
        setErrorMsg(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. Allow GPS once to find your closest bus hub.'
            : 'Could not read GPS location right now. Try again or type a stop below.',
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }

  return (
    <div className="etn-near-bus-bar">
      <div className="etn-near-bus-top">
        <div>
          <strong className="etn-near-bus-title">Find Nearest Official Bus Hub</strong>
          <span className="etn-near-bus-sub">
            Single-shot GPS · Zero background tracking · Delhi DTC &amp; Goa KTCL
          </span>
        </div>
        <button
          type="button"
          className="etn-near-bus-btn"
          onClick={locateNearbyHubs}
          disabled={status === 'locating'}
        >
          {status === 'locating' ? 'Locating…' : '◎ Near Me'}
        </button>
      </div>

      {status === 'error' && <p className="etn-near-bus-error">{errorMsg}</p>}

      {status === 'ready' && results.length > 0 && (
        <div className="etn-near-bus-grid" role="list" aria-label="Closest official bus hubs">
          {results.map((hub) => (
            <button
              key={hub.id}
              type="button"
              className="etn-near-bus-chip"
              onClick={() => onSelectHub(hub.networkId, hub.searchTerm)}
            >
              <span className="etn-near-bus-chip-name">{hub.name}</span>
              <span className="etn-near-bus-chip-meta">
                {hub.area} · <strong>{formatDist(hub.distKm)}</strong>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
