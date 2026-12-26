'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

interface QuickJumpItem {
  id: string;
  label: string;
  sub: string;
  category: 'Pages' | 'Metro' | 'Trains' | 'Trips';
  href: string;
  keywords: string;
}

const JUMP_ITEMS: readonly QuickJumpItem[] = [
  { id: 'home', label: 'Explore Home', sub: 'Search Flights, Trains, Metro & Hotels', category: 'Pages', href: '/', keywords: 'home explore search' },
  { id: 'planner', label: 'Smart Trip Planner', sub: 'Day-by-day itineraries & verified partners', category: 'Pages', href: '/trip-planner', keywords: 'trip planner itinerary vacation' },
  { id: 'metro', label: 'City Metro & Interactive Map', sub: 'Delhi Metro, Kochi Metro & Namo Bharat RRTS', category: 'Pages', href: '/metro', keywords: 'metro map delhi kochi rrts' },
  { id: 'rail', label: 'Indian Railways & Live Train Status', sub: 'Track any 5-digit train & stop timeline', category: 'Pages', href: '/rail', keywords: 'trains railway irctc live status' },
  { id: 'flights', label: 'Global Flights', sub: 'Domestic & international fares + airport metro', category: 'Pages', href: '/flights', keywords: 'flights airport airfare' },
  { id: 'buses', label: 'City & Intercity Buses', sub: 'Official city buses & AC sleeper coaches', category: 'Pages', href: '/buses', keywords: 'bus dtc volvo sleeper rtc' },
  { id: 'hotels', label: 'Hotels & Stays', sub: 'Verified resorts, city hotels & apartments', category: 'Pages', href: '/hotels', keywords: 'hotels resorts stays rooms' },
  { id: 'vacations', label: 'Vacation Packages', sub: 'Curated weekend getaways & holidays', category: 'Pages', href: '/vacations', keywords: 'vacations holidays packages' },
  { id: 'live', label: 'Live Corridor Radar', sub: 'Honest GPS vs timetable trust monitor', category: 'Pages', href: '/live', keywords: 'live map radar gps' },
  { id: 'account', label: 'My Account & Booking Vault', sub: 'Saved trips, pinned commute & co-travellers', category: 'Pages', href: '/account', keywords: 'account profile vault saved trips' },
  { id: 'metro-igi', label: 'New Delhi → IGI Airport (T3)', sub: 'Delhi Metro · Airport Express Line', category: 'Metro', href: '/metro/delhi/route?from=49&to=154', keywords: 'delhi airport igi t3 metro' },
  { id: 'metro-rc', label: 'Rajiv Chowk → Kashmere Gate', sub: 'Delhi Metro · Yellow Line', category: 'Metro', href: '/metro/delhi/route?from=rajiv-chowk&to=kashmere-gate', keywords: 'rajiv chowk kashmere gate yellow line' },
  { id: 'metro-kochi', label: 'Aluva → M. G. Road', sub: 'Kochi Metro · Line 1', category: 'Metro', href: '/metro/kochi/route?from=ALVA&to=MGRD', keywords: 'kochi aluva mg road metro' },
  { id: 'rail-12951', label: '12951 Mumbai Rajdhani Express', sub: 'MMCT → NDLS · Live status & timeline', category: 'Trains', href: '/rail?train=12951', keywords: '12951 mumbai rajdhani train' },
  { id: 'rail-12301', label: '12301 Howrah Rajdhani Express', sub: 'HWH → NDLS · Live status & timeline', category: 'Trains', href: '/rail?train=12301', keywords: '12301 howrah rajdhani train' },
  { id: 'trip-goa', label: 'Delhi → Goa 4-Day Trip', sub: 'Flights + Hotels + Checklist', category: 'Trips', href: '/trip-planner?from=Delhi&to=Goa&tab=flights', keywords: 'delhi goa trip beach' },
  { id: 'trip-jaipur', label: 'Delhi → Jaipur Weekend', sub: 'Train, Bus & Heritage Stays', category: 'Trips', href: '/trip-planner?from=Delhi&to=Jaipur&tab=trains', keywords: 'delhi jaipur weekend heritage' },
];

