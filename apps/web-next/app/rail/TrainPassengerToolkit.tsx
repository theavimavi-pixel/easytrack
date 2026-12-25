'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { BookingPartnerOption } from '../../../../packages/booking/src/partners';

export interface StationWeatherInfo {
  stationName: string;
  temperatureC: number;
  windKmh: number;
  conditionLabel: string;
  fogOrRainAlert: boolean;
}

interface LastMileLink {
  label: string;
  sub: string;
  href: string;
}

interface TrainPassengerToolkitProps {
  trainNumber: string;
  trainName: string;
  originCode: string;
  destinationCode: string;
  destinationName: string;
  liveSummary?: string | null;
  currentWeather?: StationWeatherInfo | null;
  weather: StationWeatherInfo | null;
  partnerOptions: readonly BookingPartnerOption[];
}

interface SavedCoachCard {
  coach: string;
  berth: string;
  boarding: string;
  platform: string;
}

const LAST_MILE_BY_STATION: Record<string, readonly LastMileLink[]> = {
  NDLS: [
    {
      label: 'Delhi Metro · New Delhi Station',
      sub: 'Yellow Line & Airport Express (Gate 2)',
      href: '/metro/delhi/49',
    },
    {
      label: 'Direct Metro → IGI Airport (T3)',
      sub: 'Official DMRC Airport Express route',
      href: '/metro/delhi/route?from=49&to=154',
    },
    {
      label: 'Delhi City Buses (DTC / DIMTS)',
      sub: '1,997 official routes from New Delhi & ISBT',
      href: '/buses',
    },
  ],
  DLI: [
    {
      label: 'Delhi Metro · Chandni Chowk',
      sub: 'Yellow Line direct interchange',
      href: '/metro/delhi/9',
    },
    {
      label: 'Old Delhi & ISBT City Buses',
      sub: 'Official DTC / DIMTS routes',
      href: '/buses',
    },
  ],
  ANVT: [
    {
      label: 'Delhi Metro · Anand Vihar ISBT',
      sub: 'Blue & Pink Line interchange',
      href: '/metro?network=delhi',
    },
    {
      label: 'Anand Vihar City Buses',
      sub: 'Official DTC / DIMTS routes',
      href: '/buses',
    },
  ],
  ERS: [
    {
      label: 'Kochi Metro · Line 1',
      sub: 'Official KMRL route & INR fare planner',
      href: '/metro?network=kochi',
    },
  ],
  MAO: [
    {
      label: 'Goa State Buses (KTCL)',
      sub: '476 official Margao, Panaji & Vasco routes',
      href: '/buses',
    },
  ],
};

function storageKey(trainNumber: string): string {
  return `etn_train_card_v1_${trainNumber}`;
}

