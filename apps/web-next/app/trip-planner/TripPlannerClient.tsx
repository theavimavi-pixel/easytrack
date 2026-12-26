'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ALL_BOOKING_VERTICALS,
  getPartnerBookingOptions,
  type BookingVertical,
} from '../../../../packages/booking/src/partners';

interface SavedTripPlan {
  id: string;
  from: string;
  to: string;
  departDate: string;
  returnDate: string;
  days: number;
  guests: number;
  style: 'Budget' | 'Comfort' | 'Premium';
  createdAt: string;
}

const STORAGE_KEY = 'etn_saved_trips_v1';
const TRIP_CHECKLIST_KEY = 'etn_trip_checklist_v1';

const VERTICAL_META: Record<BookingVertical, { label: string; subtitle: string }> = {
  flights: { label: 'Flights', subtitle: 'Compare domestic & international airlines' },
  trains: { label: 'Trains', subtitle: 'Official IRCTC & authorised train booking' },
  buses: { label: 'Buses', subtitle: 'Intercity AC sleeper, seater & state RTC' },
  metro: { label: 'Metro Tickets', subtitle: 'City metro QR tickets & route info' },
  hotels: { label: 'Hotels & Stays', subtitle: 'Verified hotels, resorts & flexible stays' },
  vacations: { label: 'Vacations', subtitle: 'Holiday packages, tours & attractions' },
};

const QUICK_PRESETS = [
  { label: 'Delhi → Goa (4 Days)', from: 'Delhi', to: 'Goa', days: 4, tab: 'flights' as BookingVertical },
  { label: 'Bengaluru → Kochi (3 Days)', from: 'Bengaluru', to: 'Kochi', days: 3, tab: 'trains' as BookingVertical },
  { label: 'Mumbai → Dubai (5 Days)', from: 'Mumbai', to: 'Dubai', days: 5, tab: 'vacations' as BookingVertical },
  { label: 'Delhi → Jaipur (2 Days)', from: 'Delhi', to: 'Jaipur', days: 2, tab: 'buses' as BookingVertical },
];

function buildItineraryOutline(to: string, days: number, style: 'Budget' | 'Comfort' | 'Premium') {
  const dest = to.trim() || 'your destination';
  const clamped = Math.max(1, Math.min(10, days));
  const items: Array<{ day: number; title: string; tasks: string[] }> = [];

  for (let d = 1; d <= clamped; d += 1) {
    if (d === 1) {
      items.push({
        day: d,
        title: `Arrival in ${dest} & Check-in`,
        tasks: [
          `Reach ${dest} via booked Flight, Train, or Bus`,
          `Check into your ${style.toLowerCase()} stay and verify local transit`,
          `Evening neighborhood walk & local dinner`,
        ],
      });
    } else if (d === clamped) {
      items.push({
        day: d,
        title: `Wrap-up & Return Departure`,
        tasks: [
          `Morning packing, hotel checkout & souvenir stop`,
          `Check live departure status on EasyTrackNow Live Map`,
          `Head to airport, railway station, or bus terminal`,
        ],
      });
    } else {
      items.push({
        day: d,
        title: `Explore ${dest} — Day ${d}`,
        tasks: [
          `Morning landmark visit or guided tour`,
          `Use local Metro / city transit for smooth commuting`,
          `Evening cultural spot, dining, or sunset viewpoint`,
        ],
      });
    }
  }
  return items;
}