export const QUICK_JUMP_EVENT = 'etn-open-quick-jump';

export function openQuickJump() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(QUICK_JUMP_EVENT));
  }
}

export function QuickJumpModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onOpen = () => {
      setOpen(true);
      setQuery('');
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
        setQuery('');
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener(QUICK_JUMP_EVENT, onOpen);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener(QUICK_JUMP_EVENT, onOpen);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const trimmed = query.trim();
  const isFiveDigitTrain = /^\d{5}$/.test(trimmed);
  const isTenDigitPnr = /^\d{10}$/.test(trimmed);

  const results = useMemo(() => {
    if (!trimmed) return JUMP_ITEMS.slice(0, 8);
    const q = trimmed.toLowerCase();
    return JUMP_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.sub.toLowerCase().includes(q) ||
        item.keywords.includes(q),
    ).slice(0, 8);
  }, [trimmed]);

  function navigateTo(href: string) {
    setOpen(false);
    setQuery('');
    router.push(href);
  }

  if (!open) return null;

  return (
    <div
      className="etn-qjump-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Search & Jump"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="etn-qjump-dialog">
        <div className="etn-qjump-input-wrap">
          <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="9" cy="9" r="6" />
            <path d="M13.5 13.5L17.5 17.5" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (isTenDigitPnr) {
                  navigateTo(`/rail?pnr=${trimmed}`);
                } else if (isFiveDigitTrain) {
                  navigateTo(`/rail?train=${trimmed}`);
                } else if (results[0]) {
                  navigateTo(results[0].href);
                } else if (trimmed) {
                  navigateTo(`/trip-planner?to=${encodeURIComponent(trimmed)}`);
                }
              }
            }}
            placeholder="Jump to Metro, 5-digit Train #, 10-digit PNR, Hotels, or Flights..."
            aria-label="Quick search across EasyTrackNow"
          />
          <button type="button" className="etn-qjump-esc" onClick={() => setOpen(false)}>
            Esc
          </button>
        </div>

        <ul className="etn-qjump-list" role="listbox">
          {isTenDigitPnr && (
            <li>
              <button
                type="button"
                className="etn-qjump-item etn-qjump-item--direct"
                onClick={() => navigateTo(`/rail?pnr=${trimmed}`)}
              >
                <div>
                  <strong>Check PNR {trimmed} Status</strong>
                  <span>Open 10-digit Indian Railways PNR check &amp; 139 SMS</span>
                </div>
                <span className="etn-qjump-cat">Direct PNR</span>
              </button>
            </li>
          )}
          {isFiveDigitTrain && (
            <li>
              <button
                type="button"
                className="etn-qjump-item etn-qjump-item--direct"
                onClick={() => navigateTo(`/rail?train=${trimmed}`)}
              >
                <div>
                  <strong>Track Train {trimmed} Live</strong>
                  <span>Open Indian Railways live status &amp; stop timeline</span>
                </div>
                <span className="etn-qjump-cat">Direct Train</span>
              </button>
            </li>
          )}
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="etn-qjump-item"
                onClick={() => navigateTo(item.href)}
              >
                <div>
                  <strong>{item.label}</strong>
                  <span>{item.sub}</span>
                </div>
                <span className="etn-qjump-cat">{item.category}</span>
              </button>
            </li>
          ))}
          {!isFiveDigitTrain && !isTenDigitPnr && results.length === 0 && (
            <li className="etn-qjump-empty">
              No direct match — press Esc or search &ldquo;{trimmed}&rdquo; in{' '}
              <button
                type="button"
                className="etn-qjump-inline-link"
                onClick={() => navigateTo(`/trip-planner?to=${encodeURIComponent(trimmed)}`)}
              >
                Trip Planner →
              </button>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