export function TrainPassengerToolkit({
  trainNumber,
  trainName,
  originCode,
  destinationCode,
  destinationName,
  liveSummary,
  currentWeather,
  weather,
  partnerOptions,
}: TrainPassengerToolkitProps) {
  const [card, setCard] = useState<SavedCoachCard>({
    coach: '',
    berth: '',
    boarding: originCode,
    platform: '',
  });
  const [savedNotice, setSavedNotice] = useState('');
  const [shareNotice, setShareNotice] = useState('');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey(trainNumber));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedCoachCard>;
        setCard({
          coach: parsed.coach ?? '',
          berth: parsed.berth ?? '',
          boarding: parsed.boarding ?? originCode,
          platform: parsed.platform ?? '',
        });
      } else {
        setCard({ coach: '', berth: '', boarding: originCode, platform: '' });
      }
    } catch {
      setCard({ coach: '', berth: '', boarding: originCode, platform: '' });
    }
  }, [trainNumber, originCode]);

  function handleSaveOfflineCard(e: React.FormEvent) {
    e.preventDefault();
    try {
      window.localStorage.setItem(storageKey(trainNumber), JSON.stringify(card));
      window.dispatchEvent(
        new CustomEvent('etn-coach-card-updated', {
          detail: { trainNumber, coach: card.coach },
        }),
      );
      setSavedNotice('Saved offline on this device.');
      window.setTimeout(() => setSavedNotice(''), 2500);
    } catch {
      setSavedNotice('Could not save to device storage.');
    }
  }

  function buildShareText(): string {
    const parts = [
      `Train ${trainNumber} — ${trainName} (${originCode} → ${destinationCode})`,
    ];
    if (liveSummary) {
      parts.push(`Live Status: ${liveSummary}`);
    }
    if (card.coach || card.berth) {
      parts.push(
        `Coach/Seat: ${[card.coach.trim(), card.berth.trim()].filter(Boolean).join(' · ')}`,
      );
    }
    if (card.platform.trim()) {
      parts.push(`Platform Note: ${card.platform.trim()}`);
    }
    if (weather) {
      parts.push(
        `${weather.stationName} Weather: ${Math.round(weather.temperatureC)}°C (${weather.conditionLabel})`,
      );
    }
    const pageUrl =
      typeof window !== 'undefined' ? window.location.href : '';
    if (pageUrl) {
      parts.push(`Schedule & Last-Mile Transit: ${pageUrl}`);
    }
    return parts.join('\n');
  }

  async function handleShareTrip() {
    const text = buildShareText();
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `Train ${trainNumber} — ${trainName}`,
          text,
        });
        setShareNotice('Shared!');
        window.setTimeout(() => setShareNotice(''), 2200);
        return;
      }
      await navigator.clipboard.writeText(text);
      setShareNotice('Copied for WhatsApp / SMS!');
      window.setTimeout(() => setShareNotice(''), 2500);
    } catch {
      setShareNotice('Share cancelled');
      window.setTimeout(() => setShareNotice(''), 2000);
    }
  }

  const lastMileLinks =
    LAST_MILE_BY_STATION[destinationCode] ??
    LAST_MILE_BY_STATION[originCode] ?? [
      {
        label: `Plan ${destinationName} Trip & Stays`,
        sub: 'Hotels, local transit & verified partners',
        href: `/trip-planner?from=${encodeURIComponent(originCode)}&to=${encodeURIComponent(destinationName)}&tab=trains`,
      },
      {
        label: 'City Metro & Bus Routes',
        sub: 'Official Delhi, Kochi & Goa GTFS networks',
        href: '/metro',
      },
    ];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        marginBottom: '0.95rem',
        minWidth: 0,
        maxWidth: '100%',
      }}
    >
      {(currentWeather || weather) && (
        <div className="etn-dual-weather-grid" aria-label="Live Route Weather and Fog Radar">
          {currentWeather && (
            <div
              className={`etn-weather-tile ${
                currentWeather.fogOrRainAlert ? 'etn-weather-tile--alert' : ''
              }`}
            >
              <span className="etn-rail-stat-label">
                {currentWeather.fogOrRainAlert ? 'Fog / Rain Alert · Now' : 'Weather · Current Area'}
              </span>
              <span className="etn-rail-stat-value">
                {currentWeather.stationName}: {Math.round(currentWeather.temperatureC)}°C
              </span>
              <span className="etn-rail-stat-sub">
                {currentWeather.conditionLabel} · Wind {Math.round(currentWeather.windKmh)} km/h
              </span>
            </div>
          )}
          {weather && (
            <div
              className={`etn-weather-tile ${
                weather.fogOrRainAlert ? 'etn-weather-tile--alert' : ''
              }`}
            >
              <span className="etn-rail-stat-label">
                {weather.fogOrRainAlert ? 'Fog / Rain Alert · Arrival' : 'Weather · Destination'}
              </span>
              <span className="etn-rail-stat-value">
                {weather.stationName}: {Math.round(weather.temperatureC)}°C
              </span>
              <span className="etn-rail-stat-sub">
                {weather.conditionLabel} · Wind {Math.round(weather.windKmh)} km/h
              </span>
            </div>
          )}
        </div>
      )}

      <div
        style={{
          padding: '0.8rem 0.95rem',
          borderRadius: '12px',
          background: '#ECECEC',
          border: '1px solid #DFDFE4',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            marginBottom: '0.5rem',
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#800020', textTransform: 'uppercase' }}>
            Last-Mile Station Connect
          </span>
          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5A5A60' }}>
            Metro &amp; City Bus
          </span>
        </div>
        <div className="etn-filter-row">
          {lastMileLinks.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="etn-filter-chip"
              title={item.sub}
            >
              {item.label} →
            </Link>
          ))}
        </div>
      </div>

      <div className="etn-filter-row" role="group" aria-label="Quick Passenger Actions">
        <button
          type="button"
          className="etn-filter-chip etn-filter-chip--active"
          onClick={handleShareTrip}
        >
          {shareNotice || 'Share Trip Card ↗'}
        </button>
        {partnerOptions.map((p) => (
          <a
            key={p.id}
            href={p.url}
            target="_blank"
            rel="noopener noreferrer"
            className="etn-filter-chip"
          >
            {p.partnerName} ↗
          </a>
        ))}
      </div>

      <details className="etn-collapse-card">
        <summary className="etn-collapse-summary">
          <div>
            <h3 className="etn-collapse-summary-title">
              My Offline Coach &amp; Berth Card {card.coach ? `(${card.coach}${card.berth ? ` · ${card.berth}` : ''})` : ''}
            </h3>
            <p className="etn-collapse-summary-sub">
              Save coach, seat &amp; platform privately on your phone — works with zero signal.
            </p>
          </div>
          <span className="etn-collapse-toggle">
            <span className="etn-collapse-toggle-open">Edit ▼</span>
            <span className="etn-collapse-toggle-close">Close ▲</span>
          </span>
        </summary>
        <div className="etn-collapse-body">
          <form onSubmit={handleSaveOfflineCard} className="etn-planner-form-grid">
            <label className="etn-planner-field">
              <span>Coach</span>
              <input
                type="text"
                value={card.coach}
                onChange={(e) => setCard((prev) => ({ ...prev, coach: e.target.value }))}
                placeholder="e.g. B3, A1, S5"
              />
            </label>
            <label className="etn-planner-field">
              <span>Seat / Berth</span>
              <input
                type="text"
                value={card.berth}
                onChange={(e) => setCard((prev) => ({ ...prev, berth: e.target.value }))}
                placeholder="e.g. 24 Side Lower"
              />
            </label>
            <label className="etn-planner-field">
              <span>Boarding</span>
              <input
                type="text"
                value={card.boarding}
                onChange={(e) => setCard((prev) => ({ ...prev, boarding: e.target.value }))}
                placeholder="e.g. MMCT"
              />
            </label>
            <label className="etn-planner-field">
              <span>Platform Note</span>
              <input
                type="text"
                value={card.platform}
                onChange={(e) => setCard((prev) => ({ ...prev, platform: e.target.value }))}
                placeholder="e.g. PF 16"
              />
            </label>
            <div className="etn-planner-actions">
              <button type="submit" className="etn-btn-primary">
                Save Offline Card
              </button>
              {savedNotice && <span className="etn-save-notice">{savedNotice}</span>}
            </div>
          </form>
        </div>
      </details>
    </div>
  );
}
