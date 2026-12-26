'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AUTH_CHANGE_EVENT,
  BOOKINGS_KEY,
  COMMUTE_KEY,
  COTRAVELLERS_KEY,
  deleteCloudAccount,
  getCurrentUser,
  logoutUser,
  openAuthModal,
  pushCloudVault,
  signOutCloud,
  updateUserProfile,
  type BookingReference,
  type CoTraveller,
  type EasyUserProfile,
  type PinnedCommute,
} from './auth-store';
import { useAppLang } from './LanguageToggle';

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

type DashTab = 'overview' | 'trips' | 'saved' | 'travellers' | 'privacy';

const TRIPS_KEY = 'etn_saved_trips_v1';
const HOTELS_KEY = 'etn_hotel_shortlist_v1';
const RECENT_SEARCHES_KEY = 'etn_recent_searches_v1';
const PREFS_KEY = 'etn_user_prefs_v1';

const DEFAULT_COMMUTE: PinnedCommute = {
  mode: 'Metro',
  from: 'Rajiv Chowk',
  to: 'Huda City Centre',
  networkLabel: 'Delhi Metro · Yellow Line',
  href: '/metro/delhi/route?from=50&to=71',
};

export function AccountConsole() {
  const [lang] = useAppLang();
  const [user, setUser] = useState<EasyUserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<DashTab>('overview');
  const [notice, setNotice] = useState<string | null>(null);

  // Profile editor state
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editMobile, setEditMobile] = useState('');

  // Dashboard collections
  const [savedTrips, setSavedTrips] = useState<SavedTripPlan[]>([]);
  const [hotelShortlist, setHotelShortlist] = useState<string[]>([]);
  const [travellers, setTravellers] = useState<CoTraveller[]>([]);
  const [bookings, setBookings] = useState<BookingReference[]>([]);
  const [commute, setCommute] = useState<PinnedCommute>(DEFAULT_COMMUTE);
  const [editingCommute, setEditingCommute] = useState(false);

  // Form states
  const [travName, setTravName] = useState('');
  const [travAge, setTravAge] = useState('');
  const [travRel, setTravRel] = useState('Family');
  const [travPref, setTravPref] = useState<CoTraveller['seatPref']>('Lower Berth');

  const [bkType, setBkType] = useState<BookingReference['type']>('Train');
  const [bkTitle, setBkTitle] = useState('');
  const [bkRef, setBkRef] = useState('');
  const [bkDate, setBkDate] = useState('');
  const [bkPartner, setBkPartner] = useState('');

  // Alerts & privacy preferences
  const [delayAlerts, setDelayAlerts] = useState(true);
  const [serviceAlerts, setServiceAlerts] = useState(true);
  const [tapLocationOnly, setTapLocationOnly] = useState(true);

  useEffect(() => {
    const syncUser = () => {
      const current = getCurrentUser();
      setUser(current);
      if (current) {
        setEditName(current.name);
        setEditEmail(current.email);
        setEditMobile(current.mobile);
      }
    };
    syncUser();
    window.addEventListener(AUTH_CHANGE_EVENT, syncUser);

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
      const rawTrav = window.localStorage.getItem(COTRAVELLERS_KEY);
      if (rawTrav) {
        const parsed = JSON.parse(rawTrav) as CoTraveller[];
        if (Array.isArray(parsed)) setTravellers(parsed);
      }
      const rawBk = window.localStorage.getItem(BOOKINGS_KEY);
      if (rawBk) {
        const parsed = JSON.parse(rawBk) as BookingReference[];
        if (Array.isArray(parsed)) setBookings(parsed);
      }
      const rawCommute = window.localStorage.getItem(COMMUTE_KEY);
      if (rawCommute) {
        const parsed = JSON.parse(rawCommute) as PinnedCommute;
        if (parsed && parsed.from && parsed.to) setCommute(parsed);
      }
      const rawPrefs = window.localStorage.getItem(PREFS_KEY);
      if (rawPrefs) {
        const p = JSON.parse(rawPrefs) as { delayAlerts?: boolean; serviceAlerts?: boolean; tapLocationOnly?: boolean };
        if (typeof p.delayAlerts === 'boolean') setDelayAlerts(p.delayAlerts);
        if (typeof p.serviceAlerts === 'boolean') setServiceAlerts(p.serviceAlerts);
        if (typeof p.tapLocationOnly === 'boolean') setTapLocationOnly(p.tapLocationOnly);
      }
    } catch {
      // Ignore private browsing restrictions
    }

    return () => window.removeEventListener(AUTH_CHANGE_EVENT, syncUser);
  }, []);

  function savePrefs(next: { delayAlerts: boolean; serviceAlerts: boolean; tapLocationOnly: boolean }) {
    setDelayAlerts(next.delayAlerts);
    setServiceAlerts(next.serviceAlerts);
    setTapLocationOnly(next.tapLocationOnly);
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function handleSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const updated = updateUserProfile({
      name: editName.trim() || user?.name || 'Traveler',
      email: editEmail.trim(),
      mobile: editMobile.replace(/\D/g, ''),
    });
    if (updated) {
      setUser(updated);
      setEditingProfile(false);
      setNotice('Profile updated.');
    }
  }

  function handleSaveCommute(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanFrom = commute.from.trim();
    const cleanTo = commute.to.trim();
    let nextHref = '/metro';
    if (commute.mode === 'Metro') {
      if (cleanFrom && cleanTo) {
        const combined = `${cleanFrom} ${cleanTo} ${commute.networkLabel}`.toLowerCase();
        const netId = /(kochi|aluva|edapally|vyttila|pettah|kaloor|ernakulam)/.test(combined)
          ? 'kochi'
          : /(ncrtc|rrts|sahibabad|modinagar|ghaziabad|duhai)/.test(combined)
            ? 'ncrtc'
            : 'delhi';
        nextHref = `/metro/${netId}/route?from=${encodeURIComponent(cleanFrom)}&to=${encodeURIComponent(cleanTo)}`;
      } else {
        nextHref = '/metro';
      }
    } else if (commute.mode === 'Train') {
      if (/^\d{5}$/.test(cleanFrom)) {
        nextHref = `/rail?train=${cleanFrom}`;
      } else if (/^\d{5}$/.test(cleanTo)) {
        nextHref = `/rail?train=${cleanTo}`;
      } else if (cleanFrom && cleanTo) {
        nextHref = `/rail?from=${encodeURIComponent(cleanFrom)}&to=${encodeURIComponent(cleanTo)}`;
      } else {
        nextHref = '/rail';
      }
    } else {
      nextHref =
        cleanFrom && cleanTo
          ? `/buses?from=${encodeURIComponent(cleanFrom)}&to=${encodeURIComponent(cleanTo)}`
          : '/buses';
    }
    const next: PinnedCommute = { ...commute, from: cleanFrom, to: cleanTo, href: nextHref };
    setCommute(next);
    setEditingCommute(false);
    try {
      window.localStorage.setItem(COMMUTE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setNotice('Pinned daily commute updated.');
  }

  function handleAddTraveller(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanName = travName.trim();
    const ageNum = Number(travAge) || 0;
    if (!cleanName || ageNum <= 0) return;
    const next: CoTraveller[] = [
      { id: `tr_${Date.now()}`, name: cleanName, age: ageNum, relation: travRel, seatPref: travPref },
      ...travellers,
    ];
    setTravellers(next);
    setTravName('');
    setTravAge('');
    try {
      window.localStorage.setItem(COTRAVELLERS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setNotice(`Added ${cleanName} to your Co-Travellers list.`);
  }

  function removeTraveller(id: string) {
    const next = travellers.filter((t) => t.id !== id);
    setTravellers(next);
    try {
      window.localStorage.setItem(COTRAVELLERS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function handleAddBooking(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!bkTitle.trim() || !bkRef.trim()) return;
    const next: BookingReference[] = [
      {
        id: `bk_${Date.now()}`,
        type: bkType,
        title: bkTitle.trim(),
        refCode: bkRef.trim().toUpperCase(),
        travelDate: bkDate || new Date().toISOString().slice(0, 10),
        partner: bkPartner.trim() || 'Partner Booking',
      },
      ...bookings,
    ];
    setBookings(next);
    setBkTitle('');
    setBkRef('');
    setBkPartner('');
    try {
      window.localStorage.setItem(BOOKINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setNotice('Saved booking reference to your Trip Vault.');
  }

  function removeBooking(id: string) {
    const next = bookings.filter((b) => b.id !== id);
    setBookings(next);
    try {
      window.localStorage.setItem(BOOKINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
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
      profile: user,
      commute,
      preferences: { delayAlerts, serviceAlerts, tapLocationOnly },
      savedTrips,
      bookings,
      travellers,
      hotelShortlist,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'easytracknow-account-data.json';
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Downloaded your EasyTrackNow profile, trips, travellers, and preferences as JSON.');
  }

  function handleClearDeviceData() {
    setSavedTrips([]);
    setHotelShortlist([]);
    setTravellers([]);
    setBookings([]);
    try {
      window.localStorage.removeItem(TRIPS_KEY);
      window.localStorage.removeItem(HOTELS_KEY);
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
      window.localStorage.removeItem(COTRAVELLERS_KEY);
      window.localStorage.removeItem(BOOKINGS_KEY);
    } catch {
      // ignore
    }
    setNotice('Cleared all saved trips, bookings, travellers, and hotel shortlists from this device.');
  }

  const initials = user
    ? user.name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('')
    : 'ET';

  const activityScore = savedTrips.length + bookings.length + travellers.length + hotelShortlist.length;
  const tierLabel = activityScore >= 6 ? 'Frequent Explorer' : activityScore >= 2 ? 'Active Commuter' : 'Explorer';

  const TABS: { id: DashTab; label: string; hi: string }[] = [
    { id: 'overview', label: 'Overview', hi: 'ओवरव्यू' },
    { id: 'trips', label: `My Trips (${savedTrips.length + bookings.length})`, hi: `मेरी ट्रिप्स (${savedTrips.length + bookings.length})` },
    { id: 'saved', label: `Saved Places (${hotelShortlist.length})`, hi: `सेव्ड जगहें (${hotelShortlist.length})` },
    { id: 'travellers', label: `Co-Travellers (${travellers.length})`, hi: `सह-यात्री (${travellers.length})` },
    { id: 'privacy', label: 'Alerts & Privacy', hi: 'अलर्ट और प्राइवेसी' },
  ];

  return (
    <div className="etn-dash-shell">
      {/* Apple-Grade Profile Hero Header (Booking.com / MakeMyTrip / Airbnb style) */}
      <section className="etn-dash-hero">
        <div className="etn-dash-hero-top">
          <div className="etn-dash-identity">
            <div className="etn-dash-avatar" aria-hidden="true">
              {initials}
            </div>
            <div>
              <div className="etn-dash-badges">
                <span className="etn-dash-tier">{tierLabel}</span>
                {user ? (
                  <span className="etn-dash-verified">
                    Verified via {user.provider === 'google' ? 'Google / Gmail' : user.provider === 'mobile' ? 'Mobile OTP' : 'Email OTP'}
                  </span>
                ) : (
                  <span className="etn-dash-guest-pill">Guest Mode</span>
                )}
              </div>
              <h1 className="etn-dash-name">
                {user
                  ? lang === 'hi'
                    ? `नमस्ते, ${user.name}`
                    : `Welcome back, ${user.name}`
                  : lang === 'hi'
                    ? 'आपका EasyTrackNow ट्रैवल डैशबोर्ड'
                    : 'Your EasyTrackNow Travel Hub'}
              </h1>
              <p className="etn-dash-contact">
                {user ? (
                  <>
                    {user.email || ''}
                    {user.email && user.mobile ? ' · ' : ''}
                    {user.mobile ? `${user.countryCode} ${user.mobile}` : ''}
                  </>
                ) : lang === 'hi' ? (
                  'मोबाइल, ईमेल या Gmail से साइन इन करके अपने ट्रिप्स और डेली मेट्रो कम्यूट को सिंक करें।'
                ) : (
                  'Sign in with Mobile, Email, or Gmail to sync trips, PNR references, and daily metro routes.'
                )}
              </p>
            </div>
          </div>

          <div className="etn-dash-hero-actions">
            {user ? (
              <>
                <button
                  type="button"
                  className="etn-map-ctrl-btn"
                  onClick={() => setEditingProfile((v) => !v)}
                >
                  {editingProfile ? 'Cancel' : 'Edit Profile'}
                </button>
                <button
                  type="button"
                  className="etn-btn-sm etn-btn-sm--warn"
                  onClick={() => {
                    logoutUser();
                    setNotice('You have signed out cleanly.');
                  }}
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="etn-btn-primary"
                  onClick={() => openAuthModal('login')}
                >
                  {lang === 'hi' ? 'साइन इन करें' : 'Sign In'}
                </button>
                <button
                  type="button"
                  className="etn-map-ctrl-btn"
                  onClick={() => openAuthModal('signup')}
                >
                  {lang === 'hi' ? 'नया खाता बनाएँ' : 'Create Account'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Inline Profile Editor */}
        {user && editingProfile && (
          <form className="etn-dash-inline-edit" onSubmit={handleSaveProfile}>
            <input
              type="text"
              className="etn-input"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Full Name"
              required
            />
            <input
              type="email"
              className="etn-input"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              placeholder="Email / Gmail"
            />
            <input
              type="tel"
              className="etn-input"
              value={editMobile}
              onChange={(e) => setEditMobile(e.target.value)}
              placeholder="Mobile Number"
            />
            <button type="submit" className="etn-btn-primary">
              Save Profile
            </button>
          </form>
        )}

        {/* 4 Clean Summary Tiles */}
        <div className="etn-dash-stats">
          <div className="etn-dash-stat">
            <span>Saved Trips</span>
            <strong>{savedTrips.length}</strong>
          </div>
          <div className="etn-dash-stat">
            <span>Booking Vault</span>
            <strong>{bookings.length}</strong>
          </div>
          <div className="etn-dash-stat">
            <span>Co-Travellers</span>
            <strong>{travellers.length}</strong>
          </div>
          <div className="etn-dash-stat">
            <span>Shortlisted Stays</span>
            <strong>{hotelShortlist.length}</strong>
          </div>
        </div>
      </section>

      {notice && <div className="etn-inline-notice">{notice}</div>}

      {/* Tab Navigation Bar */}
      <div className="etn-dash-tabs" role="tablist" aria-label="Account dashboard sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            className={`etn-dash-tab ${activeTab === t.id ? 'etn-dash-tab--active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {lang === 'hi' ? t.hi : t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW & PINNED COMMUTE */}
      {activeTab === 'overview' && (
        <div className="etn-split-workspace">
          <div className="etn-stack-col">
            <section className="etn-panel-card">
              <div className="etn-panel-head">
                <div>
                  <h2>Pinned Daily Commute</h2>
                  <p>1-tap jump to your everyday metro, train, or bus corridor (Citymapper / Trainline style).</p>
                </div>
                <button
                  type="button"
                  className="etn-map-ctrl-btn"
                  onClick={() => setEditingCommute((v) => !v)}
                >
                  {editingCommute ? 'Cancel' : 'Edit'}
                </button>
              </div>

              {editingCommute ? (
                <form className="etn-auth-form" onSubmit={handleSaveCommute}>
                  <select
                    className="etn-input"
                    value={commute.mode}
                    onChange={(e) => setCommute({ ...commute, mode: e.target.value as PinnedCommute['mode'] })}
                  >
                    <option value="Metro">Metro</option>
                    <option value="Train">Train</option>
                    <option value="Bus">Bus</option>
                  </select>
                  <div className="etn-phone-row">
                    <input
                      type="text"
                      className="etn-input"
                      value={commute.from}
                      onChange={(e) => setCommute({ ...commute, from: e.target.value })}
                      placeholder="From Station"
                      required
                    />
                    <input
                      type="text"
                      className="etn-input"
                      value={commute.to}
                      onChange={(e) => setCommute({ ...commute, to: e.target.value })}
                      placeholder="To Station"
                      required
                    />
                  </div>
                  <input
                    type="text"
                    className="etn-input"
                    value={commute.networkLabel}
                    onChange={(e) => setCommute({ ...commute, networkLabel: e.target.value })}
                    placeholder="Corridor label (e.g. Delhi Metro · Pink Line)"
                  />
                  <button type="submit" className="etn-btn-primary">
                    Save Daily Commute
                  </button>
                </form>
              ) : (
                <div className="etn-commute-card">
                  <div>
                    <span className="etn-dash-tier">{commute.mode}</span>
                    <strong className="etn-commute-route">
                      {commute.from} → {commute.to}
                    </strong>
                    <span className="etn-saved-trip-meta">{commute.networkLabel}</span>
                  </div>
                  <Link href={commute.href} className="etn-btn-primary" style={{ textDecoration: 'none' }}>
                    Track Now →
                  </Link>
                </div>
              )}
            </section>

            <section className="etn-panel-card">
              <div className="etn-panel-head">
                <div>
                  <h2>Quick Travel Shortcuts</h2>
                  <p>Jump straight into planning, live tracking, or partner booking.</p>
                </div>
              </div>
              <div className="etn-dash-quick-grid">
                <Link href="/trip-planner" className="etn-dash-quick-tile">
                  <strong>Trip Planner</strong>
                  <span>Build day-by-day plan</span>
                </Link>
                <Link href="/rail" className="etn-dash-quick-tile">
                  <strong>Live Trains</strong>
                  <span>Running status &amp; fog radar</span>
                </Link>
                <Link href="/metro" className="etn-dash-quick-tile">
                  <strong>Metro Map</strong>
                  <span>Streets &amp; color lines</span>
                </Link>
                <Link href="/buses" className="etn-dash-quick-tile">
                  <strong>Near Me Buses</strong>
                  <span>Official city bus hubs</span>
                </Link>
                <Link href="/flights" className="etn-dash-quick-tile">
                  <strong>Flights</strong>
                  <span>Compare verified partners</span>
                </Link>
                <Link href="/hotels" className="etn-dash-quick-tile">
                  <strong>Hotels &amp; Stays</strong>
                  <span>Shortlist &amp; checklist</span>
                </Link>
              </div>
            </section>
          </div>

          <div className="etn-stack-col">
            <section className="etn-panel-card">
              <div className="etn-panel-head">
                <div>
                  <h2>Upcoming Trips &amp; Confirmations</h2>
                  <p>Your latest itineraries and saved PNR / booking references.</p>
                </div>
                <button type="button" className="etn-section-link" onClick={() => setActiveTab('trips')} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                  View All →
                </button>
              </div>
              {savedTrips.length === 0 && bookings.length === 0 ? (
                <p className="etn-empty-trips">
                  No trips saved yet. Create a trip in Trip Planner or store a Flight/Train/Hotel reference in My Trips.
                </p>
              ) : (
                <ul className="etn-saved-trips-list">
                  {bookings.slice(0, 2).map((b) => (
                    <li key={b.id} className="etn-saved-trip-row">
                      <div>
                        <strong>
                          [{b.type}] {b.title}
                        </strong>
                        <div className="etn-saved-trip-meta">
                          Ref: {b.refCode} · {b.travelDate} · {b.partner}
                        </div>
                      </div>
                    </li>
                  ))}
                  {savedTrips.slice(0, 2).map((trip) => (
                    <li key={trip.id} className="etn-saved-trip-row">
                      <div>
                        <strong>
                          {trip.from} → {trip.to}
                        </strong>
                        <div className="etn-saved-trip-meta">
                          {trip.days} days · {trip.guests} travelers
                        </div>
                      </div>
                      <Link
                        href={`/trip-planner?from=${encodeURIComponent(trip.from)}&to=${encodeURIComponent(trip.to)}&guests=${trip.guests}`}
                        className="etn-btn-sm etn-btn-sm--link"
                      >
                        Open
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: MY TRIPS & BOOKING VAULT (TripIt / MakeMyTrip / Skyscanner style) */}
      {activeTab === 'trips' && (
        <div className="etn-split-workspace">
          <div className="etn-stack-col">
            <section className="etn-panel-card">
              <div className="etn-panel-head">
                <div>
                  <h2>Saved Trip Plans ({savedTrips.length})</h2>
                  <p>Itineraries created in EasyTrackNow Trip Planner.</p>
                </div>
                <Link href="/trip-planner" className="etn-section-link">
                  + New Trip
                </Link>
              </div>

              {savedTrips.length === 0 ? (
                <p className="etn-empty-trips">No saved trips yet. Build one in Trip Planner.</p>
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
          </div>

          <div className="etn-stack-col">
            <section className="etn-panel-card">
              <div className="etn-panel-head">
                <div>
                  <h2>Booking Reference Vault ({bookings.length})</h2>
                  <p>Keep Flight PNRs, Train tickets, and Hotel confirmations organized in one place.</p>
                </div>
              </div>
              <form className="etn-auth-form" onSubmit={handleAddBooking} style={{ marginBottom: '0.9rem' }}>
                <div className="etn-phone-row">
                  <select
                    className="etn-input etn-cc-select"
                    value={bkType}
                    onChange={(e) => setBkType(e.target.value as BookingReference['type'])}
                  >
                    <option value="Train">Train</option>
                    <option value="Flight">Flight</option>
                    <option value="Hotel">Hotel</option>
                    <option value="Bus">Bus</option>
                  </select>
                  <input
                    type="text"
                    className="etn-input"
                    value={bkTitle}
                    onChange={(e) => setBkTitle(e.target.value)}
                    placeholder="e.g. NDLS → Goa (IndiGo 6E-204)"
                    required
                  />
                </div>
                <div className="etn-phone-row">
                  <input
                    type="text"
                    className="etn-input"
                    value={bkRef}
                    onChange={(e) => setBkRef(e.target.value)}
                    placeholder="PNR / Booking ID"
                    required
                  />
                  <input
                    type="date"
                    className="etn-input"
                    value={bkDate}
                    onChange={(e) => setBkDate(e.target.value)}
                  />
                </div>
                <input
                  type="text"
                  className="etn-input"
                  value={bkPartner}
                  onChange={(e) => setBkPartner(e.target.value)}
                  placeholder="Partner (e.g. IRCTC, MakeMyTrip, Booking.com)"
                />
                <button type="submit" className="etn-btn-primary">
                  + Save Booking Reference
                </button>
              </form>

              {bookings.length > 0 && (
                <ul className="etn-saved-trips-list">
                  {bookings.map((b) => (
                    <li key={b.id} className="etn-saved-trip-row">
                      <div>
                        <strong>
                          [{b.type}] {b.title}
                        </strong>
                        <div className="etn-saved-trip-meta">
                          Ref: {b.refCode} · {b.travelDate} · {b.partner}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="etn-btn-sm etn-btn-sm--warn"
                        onClick={() => removeBooking(b.id)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: SAVED PLACES & TRANSIT ROUTES */}
      {activeTab === 'saved' && (
        <div className="etn-split-workspace">
          <div className="etn-stack-col">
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
                <p className="etn-empty-trips">No hotel cities shortlisted yet.</p>
              ) : (
                <ul className="etn-saved-trips-list">
                  {hotelShortlist.map((city) => (
                    <li key={city} className="etn-saved-trip-row">
                      <strong>{city}</strong>
                      <div className="etn-saved-trip-btns">
                        <Link href={`/hotels?to=${encodeURIComponent(city)}`} className="etn-btn-sm etn-btn-sm--link">
                          View Stays
                        </Link>
                        <button type="button" className="etn-btn-sm etn-btn-sm--warn" onClick={() => removeHotel(city)}>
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
                  <h2>Saved Transit Corridors</h2>
                  <p>Popular metro and rail links ready for 1-tap tracking.</p>
                </div>
              </div>
              <ul className="etn-result-list">
                <li>
                  <Link href="/metro/delhi/route?from=50&to=8" className="etn-result-link">
                    <strong>Rajiv Chowk → Kashmere Gate</strong>
                    <span>Delhi Metro · Yellow Line · Direct route</span>
                  </Link>
                </li>
                <li>
                  <Link href="/metro/kochi/route?from=ALVA&to=MGRD" className="etn-result-link">
                    <strong>Aluva → M. G. Road</strong>
                    <span>Kochi Metro · Line 1 · Direct route</span>
                  </Link>
                </li>
                <li>
                  <Link href="/rail?train=12951" className="etn-result-link">
                    <strong>12951 — Mumbai Rajdhani Express</strong>
                    <span>Mumbai Central → New Delhi · Live tracking</span>
                  </Link>
                </li>
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: CO-TRAVELLERS MASTER LIST (MakeMyTrip / IRCTC / ixigo style) */}
      {activeTab === 'travellers' && (
        <div className="etn-split-workspace">
          <div className="etn-stack-col">
            <section className="etn-panel-card">
              <div className="etn-panel-head">
                <div>
                  <h2>Add Co-Traveller</h2>
                  <p>Save family &amp; friends with seat/berth preferences for faster booking.</p>
                </div>
              </div>
              <form className="etn-auth-form" onSubmit={handleAddTraveller}>
                <input
                  type="text"
                  className="etn-input"
                  value={travName}
                  onChange={(e) => setTravName(e.target.value)}
                  placeholder="Full Name (as on Govt ID)"
                  required
                />
                <div className="etn-phone-row">
                  <input
                    type="number"
                    min={1}
                    max={110}
                    className="etn-input"
                    value={travAge}
                    onChange={(e) => setTravAge(e.target.value)}
                    placeholder="Age"
                    required
                  />
                  <select className="etn-input" value={travRel} onChange={(e) => setTravRel(e.target.value)}>
                    <option value="Family">Family</option>
                    <option value="Spouse">Spouse</option>
                    <option value="Friend">Friend</option>
                    <option value="Colleague">Colleague</option>
                  </select>
                </div>
                <select
                  className="etn-input"
                  value={travPref}
                  onChange={(e) => setTravPref(e.target.value as CoTraveller['seatPref'])}
                >
                  <option value="Lower Berth">Lower Berth</option>
                  <option value="Window">Window Seat</option>
                  <option value="Aisle">Aisle Seat</option>
                  <option value="No Preference">No Preference</option>
                </select>
                <button type="submit" className="etn-btn-primary">
                  + Save Co-Traveller
                </button>
              </form>
            </section>
          </div>

          <div className="etn-stack-col">
            <section className="etn-panel-card">
              <div className="etn-panel-head">
                <div>
                  <h2>Saved Passenger Master List ({travellers.length})</h2>
                  <p>Stored privately on your device — never shared without consent.</p>
                </div>
              </div>
              {travellers.length === 0 ? (
                <p className="etn-empty-trips">No co-travellers saved yet. Add frequent travel companions on the left.</p>
              ) : (
                <ul className="etn-saved-trips-list">
                  {travellers.map((t) => (
                    <li key={t.id} className="etn-saved-trip-row">
                      <div>
                        <strong>{t.name}</strong>
                        <div className="etn-saved-trip-meta">
                          {t.age} yrs · {t.relation} · Pref: {t.seatPref}
                        </div>
                      </div>
                      <button type="button" className="etn-btn-sm etn-btn-sm--warn" onClick={() => removeTraveller(t.id)}>
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 5: ALERTS & PRIVACY (DPDP / Airbnb / Booking.com style) */}
      {activeTab === 'privacy' && (
        <div className="etn-split-workspace">
          <div className="etn-stack-col">
            <section className="etn-panel-card">
              <div className="etn-panel-head">
                <div>
                  <h2>Trip Alerts &amp; Preferences</h2>
                  <p>Control train delay alerts, metro notices, and GPS permissions anytime.</p>
                </div>
              </div>
              <div className="etn-toggle-list">
                <label className="etn-toggle-row">
                  <span>
                    <strong>Train Delay &amp; Platform Alerts</strong>
                    <small>Notify when a watched train is delayed or changes platform</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={delayAlerts}
                    onChange={(e) => savePrefs({ delayAlerts: e.target.checked, serviceAlerts, tapLocationOnly })}
                  />
                </label>
                <label className="etn-toggle-row">
                  <span>
                    <strong>Metro &amp; Bus Service Notices</strong>
                    <small>Important corridor disruptions and schedule updates</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={serviceAlerts}
                    onChange={(e) => savePrefs({ delayAlerts, serviceAlerts: e.target.checked, tapLocationOnly })}
                  />
                </label>
                <label className="etn-toggle-row">
                  <span>
                    <strong>1-Tap GPS Only (Privacy Shield)</strong>
                    <small>Never track location in background; only when you tap Near Me</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={tapLocationOnly}
                    onChange={(e) => savePrefs({ delayAlerts, serviceAlerts, tapLocationOnly: e.target.checked })}
                  />
                </label>
              </div>
            </section>
          </div>

          <div className="etn-stack-col">
            <section className="etn-panel-card">
              <div className="etn-panel-head">
                <div>
                  <h2>DPDP Privacy &amp; Cloud Sync Control</h2>
                  <p>
                    {user?.cloudSynced
                      ? 'Cloud-synced account active. Sync, export, or erase your data anytime.'
                      : 'Local Device Preview mode. Export or wipe your EasyTrackNow data in one click.'}
                  </p>
                </div>
              </div>
              <div className="etn-saved-trip-btns" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                {user?.cloudSynced && (
                  <button
                    type="button"
                    className="etn-btn-primary"
                    onClick={async () => {
                      const res = await pushCloudVault({
                        commute,
                        savedTrips,
                        hotelShortlist,
                        travellers,
                        bookings,
                        prefs: { delayAlerts, serviceAlerts, tapLocationOnly },
                      });
                      setNotice(
                        res.ok
                          ? 'Synced saved trips, commute, and travellers to EasyTrackNow Cloud.'
                          : 'Cloud sync unavailable right now — your data remains safe on this device.',
                      );
                    }}
                  >
                    Sync to Cloud Now
                  </button>
                )}
                <button type="button" className="etn-btn-primary" onClick={handleDownloadDeviceData}>
                  Download My Data (JSON)
                </button>
                <button type="button" className="etn-btn-sm etn-btn-sm--warn" onClick={handleClearDeviceData}>
                  Clear Device Data
                </button>
                {user?.cloudSynced && (
                  <button
                    type="button"
                    className="etn-btn-sm etn-btn-sm--warn"
                    onClick={async () => {
                      const res = await deleteCloudAccount();
                      if (res.ok) {
                        handleClearDeviceData();
                        setNotice('Cloud account and local data permanently erased (DPDP).');
                      } else {
                        setNotice('Could not reach Cloud API to erase account. Please retry.');
                      }
                    }}
                  >
                    Delete Cloud Account (DPDP)
                  </button>
                )}
                {user && (
                  <button
                    type="button"
                    className="etn-btn-sm etn-btn-sm--warn"
                    onClick={async () => {
                      await signOutCloud();
                      setNotice('Signed out cleanly.');
                    }}
                  >
                    Logout Account
                  </button>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
