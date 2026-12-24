'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type SearchMode = 'all' | 'metro' | 'rail' | 'flight' | 'bus' | 'logistics';

const MODE_TABS: Array<{ id: SearchMode; label: string; placeholder: string; badge: string }> = [
  {
    id: 'all',
    label: 'All Modes',
    placeholder: 'Search Metro station, Train # (e.g. 12951), Flight, Bus or Shipment...',
    badge: 'Smart Route',
  },
  {
    id: 'metro',
    label: 'Metro',
    placeholder: 'Search Metro station or corridor (e.g. Aluva, MG Road, Pettah)...',
    badge: 'Active SSR',
  },
  {
    id: 'rail',
    label: 'Railways',
    placeholder: 'Enter 5-digit Train # or station code (e.g. 12951, NDLS, BCT)...',
    badge: 'Fixture Ready',
  },
  {
    id: 'flight',
    label: 'Flights',
    placeholder: 'Enter Flight # (AeroAPI Standard — licence-gated status view)...',
    badge: 'Licence-Gated',
  },
  {
    id: 'bus',
    label: 'Buses',
    placeholder: 'Search city bus route (Delhi OTD GTFS-RT — licence-gated)...',
    badge: 'Licence-Gated',
  },
  {
    id: 'logistics',
    label: 'Logistics',
    placeholder: 'AIS-140 fleet & shipment status (explicit owner consent required)...',
    badge: 'Consent-Gated',
  },
];

const QUICK_CHIPS = [
  { label: 'Kochi Metro: Aluva → Pettah', href: '/metro' },
  { label: 'Rail Search: Trains & Stations', href: '/rail' },
  { label: 'Live Trust & Freshness Demo', href: '/live' },
  { label: 'Provider Quotas & Health', href: '/status' },
] as const;

export function SmartSearchBar() {
  const router = useRouter();
  const [mode, setMode] = useState<SearchMode>('all');
  const [query, setQuery] = useState('');

  const activeTab = MODE_TABS.find((t) => t.id === mode) ?? MODE_TABS[0];

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = query.trim();
    const qs = trimmed ? `?q=${encodeURIComponent(trimmed)}` : '';

    if (mode === 'metro') {
      router.push(`/metro${qs}`);
      return;
    }
    if (mode === 'rail') {
      router.push(`/rail${qs}`);
      return;
    }
    if (mode === 'flight' || mode === 'bus' || mode === 'logistics') {
      router.push(`/status${qs}`);
      return;
    }

    // Smart routing in "All Modes": 5-digit train numbers go straight to /rail
    if (/^\d{5}$/.test(trimmed) || /\btrain\b|\brail\b|\bexpress\b|\brajdhani\b/i.test(trimmed)) {
      router.push(`/rail${qs}`);
    } else if (/\blive\b|\bgps\b|\bdemo\b/i.test(trimmed)) {
      router.push('/live');
    } else if (/\bflight\b|\bbus\b|\bcargo\b|\bstatus\b|\bquota\b/i.test(trimmed)) {
      router.push('/status');
    } else {
      router.push(`/metro${qs}`);
    }
  }

  return (
    <div className="etn-search-shell">
      <div className="etn-mode-tabs" role="tablist" aria-label="Choose transport mode">
        {MODE_TABS.map((tab) => {
          const isActive = tab.id === mode;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`etn-mode-tab ${isActive ? 'etn-mode-tab--active' : ''} etn-mode-tab--${tab.id}`}
              onClick={() => setMode(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <form className="etn-search-pill" role="search" onSubmit={handleSubmit}>
        <label htmlFor="etn-global-search" className="etn-sr-only">
          Search routes, stations, trains, flights or shipments
        </label>
        <input
          id="etn-global-search"
          type="search"
          className="etn-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={activeTab.placeholder}
          autoComplete="off"
        />
        <span className="etn-search-mode-tag" aria-hidden="true">
          {activeTab.badge}
        </span>
        <button type="submit" className="etn-search-submit">
          Track Live
        </button>
      </form>

      <div className="etn-quick-chips" aria-label="Quick destinations">
        <span className="etn-quick-label">Quick jump:</span>
        {QUICK_CHIPS.map((chip) => (
          <Link key={chip.href} href={chip.href} className="etn-quick-chip">
            {chip.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
