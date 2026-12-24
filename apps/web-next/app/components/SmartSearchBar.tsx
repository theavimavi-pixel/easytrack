'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type TravelMode = 'metro' | 'rail' | 'flight' | 'bus' | 'logistics';

const MODE_OPTIONS: Array<{
  id: TravelMode;
  label: string;
  tag?: string;
  fromPlaceholder: string;
  toPlaceholder: string;
  trackPlaceholder: string;
}> = [
  {
    id: 'metro',
    label: 'Metro',
    fromPlaceholder: 'From station (e.g. Aluva)',
    toPlaceholder: 'To station (e.g. M. G. Road)',
    trackPlaceholder: 'Search metro station or corridor...',
  },
  {
    id: 'rail',
    label: 'Railways',
    fromPlaceholder: 'From station (e.g. MMCT)',
    toPlaceholder: 'To station (e.g. NDLS)',
    trackPlaceholder: 'Enter 5-digit Train # or name (e.g. 12951)...',
  },
  {
    id: 'flight',
    label: 'Flights',
    tag: 'Soon',
    fromPlaceholder: 'From airport (e.g. DEL)',
    toPlaceholder: 'To airport (e.g. BOM)',
    trackPlaceholder: 'Enter Flight # (e.g. AI 101)...',
  },
  {
    id: 'bus',
    label: 'Buses',
    tag: 'Soon',
    fromPlaceholder: 'From city or stop',
    toPlaceholder: 'To destination',
    trackPlaceholder: 'Search city bus route number...',
  },
  {
    id: 'logistics',
    label: 'Cargo',
    tag: 'Fleet',
    fromPlaceholder: 'Origin hub',
    toPlaceholder: 'Destination hub',
    trackPlaceholder: 'Enter fleet or shipment ID...',
  },
];

function ModeIcon({ id }: { id: TravelMode }) {
  switch (id) {
    case 'metro':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="4" y="3" width="12" height="12" rx="3" />
          <path d="M4 10h12M7 15l-1.5 2.5M13 15l1.5 2.5" strokeLinecap="round" />
          <circle cx="7.5" cy="12.5" r="0.8" fill="currentColor" />
          <circle cx="12.5" cy="12.5" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'rail':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="4" y="2.5" width="12" height="12.5" rx="2.5" />
          <path d="M4 8.5h12M7 15l-2 3M13 15l2 3M6.5 17h7" strokeLinecap="round" />
        </svg>
      );
    case 'flight':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M17.5 10.5l-5.5-1.2-4.5-6.3-1.5.5 2.5 5.8-4.5-.8-1.5-2-1 .4 1.2 3.6-1.2 3.6 1 .4 1.5-2 4.5-.8-2.5 5.8 1.5.5 4.5-6.3 5.5-1.2z" strokeLinejoin="round" />
        </svg>
      );
    case 'bus':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="4" width="14" height="11" rx="2" />
          <path d="M3 10h14M6 15v2M14 15v2" strokeLinecap="round" />
          <circle cx="6.5" cy="12.5" r="0.8" fill="currentColor" />
          <circle cx="13.5" cy="12.5" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'logistics':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M2 5h10v9H2zM12 8h4l2 3v3h-6z" strokeLinejoin="round" />
          <circle cx="5.5" cy="15.5" r="1.5" />
          <circle cx="14.5" cy="15.5" r="1.5" />
        </svg>
      );
  }
}

