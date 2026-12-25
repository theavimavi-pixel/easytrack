'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';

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

const TRIPS_KEY = 'etn_saved_trips_v1';
const HOTELS_KEY = 'etn_hotel_shortlist_v1';
const RECENT_SEARCHES_KEY = 'etn_recent_searches_v1';

export function AccountConsole() {
  const [email, setEmail] = useState('');
  const [signInNotice, setSignInNotice] = useState<string | null>(null);
  const [delayAlerts, setDelayAlerts] = useState(false);
  const [serviceAlerts, setServiceAlerts] = useState(true);
  const [tapLocationOnly, setTapLocationOnly] = useState(true);
  const [savedTrips, setSavedTrips] = useState<SavedTripPlan[]>([]);
  const [hotelShortlist, setHotelShortlist] = useState<string[]>([]);

  useEffect(() => {
    try {
      const rawTrips = window.localStorage.getItem(TRIPS_KEY);
      if (rawTrips) {
        const parsed = JSON.parse(rawTrips) as SavedTripPlan[];
        if (Array.isArray(parsed)) setSavedTrips(parsed);
      }
      const rawHotels = window.localStorage.getItem(HOTELS_KEY);
      if (rawHotels) {
        const parsed = JSON.parse(rawHotels) as string[];
        if (Array.isArray(parsed)) setHotelShortlist(parsed);
      }
    } catch {
      // Ignore storage restrictions in private browsing mode.
    }
  }, []);

  function handleSignIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@')) {
      setSignInNotice('Please enter a valid email address.');
      return;
    }
    setSignInNotice(
      `Sign-in link preview ready for ${cleaned}. Passwordless email login activates once live mail delivery is connected.`,
    );
  }

  function removeTrip(id: string) {
    const next = savedTrips.filter((t) => t.id !== id);
    setSavedTrips(next);
    try {
      window.localStorage.setItem(TRIPS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function removeHotel(city: string) {
    const next = hotelShortlist.filter((c) => c !== city);
    setHotelShortlist(next);
    try {
      window.localStorage.setItem(HOTELS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function handleDownloadDeviceData() {
    const payload = {
      exportedAt: new Date().toISOString(),
      preferences: { delayAlerts, serviceAlerts, tapLocationOnly },
      savedTrips,
      hotelShortlist,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'easytracknow-my-trips.json';
    a.click();
    URL.revokeObjectURL(url);
    setSignInNotice('Downloaded your saved trips, shortlisted hotels, and preferences as JSON.');
  }

  function handleClearDeviceData() {
    setSavedTrips([]);
    setHotelShortlist([]);
    try {
      window.localStorage.removeItem(TRIPS_KEY);
      window.localStorage.removeItem(HOTELS_KEY);
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // ignore
    }
    setSignInNotice('Cleared all saved trips, hotel shortlists, and recent searches from this device.');
  }

  return (
    <div className="etn-split-workspace">
      <div className="etn-stack-col">
        <section className="etn-panel-card">
          <div className="etn-panel-head">
            <div>
              <h2>Sign In to Sync Your Trips</h2>
              <p>Optional — save favourite routes and trips across devices with a one-time email code.</p>
            </div>
            <span className="etn-pill etn-pill--live">Passwordless</span>
          </div>
          <form className="etn-inline-form" onSubmit={handleSignIn}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              aria-label="Email address"
              className="etn-input"
            />
            <button type="submit" className="etn-btn-primary">
              Continue with Email
            </button>
          </form>
          {signInNotice && <p className="etn-inline-notice">{signInNotice}</p>}
        </section>

        <section className="etn-panel-card">
          <div className="etn-panel-head">
            <div>
              <h2>My Saved Trip Plans ({savedTrips.length})</h2>
              <p>Itineraries created in Trip Planner are stored privately on this device.</p>
            </div>
            <Link href="/trip-planner" className="etn-section-link">
              + New Trip
            </Link>
          </div>

          {savedTrips.length === 0 ? (
            <p className="etn-empty-trips">
              No saved trips yet. Build a day-by-day trip in Trip Planner and save it here.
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
                      {trip.days} days · {trip.guests} travelers · {trip.style}
                      {trip.departDate ? ` · ${trip.departDate}` : ''}
                    </div>
                  </div>
                  <div className="etn-saved-trip-btns">
                    <Link
                      href={`/trip-planner?from=${encodeURIComponent(trip.from)}&to=${encodeURIComponent(trip.to)}&guests=${trip.guests}`}
                      className="etn-btn-sm etn-btn-sm--link"
                    >
                      Open
                    </Link>
                    <button
                      type="button"
                      className="etn-btn-sm etn-btn-sm--warn"
                      onClick={() => removeTrip(trip.id)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="etn-panel-card">
          <div className="etn-panel-head">
            <div>
              <h2>Shortlisted Hotel Cities ({hotelShortlist.length})</h2>
              <p>Destinations bookmarked from Hotels &amp; Stays.</p>
            </div>
            <Link href="/hotels" className="etn-section-link">
              Browse Hotels →
            </Link>
          </div>

          {hotelShortlist.length === 0 ? (
            <p className="etn-empty-trips">
              No hotel destinations shortlisted yet. Tap &ldquo;Save&rdquo; on any city in Hotels.
            </p>
          ) : (
            <ul className="etn-saved-trips-list">
              {hotelShortlist.map((city) => (
                <li key={city} className="etn-saved-trip-row">
                  <strong>{city}</strong>
                  <div className="etn-saved-trip-btns">
                    <Link
                      href={`/hotels?to=${encodeURIComponent(city)}`}
                      className="etn-btn-sm etn-btn-sm--link"
                    >
                      View Stays
                    </Link>
                    <button
                      type="button"
                      className="etn-btn-sm etn-btn-sm--warn"
                      onClick={() => removeHotel(city)}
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

      <div className="etn-stack-col">
        <section className="etn-panel-card">
          <div className="etn-panel-head">
            <div>
              <h2>Saved Transit Routes</h2>
              <p>Quick jump to your everyday metro and train corridors.</p>
            </div>
          </div>
          <ul className="etn-result-list">
            <li>
              <Link href="/metro/kochi/route?from=aluva&to=mg-road" className="etn-result-link">
                <strong>Aluva → M. G. Road</strong>
                <span>Kochi Metro · Line 1 · Direct route</span>
              </Link>
            </li>
            <li>
              <Link href="/rail?train=12951" className="etn-result-link">
                <strong>12951 — Mumbai Rajdhani Express</strong>
                <span>Mumbai Central → New Delhi · Saved train</span>
              </Link>
            </li>
          </ul>
        </section>

        <section className="etn-panel-card">
          <div className="etn-panel-head">
            <div>
              <h2>Trip Alerts &amp; Preferences</h2>
              <p>Control notifications and location access anytime.</p>
            </div>
          </div>

          <div className="etn-toggle-list">
            <label className="etn-toggle-row">
              <div>
                <strong>Train &amp; Route Delay Alerts</strong>
                <span>Receive opt-in alerts when a tracked trip is delayed.</span>
              </div>
              <input
                type="checkbox"
                checked={delayAlerts}
                onChange={(e) => setDelayAlerts(e.target.checked)}
              />
            </label>

            <label className="etn-toggle-row">
              <div>
                <strong>Metro Service Advisories</strong>
                <span>Show important line updates on your dashboard.</span>
              </div>
              <input
                type="checkbox"
                checked={serviceAlerts}
                onChange={(e) => setServiceAlerts(e.target.checked)}
              />
            </label>

            <label className="etn-toggle-row">
              <div>
                <strong>Location Only When You Tap</strong>
                <span>Never track in the background — used only to find nearest stations.</span>
              </div>
              <input
                type="checkbox"
                checked={tapLocationOnly}
                onChange={(e) => setTapLocationOnly(e.target.checked)}
              />
            </label>
          </div>
        </section>

        <section className="etn-panel-card">
          <div className="etn-panel-head">
            <div>
              <h2>Privacy &amp; Your Data</h2>
              <p>Simple, transparent control over your saved trips and device data.</p>
            </div>
          </div>
          <div className="etn-data-actions">
            <button type="button" className="etn-btn-sm" onClick={handleDownloadDeviceData}>
              Download My Data
            </button>
            <button
              type="button"
              className="etn-btn-sm etn-btn-sm--danger"
              onClick={handleClearDeviceData}
            >
              Clear Device Data
            </button>
          </div>
          <p className="etn-privacy-footnote">
            We never sell your location data or show pop-up ads. Saved trips and hotel shortlists
            stay only in your browser until you choose to sync.
          </p>
        </section>
      </div>
    </div>
  );
}
