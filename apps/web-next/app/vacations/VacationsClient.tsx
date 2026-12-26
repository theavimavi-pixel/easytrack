'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getPartnerBookingOptions } from '../../../../packages/booking/src/partners';
import { QuickDatePills } from '../components/QuickDatePills';

type VacationTheme = 'All' | 'Beach & Island' | 'Hills & Nature' | 'Heritage & Culture' | 'International';

interface VacationBlueprint {
  id: string;
  title: string;
  destination: string;
  theme: Exclude<VacationTheme, 'All'>;
  days: number;
  bestSeason: string;
  highlights: string;
  transitSummary: string;
}

const PACKING_STORAGE_KEY = 'etn_vacation_packing_v1';

const PACKING_ITEMS: ReadonlyArray<{ id: string; label: string; tag: string }> = [
  { id: 'ids-tickets', label: 'Photo ID / Passport, e-tickets & hotel confirmations', tag: 'Essential' },
  { id: 'power-kit', label: 'Phone charger, power bank & universal plug adapter', tag: 'Tech' },
  { id: 'med-kit', label: 'Personal medicines, ORS & basic first-aid pouch', tag: 'Health' },
  { id: 'weather-wear', label: 'Weather-matched layers (sunscreen / light jacket)', tag: 'Clothing' },
  { id: 'footwear', label: 'Comfortable walking shoes + slip-on sandals', tag: 'Clothing' },
  { id: 'offline-maps', label: 'Offline maps & local metro/bus hub saved on EasyTrackNow', tag: 'Transit' },
  { id: 'water-bottle', label: 'Reusable water bottle & compact daypack', tag: 'Day Out' },
  { id: 'upi-cards', label: 'Backup debit/credit card + small cash for local autos', tag: 'Transit' },
];

const VACATION_BLUEPRINTS: readonly VacationBlueprint[] = [
  {
    id: 'goa-escape',
    title: 'Goa Coastal Escape',
    destination: 'Goa',
    theme: 'Beach & Island',
    days: 4,
    bestSeason: 'Nov – Feb',
    highlights: 'North & South Goa beaches, Fontainhas Latin Quarter & sunset cruise',
    transitSummary: 'Direct flights (GOX/GOI) or Konkan Railway scenic trains',
  },
  {
    id: 'kerala-backwaters',
    title: 'Kochi & Kerala Backwaters',
    destination: 'Kochi',
    theme: 'Hills & Nature',
    days: 5,
    bestSeason: 'Oct – Mar',
    highlights: 'Fort Kochi heritage, Alleppey houseboat & Munnar tea valleys',
    transitSummary: 'Kochi Metro + Water Metro inside city, Ernakulam rail hub',
  },
  {
    id: 'royal-rajasthan',
    title: 'Royal Jaipur & Udaipur',
    destination: 'Jaipur',
    theme: 'Heritage & Culture',
    days: 5,
    bestSeason: 'Oct – Feb',
    highlights: 'Amer Fort, City Palace, Lake Pichola & traditional Rajasthani dining',
    transitSummary: 'Fast Vande Bharat / Shatabdi rail links from Delhi & Mumbai',
  },
  {
    id: 'himachal-hills',
    title: 'Shimla & Manali Mountain Retreat',
    destination: 'Manali',
    theme: 'Hills & Nature',
    days: 4,
    bestSeason: 'Mar – Jun · Dec – Jan',
    highlights: 'Solang Valley, Mall Road cafés & scenic mountain highway drives',
    transitSummary: 'Overnight Volvo AC buses from Delhi & Chandigarh',
  },
  {
    id: 'dubai-luxury',
    title: 'Dubai Modern City & Desert',
    destination: 'Dubai',
    theme: 'International',
    days: 5,
    bestSeason: 'Nov – Mar',
    highlights: 'Burj Khalifa, Dubai Marina, Museum of the Future & desert safari',
    transitSummary: 'Direct 3.5h flights from Delhi/Mumbai + Dubai Metro Red Line',
  },
  {
    id: 'bali-island',
    title: 'Bali Ubud & Coastal Retreat',
    destination: 'Bali',
    theme: 'International',
    days: 6,
    bestSeason: 'Apr – Oct',
    highlights: 'Ubud rice terraces, Uluwatu cliffs, beach clubs & cultural temples',
    transitSummary: 'Direct & 1-stop flights to Denpasar (DPS)',
  },
];

