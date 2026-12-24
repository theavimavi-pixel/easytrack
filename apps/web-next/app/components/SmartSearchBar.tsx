'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface RecentSearchItem {
  label: string;
  href: string;
}

const RECENT_SEARCHES_KEY = 'etn_recent_searches_v1';

type TravelVertical =
  | 'flights'
  | 'trains'
  | 'buses'
  | 'metro'
  | 'hotels'
  | 'vacations'
  | 'trip-planner'
  | 'live';

const VERTICAL_OPTIONS: Array<{
  id: TravelVertical;
  label: string;
  tag?: string;
  fromPlaceholder: string;
  toPlaceholder: string;
  trackPlaceholder: string;
  isStay?: boolean;
}> = [
  {
    id: 'flights',
    label: 'Flights',
    fromPlaceholder: 'From city or airport (e.g. Delhi)',
    toPlaceholder: 'To destination (e.g. Goa)',
    trackPlaceholder: 'Enter Flight # (e.g. AI 101)...',
  },
  {
    id: 'trains',
    label: 'Trains',
    fromPlaceholder: 'From station (e.g. MMCT)',
    toPlaceholder: 'To station (e.g. NDLS)',
    trackPlaceholder: 'Enter 5-digit Train # (e.g. 12951)...',
  },
  {
    id: 'buses',
    label: 'Buses',
    fromPlaceholder: 'From city (e.g. Delhi)',
    toPlaceholder: 'To city (e.g. Jaipur)',
    trackPlaceholder: 'Search city or intercity bus route...',
  },
  {
    id: 'metro',
    label: 'Metro',
    fromPlaceholder: 'From station (e.g. Aluva)',
    toPlaceholder: 'To station (e.g. M. G. Road)',
    trackPlaceholder: 'Search metro station or corridor...',
  },
  {
    id: 'hotels',
    label: 'Hotels',
    tag: 'Book',
    fromPlaceholder: 'City or hotel area',
    toPlaceholder: 'Where are you staying? (e.g. Goa, Kochi)',
    trackPlaceholder: 'Search city for hotels...',
    isStay: true,
  },
  {
    id: 'vacations',
    label: 'Vacations',
    tag: 'New',
    fromPlaceholder: 'Starting city',
    toPlaceholder: 'Dream destination (e.g. Kerala, Dubai)',
    trackPlaceholder: 'Search holiday destination...',
    isStay: true,
  },
  {
    id: 'trip-planner',
    label: 'Planner',
    tag: 'Plan',
    fromPlaceholder: 'Starting city (e.g. Delhi)',
    toPlaceholder: 'Destination (e.g. Kochi)',
    trackPlaceholder: 'Enter destination to plan your trip...',
  },
  {
    id: 'live',
    label: 'Live Map',
    fromPlaceholder: 'City or corridor',
    toPlaceholder: 'Track live trains, metro & flights',
    trackPlaceholder: 'Enter Train # or Flight #...',
  },
];