export function TripPlannerClient() {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get('tab') as BookingVertical | null;
  const validInitialTab: BookingVertical =
    initialTabParam && ALL_BOOKING_VERTICALS.includes(initialTabParam) ? initialTabParam : 'flights';

  const [activeTab, setActiveTab] = useState<BookingVertical>(validInitialTab);
  const [fromCity, setFromCity] = useState(searchParams.get('from') ?? 'Delhi');
  const [toCity, setToCity] = useState(searchParams.get('to') ?? 'Goa');
  const [departDate, setDepartDate] = useState(searchParams.get('date') ?? '');
  const [returnDate, setReturnDate] = useState('');
  const [days, setDays] = useState(4);
  const [guests, setGuests] = useState(Number(searchParams.get('guests') ?? '2') || 2);
  const [tripStyle, setTripStyle] = useState<'Budget' | 'Comfort' | 'Premium'>('Comfort');
  const [savedTrips, setSavedTrips] = useState<SavedTripPlan[]>([]);
  const [saveNotice, setSaveNotice] = useState('');
  const [shareNotice, setShareNotice] = useState('');
  const [checkedTasks, setCheckedTasks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const tabParam = searchParams.get('tab') as BookingVertical | null;
    const f = searchParams.get('from');
    const t = searchParams.get('to');
    const d = searchParams.get('date');
    const g = searchParams.get('guests');
    if (tabParam && ALL_BOOKING_VERTICALS.includes(tabParam)) setActiveTab(tabParam);
    if (f) setFromCity(f);
    if (t) setToCity(t);
    if (d) setDepartDate(d);
    if (g && Number(g) > 0) setGuests(Number(g));
  }, [searchParams]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedTripPlan[];
        if (Array.isArray(parsed)) setSavedTrips(parsed);
      }
      const rawChecks = window.localStorage.getItem(TRIP_CHECKLIST_KEY);
      if (rawChecks) {
        const parsedChecks = JSON.parse(rawChecks) as Record<string, boolean>;
        if (parsedChecks && typeof parsedChecks === 'object') setCheckedTasks(parsedChecks);
      }
    } catch {
      // Ignore storage errors in private browsing modes.
    }
  }, []);

  function toggleTaskCheck(taskKey: string) {
    setCheckedTasks((prev) => {
      const next = { ...prev, [taskKey]: !prev[taskKey] };
      try {
        window.localStorage.setItem(TRIP_CHECKLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  const partnerOptions = useMemo(
    () =>
      getPartnerBookingOptions(activeTab, {
        from: fromCity,
        to: toCity,
        departDate,
        returnDate,
        guests,
      }),
    [activeTab, fromCity, toCity, departDate, returnDate, guests],
  );

  const itinerary = useMemo(
    () => buildItineraryOutline(toCity, days, tripStyle),
    [toCity, days, tripStyle],
  );

  function handleSaveTrip() {
    const entry: SavedTripPlan = {
      id: `trip_${Date.now()}`,
      from: fromCity.trim() || 'Origin',
      to: toCity.trim() || 'Destination',
      departDate,
      returnDate,
      days,
      guests,
      style: tripStyle,
      createdAt: new Date().toLocaleDateString('en-IN'),
    };
    const next = [entry, ...savedTrips].slice(0, 8);
    setSavedTrips(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSaveNotice('Trip saved privately on this device.');
      window.setTimeout(() => setSaveNotice(''), 3000);
    } catch {
      setSaveNotice('Could not write to device storage.');
    }
  }

  function handleDeleteTrip(id: string) {
    const next = savedTrips.filter((t) => t.id !== id);
    setSavedTrips(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  return (
    <div className="etn-page-stack">
      <section className="etn-planner-hero">
        <div className="etn-planner-hero-top">
          <span className="etn-banner-chip">TRIP PLANNER &amp; BOOKING HUB</span>
          <span className="etn-trust-badge etn-trust-badge--official">VERIFIED PARTNER BOOKING</span>
        </div>
        <h1>Plan Your Entire Trip &amp; Book Every Step</h1>
        <p className="etn-mode-banner-sub">
          Organize Flights, Trains, Buses, Metro Tickets, Hotels, and Vacation Packages in one
          workspace. Book directly on official partner sites with zero hidden markup — direct
          in-app UPI &amp; Razorpay checkout is coming soon.
        </p>

        <div className="etn-planner-presets">
          <span className="etn-popular-lbl">Popular Trips:</span>
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="etn-preset-chip"
              onClick={() => {
                setFromCity(preset.from);
                setToCity(preset.to);
                setDays(preset.days);
                setActiveTab(preset.tab);
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">1. Trip Details</h2>
        <div className="etn-planner-form-grid">
          <label className="etn-planner-field">
            <span>From City</span>
            <input
              type="text"
              value={fromCity}
              onChange={(e) => setFromCity(e.target.value)}
              placeholder="e.g. Delhi"
            />
          </label>
          <label className="etn-planner-field">
            <span>To Destination</span>
            <input
              type="text"
              value={toCity}
              onChange={(e) => setToCity(e.target.value)}
              placeholder="e.g. Goa, Kochi, Dubai"
            />
          </label>
          <label className="etn-planner-field">
            <span>Depart / Check-in</span>
            <input
              type="date"
              value={departDate}
              onChange={(e) => {
                const next = e.target.value;
                setDepartDate(next);
                if (returnDate && next && returnDate < next) setReturnDate('');
              }}
            />
          </label>
          <label className="etn-planner-field">
            <span>Return / Check-out</span>
            <input
              type="date"
              min={departDate || undefined}
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
            />
          </label>
          <label className="etn-planner-field">
            <span>Trip Days</span>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 7, 10].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Day' : 'Days'}
                </option>
              ))}
            </select>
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
          <label className="etn-planner-field">
            <span>Trip Style</span>
            <select
              value={tripStyle}
              onChange={(e) => setTripStyle(e.target.value as 'Budget' | 'Comfort' | 'Premium')}
            >
              <option value="Budget">Budget</option>
              <option value="Comfort">Comfort</option>
              <option value="Premium">Premium</option>
            </select>
          </label>
          <div className="etn-planner-actions">
            <button type="button" className="etn-csearch-cta" onClick={handleSaveTrip}>
              Save Trip on Device
            </button>
            {saveNotice && <span className="etn-save-notice">{saveNotice}</span>}
          </div>
        </div>
      </section>

      <section className="etn-planner-card">
        <div className="etn-planner-section-head">
          <div>
            <h2 className="etn-planner-card-title">2. Book with Official Partners</h2>
            <p className="etn-section-sub">
              Choose a category below to open verified booking portals pre-filled with your trip details.
            </p>
          </div>
          <Link href="/checkout" className="etn-phase-pill">
            Direct UPI / Razorpay Checkout (Coming Soon) →
          </Link>
        </div>

        <div className="etn-booking-tabs" role="tablist" aria-label="Booking categories">
          {ALL_BOOKING_VERTICALS.map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={activeTab === v}
              className={`etn-booking-tab ${activeTab === v ? 'etn-booking-tab--active' : ''}`}
              onClick={() => setActiveTab(v)}
            >
              {VERTICAL_META[v].label}
            </button>
          ))}
        </div>

        <p className="etn-booking-tab-sub">{VERTICAL_META[activeTab].subtitle}</p>

        <div className="etn-partner-grid">
          {partnerOptions.map((partner) => (
            <div key={partner.id} className="etn-partner-card">
              <div className="etn-partner-card-top">
                <span className="etn-trust-badge etn-trust-badge--official">{partner.badge}</span>
                <span className="etn-partner-mode">{VERTICAL_META[partner.vertical].label}</span>
              </div>
              <h3>{partner.partnerName}</h3>
              <p>{partner.tagline}</p>
              <div className="etn-partner-route-summary">
                {activeTab === 'hotels' || activeTab === 'vacations'
                  ? `Destination: ${toCity || 'Any'} · ${guests} Traveler${guests > 1 ? 's' : ''}`
                  : `Route: ${fromCity || 'Origin'} → ${toCity || 'Destination'}`}
              </div>
              <a
                href={partner.url}
                target="_blank"
                rel="noopener noreferrer"
                className="etn-partner-cta"
              >
                Continue to {partner.partnerName} ↗
              </a>
            </div>
          ))}
        </div>
      </section>

      <div className="etn-planner-split">
        <section className="etn-planner-card etn-print-itinerary">
          <div className="etn-planner-section-head">
            <div>
              <h2 className="etn-planner-card-title">
                3. Suggested {days}-Day Itinerary ({toCity || 'Destination'})
              </h2>
              <p className="etn-section-sub">
                {tripStyle} style · {guests} traveler{guests > 1 ? 's' : ''}
                {departDate ? ` · Starts ${departDate}` : ''}
              </p>
            </div>
            <div className="etn-itinerary-tools">
              <button
                type="button"
                className="etn-btn-sm"
                onClick={async () => {
                  const lines = [
                    `EasyTrackNow Trip Plan: ${fromCity || 'Origin'} → ${toCity || 'Destination'} (${days} Days, ${guests} Traveler${guests > 1 ? 's' : ''}, ${tripStyle})`,
                    departDate ? `Start Date: ${departDate}` : '',
                    ...itinerary.map((s) => `Day ${s.day} — ${s.title}: ${s.tasks.join(' · ')}`),
                    typeof window !== 'undefined' ? window.location.href : '',
                  ].filter(Boolean);
                  const text = lines.join('\n');
                  try {
                    if (typeof navigator !== 'undefined' && navigator.share) {
                      await navigator.share({ title: `${fromCity} → ${toCity} Trip`, text });
                      setShareNotice('Shared ✓');
                    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      await navigator.clipboard.writeText(text);
                      setShareNotice('Copied ✓');
                    }
                  } catch {
                    setShareNotice('Ready to copy');
                  }
                  setTimeout(() => setShareNotice(''), 2200);
                }}
              >
                {shareNotice || 'Share / Copy'}
              </button>
              <button
                type="button"
                className="etn-btn-sm"
                onClick={() => {
                  if (typeof window !== 'undefined') window.print();
                }}
              >
                Print / PDF
              </button>
              <Link href="/live" className="etn-section-link">
                Live Radar →
              </Link>
            </div>
          </div>

          <ol className="etn-itinerary-list">
            {itinerary.map((step) => (
              <li key={step.day} className="etn-itinerary-item">
                <div className="etn-itinerary-day">Day {step.day}</div>
                <div className="etn-itinerary-body">
                  <h3>{step.title}</h3>
                  <ul className="etn-itinerary-checklist">
                    {step.tasks.map((task) => {
                      const taskKey = `${step.day}:${task}`;
                      const done = Boolean(checkedTasks[taskKey]);
                      return (
                        <li key={task}>
                          <label className={`etn-check-row ${done ? 'etn-check-row--done' : ''}`}>
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() => toggleTaskCheck(taskKey)}
                            />
                            <span>{task}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="etn-planner-card">
          <h2 className="etn-planner-card-title">Saved Trips (On This Device)</h2>
          <p className="etn-section-sub">
            Stored locally in your browser — never uploaded without your permission.
          </p>
          {savedTrips.length === 0 ? (
            <p className="etn-empty-trips">
              No saved trips yet. Fill in your route above and click &ldquo;Save Trip on Device&rdquo;.
            </p>
          ) : (
            <ul className="etn-saved-trips-list">
              {savedTrips.map((trip) => (
                <li key={trip.id} className="etn-saved-trip-row">
                  <div>
                    <strong>
                      {trip.from} → {trip.to}
                    </strong>
                    <div className="etn-saved-trip-meta">
                      {trip.days} days · {trip.guests} guests · {trip.style}
                      {trip.departDate ? ` · ${trip.departDate}` : ''}
                    </div>
                  </div>
                  <div className="etn-saved-trip-btns">
                    <button
                      type="button"
                      className="etn-btn-sm"
                      onClick={() => {
                        setFromCity(trip.from);
                        setToCity(trip.to);
                        setDays(trip.days);
                        setGuests(trip.guests);
                        setTripStyle(trip.style);
                        setDepartDate(trip.departDate);
                        setReturnDate(trip.returnDate);
                      }}
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      className="etn-btn-sm etn-btn-sm--warn"
                      onClick={() => handleDeleteTrip(trip.id)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