const THEMES: readonly VacationTheme[] = [
  'All',
  'Beach & Island',
  'Hills & Nature',
  'Heritage & Culture',
  'International',
];

export function VacationsClient() {
  const searchParams = useSearchParams();
  const [fromCity, setFromCity] = useState(searchParams.get('from') ?? 'Delhi');
  const [destination, setDestination] = useState(searchParams.get('to') ?? 'Goa');
  const [travelDate, setTravelDate] = useState(searchParams.get('date') ?? '');
  const [theme, setTheme] = useState<VacationTheme>('All');
  const [guests, setGuests] = useState(Number(searchParams.get('guests') ?? '2') || 2);
  const [packedIds, setPackedIds] = useState<string[]>([]);

  useEffect(() => {
    const f = searchParams.get('from');
    const t = searchParams.get('to');
    const d = searchParams.get('date');
    const g = searchParams.get('guests');
    if (f) setFromCity(f);
    if (t) setDestination(t);
    if (d) setTravelDate(d);
    if (g && Number(g) > 0) setGuests(Number(g));
  }, [searchParams]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PACKING_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) setPackedIds(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function togglePacked(id: string) {
    const next = packedIds.includes(id)
      ? packedIds.filter((x) => x !== id)
      : [...packedIds, id];
    setPackedIds(next);
    try {
      window.localStorage.setItem(PACKING_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function resetPacking() {
    setPackedIds([]);
    try {
      window.localStorage.removeItem(PACKING_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  const filteredBlueprints = useMemo(
    () => (theme === 'All' ? VACATION_BLUEPRINTS : VACATION_BLUEPRINTS.filter((b) => b.theme === theme)),
    [theme],
  );

  const partnerOptions = useMemo(
    () =>
      getPartnerBookingOptions('vacations', {
        from: fromCity,
        to: destination,
        departDate: travelDate,
        guests,
      }),
    [fromCity, destination, travelDate, guests],
  );

  return (
    <div className="etn-page-stack">
      <section className="etn-planner-hero etn-hero--vacations">
        <div className="etn-planner-hero-top">
          <span className="etn-banner-chip">VACATIONS &amp; HOLIDAYS</span>
          <span className="etn-trust-badge etn-trust-badge--official">CURATED BLUEPRINTS</span>
        </div>
        <h1>Curated Vacations, Weekend Getaways &amp; Global Holidays</h1>
        <p className="etn-mode-banner-sub">
          Explore transparent trip blueprints with real transit guidance — customize any itinerary
          in our Trip Planner or book complete flight + hotel packages with verified partners.
        </p>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">Find Holiday Packages &amp; Experiences</h2>
        <div className="etn-planner-form-grid">
          <label className="etn-planner-field">
            <span>Departing From</span>
            <input
              type="text"
              value={fromCity}
              onChange={(e) => setFromCity(e.target.value)}
              placeholder="e.g. Delhi, Mumbai"
            />
          </label>
          <label className="etn-planner-field">
            <span>Holiday Destination</span>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g. Goa, Kerala, Dubai"
            />
          </label>
          <label className="etn-planner-field">
            <span>Travelers</span>
            <select value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Traveler' : 'Travelers'}
                </option>
              ))}
            </select>
          </label>
          <div className="etn-planner-actions">
            <Link
              href={`/trip-planner?from=${encodeURIComponent(fromCity)}&to=${encodeURIComponent(destination)}&guests=${guests}&tab=vacations`}
              className="etn-partner-cta"
            >
              Customize in Trip Planner →
            </Link>
          </div>
        </div>

        <QuickDatePills
          currentDate={travelDate}
          onSelectDate={(iso) => setTravelDate(iso)}
          vaultEntry={{
            type: 'Hotel',
            title: `${fromCity || 'India'} → ${destination || 'Holiday'} Vacation (${guests} Traveler${guests > 1 ? 's' : ''})`,
            partner: 'Verified Vacation Partners',
          }}
        />

        <div className="etn-partner-grid etn-partner-grid--spaced">
          {partnerOptions.map((partner) => (
            <div key={partner.id} className="etn-partner-card">
              <div className="etn-partner-card-top">
                <span className="etn-trust-badge etn-trust-badge--official">{partner.badge}</span>
                <span className="etn-partner-mode">Vacation Packages</span>
              </div>
              <h3>{partner.partnerName}</h3>
              <p>{partner.tagline}</p>
              <div className="etn-partner-route-summary">
                {fromCity || 'India'} → {destination || 'Global'} · {guests} Traveler{guests > 1 ? 's' : ''}
              </div>
              <a
                href={partner.url}
                target="_blank"
                rel="noopener noreferrer"
                className="etn-partner-cta"
              >
                Explore Packages on {partner.partnerName} ↗
              </a>
            </div>
          ))}
        </div>
      </section>

      <section className="etn-planner-card">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">Curated Vacation Blueprints</h2>
            <p className="etn-section-sub">
              Filter by travel theme and open any trip directly in the day-by-day Trip Planner.
            </p>
          </div>
          <Link href="/hotels" className="etn-section-link">
            Browse Hotels Separately →
          </Link>
        </div>

        <div className="etn-filter-row" role="group" aria-label="Filter vacation theme">
          {THEMES.map((t) => (
            <button
              key={t}
              type="button"
              className={`etn-filter-chip ${theme === t ? 'etn-filter-chip--active' : ''}`}
              onClick={() => setTheme(t)}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="etn-dest-grid">
          {filteredBlueprints.map((bp) => (
            <article key={bp.id} className="etn-dest-card">
              <div className="etn-dest-card-top">
                <span className="etn-dest-region">{bp.days} Days · Best: {bp.bestSeason}</span>
                <span className="etn-dest-cat">{bp.theme}</span>
              </div>
              <h3>{bp.title}</h3>
              <p className="etn-dest-highlights">{bp.highlights}</p>
              <div className="etn-dest-meta">
                <strong>Getting There:</strong> {bp.transitSummary}
              </div>
              <div className="etn-dest-actions">
                <button
                  type="button"
                  className="etn-btn-sm"
                  onClick={() => setDestination(bp.destination)}
                >
                  Select Package
                </button>
                <Link
                  href={`/trip-planner?from=${encodeURIComponent(fromCity)}&to=${encodeURIComponent(bp.destination)}&guests=${guests}&tab=vacations`}
                  className="etn-btn-sm etn-btn-sm--link"
                >
                  Plan {bp.days} Days →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="etn-planner-card" aria-label="Smart Holiday Packing Checklist">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">Smart Holiday Packing Checklist</h2>
            <p className="etn-section-sub">
              Saved on your device · {packedIds.length}/{PACKING_ITEMS.length} packed for {destination || 'your holiday'}.
            </p>
          </div>
          {packedIds.length > 0 && (
            <button type="button" className="etn-btn-sm" onClick={resetPacking}>
              Reset
            </button>
          )}
        </div>

        <div className="etn-check-progress" aria-hidden="true">
          <div
            className="etn-check-progress-fill"
            style={{ width: `${Math.round((packedIds.length / PACKING_ITEMS.length) * 100)}%` }}
          />
        </div>

        <ul className="etn-check-grid">
          {PACKING_ITEMS.map((item) => {
            const done = packedIds.includes(item.id);
            return (
              <li key={item.id}>
                <label className={`etn-check-item ${done ? 'etn-check-item--done' : ''}`}>
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => togglePacked(item.id)}
                  />
                  <span>
                    {item.label}
                    <em className="etn-check-tag">{item.tag}</em>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