function VerticalIcon({ id }: { id: TravelVertical }) {
  switch (id) {
    case 'flights':
      return (
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M17.5 10.5l-5.5-1.2-4.5-6.3-1.5.5 2.5 5.8-4.5-.8-1.5-2-1 .4 1.2 3.6-1.2 3.6 1 .4 1.5-2 4.5-.8-2.5 5.8 1.5.5 4.5-6.3 5.5-1.2z" strokeLinejoin="round" />
        </svg>
      );
    case 'trains':
      return (
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="4" y="2.5" width="12" height="12.5" rx="2.5" />
          <path d="M4 8.5h12M7 15l-2 3M13 15l2 3M6.5 17h7" strokeLinecap="round" />
        </svg>
      );
    case 'buses':
      return (
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="4" width="14" height="11" rx="2" />
          <path d="M3 10h14M6 15v2M14 15v2" strokeLinecap="round" />
          <circle cx="6.5" cy="12.5" r="0.8" fill="currentColor" />
          <circle cx="13.5" cy="12.5" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'metro':
      return (
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="4" y="3" width="12" height="12" rx="3" />
          <path d="M4 10h12M7 15l-1.5 2.5M13 15l1.5 2.5" strokeLinecap="round" />
          <circle cx="7.5" cy="12.5" r="0.8" fill="currentColor" />
          <circle cx="12.5" cy="12.5" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'hotels':
      return (
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M3 16V6a1 1 0 011-1h5v11M9 9h7a1 1 0 011 1v6M2 16h16" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5.5 8h1M5.5 11h1M12 12h2" strokeLinecap="round" />
        </svg>
      );
    case 'vacations':
      return (
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="10" cy="10" r="3" />
          <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" strokeLinecap="round" />
        </svg>
      );
    case 'trip-planner':
      return (
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M3 5l4.5-1.5L12.5 5 17 3.5v11.5l-4.5 1.5-5-1.5L3 16.5V5z" strokeLinejoin="round" />
          <path d="M7.5 3.5V15M12.5 5v11.5" strokeLinecap="round" />
        </svg>
      );
    case 'live':
      return (
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M10 17.5s5.5-4.3 5.5-8.8a5.5 5.5 0 10-11 0c0 4.5 5.5 8.8 5.5 8.8z" strokeLinejoin="round" />
          <circle cx="10" cy="8.5" r="2" />
        </svg>
      );
  }
}

const SUGGESTIONS_BY_MODE: Record<TravelVertical, readonly string[]> = {
  flights: ['Delhi (DEL)', 'Mumbai (BOM)', 'Goa (GOX)', 'Bengaluru (BLR)', 'Kochi (COK)', 'Dubai (DXB)', 'Singapore (SIN)', 'London (LHR)'],
  trains: ['MMCT (Mumbai Central)', 'NDLS (New Delhi)', 'KOTA (Kota Jn)', 'BRC (Vadodara)', '12951 Mumbai Rajdhani', '12301 Howrah Rajdhani'],
  buses: ['Delhi', 'Jaipur', 'Mumbai', 'Pune', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kochi'],
  metro: ['Aluva', 'Pulinchodu', 'Companypady', 'Ambattukavu', 'Muttom', 'Kalamassery', 'Cusat', 'Pathadipalam', 'Edapally', 'Changampuzha Park', 'Palarivattom', 'J. L. N. Stadium', 'Kaloor', 'Town Hall', 'M. G. Road', 'Ernakulam South', 'Kadavanthra', 'Elamkulam', 'Vyttila', 'Thaikoodam', 'Pettah'],
  hotels: ['Goa', 'Kochi', 'Jaipur', 'New Delhi', 'Mumbai', 'Dubai', 'Singapore'],
  vacations: ['Kerala', 'Goa', 'Dubai', 'Singapore', 'Jaipur', 'Himachal', 'Andaman'],
  'trip-planner': ['Delhi', 'Goa', 'Kochi', 'Mumbai', 'Jaipur', 'Bengaluru', 'Dubai', 'Singapore'],
  live: ['12951 Mumbai Rajdhani', 'Kochi Metro Line 1', 'AI 101', 'Delhi → Goa'],
};

export function SmartSearchBar() {
  const router = useRouter();
  const [mode, setMode] = useState<TravelVertical>('trip-planner');
  const [intent, setIntent] = useState<'book' | 'track'>('book');
  const [fromVal, setFromVal] = useState('');
  const [toVal, setToVal] = useState('');
  const [dateVal, setDateVal] = useState('');
  const [guestsVal, setGuestsVal] = useState('2');
  const [trackVal, setTrackVal] = useState('');
  const [searchHint, setSearchHint] = useState('');
  const [recentSearches, setRecentSearches] = useState<RecentSearchItem[]>([]);

  const activeMode = VERTICAL_OPTIONS.find((m) => m.id === mode) ?? VERTICAL_OPTIONS[0];
  const isStayMode = Boolean(activeMode.isStay);
  const modeSuggestions = SUGGESTIONS_BY_MODE[mode] ?? SUGGESTIONS_BY_MODE['trip-planner'];
  const todayIso = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setRecentSearches(
          parsed
            .filter((item): item is RecentSearchItem => Boolean(item && typeof item.label === 'string' && typeof item.href === 'string'))
            .slice(0, 3),
        );
      }
    } catch {
      // Ignore unavailable storage in private browsing
    }
  }, []);

  function saveRecentSearch(label: string, href: string) {
    const cleanLabel = label.trim();
    if (!cleanLabel) return;
    setRecentSearches((prev) => {
      const next = [{ label: cleanLabel, href }, ...prev.filter((item) => item.href !== href)].slice(0, 3);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }

  function handleSwap() {
    setFromVal(toVal);
    setToVal(fromVal);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSearchHint('');
    const cleanFrom = fromVal.trim();
    const cleanTo = toVal.trim();
    const cleanTrack = trackVal.trim();

    if (intent === 'track') {
      if (!cleanTrack && mode !== 'metro') {
        setSearchHint('Tip: Enter a train number, flight code, or corridor name — or pick a quick chip below.');
        return;
      }
      if (mode === 'trains') {
        const href = cleanTrack ? `/rail?q=${encodeURIComponent(cleanTrack)}` : '/rail';
        if (cleanTrack) saveRecentSearch(`Track ${cleanTrack}`, href);
        router.push(href);
        return;
      }
      if (mode === 'metro') {
        router.push('/metro');
        return;
      }
      if (cleanTrack) saveRecentSearch(`Live ${cleanTrack}`, '/live');
      router.push('/live');
      return;
    }

    if (mode === 'metro') {
      if (cleanFrom && cleanTo) {
        const href = `/metro/kochi/route?from=${encodeURIComponent(cleanFrom.toLowerCase())}&to=${encodeURIComponent(cleanTo.toLowerCase())}`;
        saveRecentSearch(`${cleanFrom} → ${cleanTo} (Metro)`, href);
        router.push(href);
      } else {
        router.push('/metro');
      }
      return;
    }

    if (mode === 'trains') {
      if (cleanFrom && cleanTo) {
        const href = `/rail?from=${encodeURIComponent(cleanFrom)}&to=${encodeURIComponent(cleanTo)}`;
        saveRecentSearch(`${cleanFrom} → ${cleanTo} (Train)`, href);
        router.push(href);
      } else {
        router.push('/rail');
      }
      return;
    }

    if (mode === 'hotels' || mode === 'vacations' || mode === 'flights' || mode === 'buses') {
      const params = new URLSearchParams();
      if (cleanFrom) params.set('from', cleanFrom);
      if (cleanTo) params.set('to', cleanTo);
      if (dateVal.trim()) params.set('date', dateVal.trim());
      if (guestsVal.trim()) params.set('guests', guestsVal.trim());
      const qs = params.toString();
      const href = qs ? `/${mode}?${qs}` : `/${mode}`;
      if (cleanFrom && cleanTo) {
        saveRecentSearch(`${cleanFrom} → ${cleanTo} (${activeMode.label})`, href);
      } else if (cleanTo) {
        saveRecentSearch(`${cleanTo} (${activeMode.label})`, href);
      }
      router.push(href);
      return;
    }

    const params = new URLSearchParams();
    params.set('tab', mode === 'trip-planner' ? 'flights' : mode);
    if (cleanFrom) params.set('from', cleanFrom);
    if (cleanTo) params.set('to', cleanTo);
    if (dateVal.trim()) params.set('date', dateVal.trim());
    if (guestsVal.trim()) params.set('guests', guestsVal.trim());
    const href = `/trip-planner?${params.toString()}`;
    if (cleanFrom && cleanTo) {
      saveRecentSearch(`${cleanFrom} → ${cleanTo}`, href);
    } else if (cleanTo) {
      saveRecentSearch(`${cleanTo} Trip`, href);
    }
    router.push(href);
  }

  return (
    <div className="etn-csearch-card">
      <div className="etn-csearch-top">
        <div className="etn-cmode-tabs" role="tablist" aria-label="Choose travel service">
          {VERTICAL_OPTIONS.map((item) => {
            const isActive = item.id === mode;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`etn-cmode-tab ${isActive ? 'etn-cmode-tab--active' : ''}`}
                onClick={() => {
                  if (item.id === 'live') {
                    router.push('/live');
                    return;
                  }
                  setMode(item.id);
                  if (item.isStay) setIntent('book');
                }}
              >
                <VerticalIcon id={item.id} />
                <span>{item.label}</span>
                {item.tag && <span className="etn-cmode-soon">{item.tag}</span>}
              </button>
            );
          })}
        </div>

        <div className="etn-intent-toggle" role="group" aria-label="Action type">
          <button
            type="button"
            className={`etn-intent-btn ${intent === 'book' ? 'etn-intent-btn--active' : ''}`}
            onClick={() => setIntent('book')}
          >
            Plan &amp; Book
          </button>
          <button
            type="button"
            className={`etn-intent-btn ${intent === 'track' ? 'etn-intent-btn--active' : ''}`}
            onClick={() => setIntent('track')}
          >
            Track Live
          </button>
        </div>
      </div>

      <form className="etn-csearch-form" role="search" onSubmit={handleSubmit}>
        {intent === 'book' ? (
          isStayMode ? (
            <div className="etn-stay-inputs">
              <div className="etn-input-box etn-input-box--wide">
                <span className="etn-input-label">Destination</span>
                <div className="etn-input-field-row">
                  <input
                    type="text"
                    list="etn-mode-suggestions"
                    value={toVal}
                    onChange={(e) => { setToVal(e.target.value); setSearchHint(''); }}
                    placeholder={activeMode.toPlaceholder}
                    aria-label="Destination city"
                  />
                  {toVal && (
                    <button
                      type="button"
                      className="etn-input-clear"
                      onClick={() => setToVal('')}
                      aria-label="Clear destination"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              <div className="etn-input-box">
                <span className="etn-input-label">Check-in</span>
                <input
                  type="date"
                  min={todayIso}
                  value={dateVal}
                  onChange={(e) => setDateVal(e.target.value)}
                  aria-label="Check-in date"
                />
              </div>

              <div className="etn-input-box etn-input-box--narrow">
                <span className="etn-input-label">Travelers</span>
                <select
                  value={guestsVal}
                  onChange={(e) => setGuestsVal(e.target.value)}
                  aria-label="Number of travelers"
                  className="etn-inline-select"
                >
                  <option value="1">1 Guest</option>
                  <option value="2">2 Guests</option>
                  <option value="3">3 Guests</option>
                  <option value="4">4 Guests</option>
                  <option value="6">6 Guests</option>
                </select>
              </div>

              <button type="submit" className="etn-csearch-cta">
                Search &amp; Book
              </button>
            </div>
          ) : (
            <div className="etn-route-inputs">
              <div className="etn-input-box">
                <span className="etn-input-label">From</span>
                <div className="etn-input-field-row">
                  <input
                    type="text"
                    list="etn-mode-suggestions"
                    value={fromVal}
                    onChange={(e) => { setFromVal(e.target.value); setSearchHint(''); }}
                    placeholder={activeMode.fromPlaceholder}
                    aria-label="Origin"
                  />
                  {fromVal && (
                    <button
                      type="button"
                      className="etn-input-clear"
                      onClick={() => setFromVal('')}
                      aria-label="Clear origin"
                    >
                      ×
                    </button>
                  )}
                </div>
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
                <div className="etn-input-field-row">
                  <input
                    type="text"
                    list="etn-mode-suggestions"
                    value={toVal}
                    onChange={(e) => { setToVal(e.target.value); setSearchHint(''); }}
                    placeholder={activeMode.toPlaceholder}
                    aria-label="Destination"
                  />
                  {toVal && (
                    <button
                      type="button"
                      className="etn-input-clear"
                      onClick={() => setToVal('')}
                      aria-label="Clear destination"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              <button type="submit" className="etn-csearch-cta">
                {mode === 'trip-planner' ? 'Build Trip Plan' : 'Search & Book'}
              </button>
            </div>
          )
        ) : (
          <div className="etn-track-inputs">
            <div className="etn-input-box etn-input-box--wide">
              <span className="etn-input-label">Train, Flight, Bus or Metro Corridor</span>
              <div className="etn-input-field-row">
                <input
                  type="search"
                  list="etn-mode-suggestions"
                  value={trackVal}
                  onChange={(e) => { setTrackVal(e.target.value); setSearchHint(''); }}
                  placeholder={activeMode.trackPlaceholder}
                  aria-label="Track by number or name"
                />
                {trackVal && (
                  <button
                    type="button"
                    className="etn-input-clear"
                    onClick={() => setTrackVal('')}
                    aria-label="Clear tracking query"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
            <button type="submit" className="etn-csearch-cta">
              Track Live
            </button>
          </div>
        )}
        <datalist id="etn-mode-suggestions">
          {modeSuggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        {searchHint && (
          <p className="etn-search-hint" role="status">
            {searchHint}
          </p>
        )}
      </form>

      <div className="etn-popular-row">
        <span className="etn-popular-lbl">{recentSearches.length > 0 ? 'Recent & Quick:' : 'Quick Start:'}</span>
        {recentSearches.map((item) => (
          <Link key={item.href} href={item.href} className="etn-popular-chip etn-recent-chip">
            ↺ {item.label}
          </Link>
        ))}
        <Link href="/trip-planner?from=Delhi&to=Goa&tab=flights" className="etn-popular-chip">
          Delhi → Goa Trip &amp; Hotels
        </Link>
        <Link href="/metro/kochi/route?from=aluva&to=mg-road" className="etn-popular-chip">
          Aluva → M. G. Road (Metro)
        </Link>
        <Link href="/rail?train=12951" className="etn-popular-chip">
          12951 Mumbai Rajdhani
        </Link>
        <Link href="/trip-planner?to=Dubai&tab=vacations" className="etn-popular-chip">
          Dubai Vacations
        </Link>
      </div>
    </div>
  );
}