export function SmartSearchBar() {
  const router = useRouter();
  const [mode, setMode] = useState<TravelMode>('metro');
  const [intent, setIntent] = useState<'route' | 'track'>('route');
  const [fromVal, setFromVal] = useState('');
  const [toVal, setToVal] = useState('');
  const [trackVal, setTrackVal] = useState('');

  const activeMode = MODE_OPTIONS.find((m) => m.id === mode) ?? MODE_OPTIONS[0];

  function handleSwap() {
    setFromVal(toVal);
    setToVal(fromVal);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (mode === 'metro') {
      if (intent === 'route' && fromVal.trim() && toVal.trim()) {
        router.push(
          `/metro/kochi/route?from=${encodeURIComponent(fromVal.trim().toLowerCase())}&to=${encodeURIComponent(toVal.trim().toLowerCase())}`,
        );
      } else {
        router.push('/metro');
      }
      return;
    }

    if (mode === 'rail') {
      if (intent === 'route' && fromVal.trim() && toVal.trim()) {
        router.push(`/rail?from=${encodeURIComponent(fromVal.trim())}&to=${encodeURIComponent(toVal.trim())}`);
      } else if (trackVal.trim()) {
        router.push(`/rail?q=${encodeURIComponent(trackVal.trim())}`);
      } else {
        router.push('/rail');
      }
      return;
    }

    router.push('/live');
  }

  return (
    <div className="etn-csearch-card">
      <div className="etn-csearch-top">
        <div className="etn-cmode-tabs" role="tablist" aria-label="Choose transport mode">
          {MODE_OPTIONS.map((item) => {
            const isActive = item.id === mode;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`etn-cmode-tab ${isActive ? 'etn-cmode-tab--active' : ''}`}
                onClick={() => setMode(item.id)}
              >
                <ModeIcon id={item.id} />
                <span>{item.label}</span>
                {item.tag && <span className="etn-cmode-soon">{item.tag}</span>}
              </button>
            );
          })}
        </div>

        <div className="etn-intent-toggle" role="group" aria-label="Search type">
          <button
            type="button"
            className={`etn-intent-btn ${intent === 'route' ? 'etn-intent-btn--active' : ''}`}
            onClick={() => setIntent('route')}
          >
            Route (From → To)
          </button>
          <button
            type="button"
            className={`etn-intent-btn ${intent === 'track' ? 'etn-intent-btn--active' : ''}`}
            onClick={() => setIntent('track')}
          >
            Track by Number
          </button>
        </div>
      </div>

      <form className="etn-csearch-form" role="search" onSubmit={handleSubmit}>
        {intent === 'route' ? (
          <div className="etn-route-inputs">
            <div className="etn-input-box">
              <span className="etn-input-label">From</span>
              <input
                type="text"
                value={fromVal}
                onChange={(e) => setFromVal(e.target.value)}
                placeholder={activeMode.fromPlaceholder}
                aria-label="Origin"
              />
            </div>

            <button
              type="button"
              className="etn-swap-btn"
              onClick={handleSwap}
              aria-label="Swap origin and destination"
              title="Swap"
            >
              ⇄
            </button>

            <div className="etn-input-box">
              <span className="etn-input-label">To</span>
              <input
                type="text"
                value={toVal}
                onChange={(e) => setToVal(e.target.value)}
                placeholder={activeMode.toPlaceholder}
                aria-label="Destination"
              />
            </div>

            <button type="submit" className="etn-csearch-cta">
              Search &amp; Track
            </button>
          </div>
        ) : (
          <div className="etn-track-inputs">
            <div className="etn-input-box etn-input-box--wide">
              <span className="etn-input-label">Train, Flight, Bus or Shipment</span>
              <input
                type="search"
                value={trackVal}
                onChange={(e) => setTrackVal(e.target.value)}
                placeholder={activeMode.trackPlaceholder}
                aria-label="Track by number or name"
              />
            </div>
            <button type="submit" className="etn-csearch-cta">
              Track Live
            </button>
          </div>
        )}
      </form>

      <div className="etn-popular-row">
        <span className="etn-popular-lbl">Popular:</span>
        <Link href="/metro/kochi/route?from=aluva&to=mg-road" className="etn-popular-chip">
          Aluva → M. G. Road (Metro)
        </Link>
        <Link href="/rail?train=12951" className="etn-popular-chip">
          12951 Mumbai Rajdhani
        </Link>
        <Link href="/live" className="etn-popular-chip">
          Live Corridor Map
        </Link>
      </div>
    </div>
  );
}
