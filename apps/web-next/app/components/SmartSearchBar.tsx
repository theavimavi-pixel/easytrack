'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { HomeCommuteWidget } from './HomeCommuteWidget';

interface RecentSearchItem {
  label: string;
  href: string;
}

interface SuggestionOption {
  value: string;
  sub: string;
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
  fromPlaceholder: string;
  toPlaceholder: string;
  trackPlaceholder: string;
  isStay?: boolean;
}> = [
  {
    id: 'trip-planner',
    label: 'All-in-One',
    fromPlaceholder: 'From city (e.g. Delhi)',
    toPlaceholder: 'To destination (e.g. Jaipur)',
    trackPlaceholder: 'Enter Train #, 10-digit PNR, or Flight #...',
  },
  {
    id: 'trains',
    label: 'Trains',
    fromPlaceholder: 'From station (e.g. NDLS)',
    toPlaceholder: 'To station (e.g. MMCT)',
    trackPlaceholder: 'Enter 5-digit Train # or 10-digit PNR...',
  },
  {
    id: 'metro',
    label: 'Metro',
    fromPlaceholder: 'From station (e.g. Rajiv Chowk)',
    toPlaceholder: 'To station (e.g. Kashmere Gate)',
    trackPlaceholder: 'Search Delhi, Kochi or RRTS station...',
  },
  {
    id: 'buses',
    label: 'Buses',
    fromPlaceholder: 'From city (e.g. Delhi)',
    toPlaceholder: 'To city (e.g. Jaipur)',
    trackPlaceholder: 'Search city or intercity bus route...',
  },
  {
    id: 'flights',
    label: 'Flights',
    fromPlaceholder: 'From airport (e.g. Delhi)',
    toPlaceholder: 'To destination (e.g. Goa)',
    trackPlaceholder: 'Enter Flight # (e.g. AI 101)...',
  },
  {
    id: 'hotels',
    label: 'Hotels',
    fromPlaceholder: 'City or hotel area',
    toPlaceholder: 'Where are you staying? (e.g. Goa, Jaipur)',
    trackPlaceholder: 'Search city for hotels...',
    isStay: true,
  },
];

interface CompareCorridor {
  id: string;
  from: string;
  to: string;
  trainTime: string;
  flightTime: string;
  busTime: string;
}

const COMPARE_CORRIDORS: readonly CompareCorridor[] = [
  { id: 'del-jai', from: 'Delhi', to: 'Jaipur', trainTime: '~4h 30m', flightTime: '~1h 05m', busTime: '~5h 30m' },
  { id: 'del-goa', from: 'Delhi', to: 'Goa', trainTime: '~26h', flightTime: '~2h 35m', busTime: 'Connecting' },
  { id: 'bom-pnq', from: 'Mumbai', to: 'Pune', trainTime: '~3h 15m', flightTime: '~50m', busTime: '~3h 30m' },
];

const SUGGESTIONS_BY_MODE: Record<TravelVertical, readonly SuggestionOption[]> = {
  flights: [
    { value: 'Delhi', sub: 'DEL · Indira Gandhi Intl' },
    { value: 'Mumbai', sub: 'BOM · Chhatrapati Shivaji' },
    { value: 'Goa', sub: 'GOX / GOI · Mopa & Dabolim' },
    { value: 'Bengaluru', sub: 'BLR · Kempegowda Intl' },
    { value: 'Kochi', sub: 'COK · Cochin Intl' },
    { value: 'Hyderabad', sub: 'HYD · Rajiv Gandhi Intl' },
    { value: 'Chennai', sub: 'MAA · Chennai Intl' },
    { value: 'Kolkata', sub: 'CCU · Netaji Subhas' },
    { value: 'Jaipur', sub: 'JAI · Jaipur Intl' },
    { value: 'Dubai', sub: 'DXB · United Arab Emirates' },
    { value: 'Singapore', sub: 'SIN · Changi Intl' },
    { value: 'London', sub: 'LHR · Heathrow' },
  ],
  trains: [
    { value: 'NDLS', sub: 'New Delhi Railway Station' },
    { value: 'MMCT', sub: 'Mumbai Central' },
    { value: 'KOTA', sub: 'Kota Junction' },
    { value: 'BRC', sub: 'Vadodara Junction' },
    { value: 'HWH', sub: 'Howrah Junction' },
    { value: '12951', sub: 'Mumbai Rajdhani Express' },
    { value: '12301', sub: 'Howrah Rajdhani Express' },
    { value: 'Delhi', sub: 'NDLS / DLI / NZM' },
    { value: 'Mumbai', sub: 'MMCT / CSMT / LTT' },
  ],
  buses: [
    { value: 'Delhi', sub: 'ISBT Kashmere Gate & Anand Vihar' },
    { value: 'Jaipur', sub: 'Sindhi Camp · Rajasthan' },
    { value: 'Mumbai', sub: 'Dadar / Borivali · Maharashtra' },
    { value: 'Pune', sub: 'Shivajinagar / Swargate' },
    { value: 'Bengaluru', sub: 'Majestic / Silk Board' },
    { value: 'Hyderabad', sub: 'MGBS / Miyapur' },
    { value: 'Chennai', sub: 'CMBT / Kilambakkam' },
    { value: 'Kochi', sub: 'Vyttila Mobility Hub' },
    { value: 'Chandigarh', sub: 'ISBT Sector 43' },
    { value: 'Agra', sub: 'ISBT Agra' },
  ],
  metro: [
    { value: 'Rajiv Chowk', sub: 'Delhi Metro · Yellow & Blue Line' },
    { value: 'Kashmere Gate', sub: 'Delhi Metro · Red, Yellow & Violet' },
    { value: 'New Delhi', sub: 'Delhi Metro · Yellow & Airport Express' },
    { value: 'IGI Airport', sub: 'Delhi Metro · Airport Express Line' },
    { value: 'Huda City Centre', sub: 'Delhi Metro · Yellow Line' },
    { value: 'Noida Electronic City', sub: 'Delhi Metro · Blue Line' },
    { value: 'Hauz Khas', sub: 'Delhi Metro · Yellow & Magenta' },
    { value: 'Botanical Garden', sub: 'Delhi Metro · Blue & Magenta' },
    { value: 'Aluva', sub: 'Kochi Metro · Line 1' },
    { value: 'MG Road', sub: 'Kochi Metro · Line 1' },
    { value: 'Edapally', sub: 'Kochi Metro · Line 1' },
    { value: 'Vyttila', sub: 'Kochi Metro · Line 1' },
    { value: 'Sahibabad', sub: 'Namo Bharat RRTS · Delhi–Meerut' },
    { value: 'Modinagar North', sub: 'Namo Bharat RRTS · Delhi–Meerut' },
  ],
  hotels: [
    { value: 'Delhi', sub: 'New Delhi · Connaught Place & Aerocity' },
    { value: 'Goa', sub: 'North & South Goa Resorts' },
    { value: 'Kochi', sub: 'Fort Kochi & Marine Drive' },
    { value: 'Jaipur', sub: 'Heritage Havelis & City Hotels' },
    { value: 'Mumbai', sub: 'Bandra, Juhu & Colaba' },
    { value: 'Bengaluru', sub: 'Indiranagar & MG Road' },
    { value: 'Dubai', sub: 'Downtown & Marina' },
    { value: 'Singapore', sub: 'Marina Bay & Orchard' },
  ],
  vacations: [
    { value: 'Goa', sub: 'Beaches & Weekend Getaways' },
    { value: 'Kerala', sub: 'Backwaters, Munnar & Kochi' },
    { value: 'Dubai', sub: 'International City & Desert' },
    { value: 'Singapore', sub: 'Family & City Holidays' },
    { value: 'Jaipur', sub: 'Royal Rajasthan Heritage' },
    { value: 'Himachal', sub: 'Manali, Shimla & Kasol' },
    { value: 'Andaman', sub: 'Islands & Snorkeling' },
    { value: 'Delhi', sub: 'Golden Triangle Starting Hub' },
  ],
  'trip-planner': [
    { value: 'Delhi', sub: 'DEL / NDLS · Capital Hub' },
    { value: 'Goa', sub: 'Flights, Hotels & Vacations' },
    { value: 'Kochi', sub: 'Airport, Metro & Kerala' },
    { value: 'Mumbai', sub: 'BOM / MMCT · Western Hub' },
    { value: 'Jaipur', sub: 'Heritage & Weekend Trips' },
    { value: 'Bengaluru', sub: 'BLR · South Tech Hub' },
    { value: 'Hyderabad', sub: 'HYD · City & Heritage' },
    { value: 'Dubai', sub: 'DXB · International' },
    { value: 'Singapore', sub: 'SIN · International' },
  ],
  live: [
    { value: '12951', sub: 'Mumbai Rajdhani Express' },
    { value: '12301', sub: 'Howrah Rajdhani Express' },
    { value: 'AI 101', sub: 'Delhi → New York Flight' },
    { value: 'Kochi Metro', sub: 'Line 1 · Aluva to Pettah' },
  ],
};

function VerticalIcon({ id }: { id: TravelVertical }) {
  switch (id) {
    case 'flights':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M18 10.2c0 .6-.5 1.1-1.1 1.2l-4.7.8-3.8 5.3-1.4-.4 1.9-5-3.9.6-1.3 1.8-.9-.3.9-2.8-.9-2.8.9-.3 1.3 1.8 3.9.6-1.9-5 1.4-.4 3.8 5.3 4.7.8c.6.1 1.1.6 1.1 1.2z" />
        </svg>
      );
    case 'trains':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M6.5 2.5h7A2.5 2.5 0 0116 5v7.5A2.5 2.5 0 0113.5 15h-.3l1.5 2.2a.75.75 0 11-1.25.83L12.1 16H7.9l-1.35 2.03a.75.75 0 11-1.25-.83L6.8 15h-.3A2.5 2.5 0 014 12.5V5a2.5 2.5 0 012.5-2.5zm-.8 3v3.5h8.6V5.5H5.7zm1.3 6.2a1 1 0 100 2 1 1 0 000-2zm6 0a1 1 0 100 2 1 1 0 000-2z" />
        </svg>
      );
    case 'buses':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M5 3.5h10A2.5 2.5 0 0117.5 6v8a2 2 0 01-2 2v1a1 1 0 11-2 0v-1h-7v1a1 1 0 11-2 0v-1a2 2 0 01-2-2V6A2.5 2.5 0 015 3.5zm-.8 3V10h11.6V6.5H4.2zm2.3 5.3a1 1 0 100 2 1 1 0 000-2zm7 0a1 1 0 100 2 1 1 0 000-2z" />
        </svg>
      );
    case 'metro':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M7 2.5h6A3 3 0 0116 5.5v7a3 3 0 01-3 3h-.5l1.3 2a.75.75 0 11-1.26.82L11.35 16.5h-2.7l-1.19 1.82a.75.75 0 11-1.26-.82l1.3-2H7a3 3 0 01-3-3v-7a3 3 0 013-3zm-1.2 3.3V9.5h8.4V5.8H5.8zm1.7 5.7a1 1 0 100 2 1 1 0 000-2zm5 0a1 1 0 100 2 1 1 0 000-2z" />
        </svg>
      );
    case 'hotels':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M3.5 4.5A1.5 1.5 0 015 3h5a1.5 1.5 0 011.5 1.5V8H15a1.5 1.5 0 011.5 1.5V16h1a.75.75 0 010 1.5h-15a.75.75 0 010-1.5h1V4.5zm2.5 2v1.5h1.5V6.5H6zm0 3v1.5h1.5V9.5H6zm6.5 1v1.5H14V10.5h-1.5z" />
        </svg>
      );
    case 'vacations':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
          <circle cx="10" cy="10" r="3.6" />
          <path d="M10 1.8a.9.9 0 01.9.9v1.5a.9.9 0 01-1.8 0V2.7a.9.9 0 01.9-.9zm0 13.1a.9.9 0 01.9.9v1.5a.9.9 0 01-1.8 0v-1.5a.9.9 0 01.9-.9zM1.8 10a.9.9 0 01.9-.9h1.5a.9.9 0 010 1.8H2.7a.9.9 0 01-.9-.9zm13.1 0a.9.9 0 01.9-.9h1.5a.9.9 0 010 1.8h-1.5a.9.9 0 01-.9-.9zM4.2 4.2a.9.9 0 011.27 0l1.06 1.06a.9.9 0 11-1.27 1.27L4.2 5.47a.9.9 0 010-1.27zm9.27 9.27a.9.9 0 011.27 0l1.06 1.06a.9.9 0 11-1.27 1.27l-1.06-1.06a.9.9 0 010-1.27zm2.33-9.27a.9.9 0 010 1.27l-1.06 1.06a.9.9 0 11-1.27-1.27l1.06-1.06a.9.9 0 011.27 0zM6.53 13.47a.9.9 0 010 1.27L5.47 15.8a.9.9 0 11-1.27-1.27l1.06-1.06a.9.9 0 011.27 0z" />
        </svg>
      );
    case 'trip-planner':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M2.8 4.9a.9.9 0 01.6-.85l4.1-1.35a.9.9 0 01.56 0l3.88 1.28 3.96-1.3A.9.9 0 0117.1 3.5v11.6a.9.9 0 01-.62.86l-4.2 1.38a.9.9 0 01-.56 0l-3.88-1.28-3.94 1.3A.9.9 0 012.8 16.5V4.9zm5.4-.15v9.8l3.6 1.18V5.93L8.2 4.75z" />
        </svg>
      );
    case 'live':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M10 2a6 6 0 00-6 6c0 4.2 4.8 8.7 5.5 9.3a.8.8 0 001 0C11.2 16.7 16 12.2 16 8a6 6 0 00-6-6zm0 8.2a2.2 2.2 0 110-4.4 2.2 2.2 0 010 4.4z" />
        </svg>
      );
  }
}

export function SmartSearchBar() {
  const router = useRouter();
  const [mode, setMode] = useState<TravelVertical>('trip-planner');
  const [intent, setIntent] = useState<'book' | 'track'>('book');
  const [fromVal, setFromVal] = useState('');
  const [toVal, setToVal] = useState('');
  const [dateVal, setDateVal] = useState('');
  const [guestsVal, setGuestsVal] = useState('1');
  const [trackVal, setTrackVal] = useState('');
  const [activeField, setActiveField] = useState<'from' | 'to' | 'dest' | 'track' | null>(null);
  const [searchHint, setSearchHint] = useState('');
  const [quickPnr, setQuickPnr] = useState('');
  const [quickPnrError, setQuickPnrError] = useState('');
  const [quickFlight, setQuickFlight] = useState('');
  const [quickFlightError, setQuickFlightError] = useState('');
  const [tatkalBadge, setTatkalBadge] = useState<{ label: string; detail: string; isOpen: boolean }>({
    label: 'Tatkal',
    detail: 'AC 10:00 AM · Non-AC 11:00 AM IST',
    isOpen: false,
  });
  const [recentSearches, setRecentSearches] = useState<RecentSearchItem[]>([]);
  const [compareId, setCompareId] = useState<string>(COMPARE_CORRIDORS[0].id);

  const activeMode = VERTICAL_OPTIONS.find((m) => m.id === mode) ?? VERTICAL_OPTIONS[0];
  const isStayMode = Boolean(activeMode.isStay);
  const selectedCorridor = COMPARE_CORRIDORS.find((c) => c.id === compareId) ?? COMPARE_CORRIDORS[0];
  const hasCustomRoute = Boolean(fromVal.trim() && toVal.trim());
  const compareFrom = hasCustomRoute ? fromVal.trim() : selectedCorridor.from;
  const compareTo = hasCustomRoute ? toVal.trim() : selectedCorridor.to;
  const compareQuery = `from=${encodeURIComponent(compareFrom)}&to=${encodeURIComponent(compareTo)}${dateVal ? `&date=${encodeURIComponent(dateVal)}` : ''}`;
  const modeSuggestions = SUGGESTIONS_BY_MODE[mode] ?? SUGGESTIONS_BY_MODE['trip-planner'];
  const nowDate = new Date();
  const todayIso = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;

  function filterSuggestions(query: string): SuggestionOption[] {
    const q = query.trim().toLowerCase();
    if (!q) return modeSuggestions.slice(0, 5);
    return modeSuggestions
      .filter((s) => s.value.toLowerCase().includes(q) || s.sub.toLowerCase().includes(q))
      .slice(0, 6);
  }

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

  useEffect(() => {
    function computeTatkal() {
      try {
        const parts = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).formatToParts(new Date());
        const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
        const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
        const mins = hour * 60 + minute;
        const acStart = 10 * 60;
        const nonAcStart = 11 * 60;
        const peakEnd = 12 * 60;

        if (mins < acStart) {
          const diff = acStart - mins;
          const h = Math.floor(diff / 60);
          const m = diff % 60;
          setTatkalBadge({
            label: 'Tatkal',
            detail: `AC in ${h > 0 ? `${h}h ${m}m` : `${m}m`} · Non-AC 11 AM`,
            isOpen: false,
          });
        } else if (mins < nonAcStart) {
          setTatkalBadge({
            label: 'AC Tatkal OPEN',
            detail: `Live now · Non-AC in ${nonAcStart - mins}m`,
            isOpen: true,
          });
        } else if (mins < peakEnd) {
          setTatkalBadge({
            label: 'Tatkal OPEN',
            detail: 'AC & Non-AC windows live now',
            isOpen: true,
          });
        } else {
          setTatkalBadge({
            label: 'Next Tatkal',
            detail: 'Tomorrow 10 AM (AC) · 11 AM (Non-AC) IST',
            isOpen: false,
          });
        }
      } catch {
        // Keep default static text
      }
    }
    computeTatkal();
    const timer = window.setInterval(computeTatkal, 60000);
    return () => window.clearInterval(timer);
  }, []);

  function handleQuickPnrSubmit(e: FormEvent) {
    e.preventDefault();
    const digits = quickPnr.replace(/\D/g, '');
    if (digits.length !== 10) {
      setQuickPnrError('Enter a valid 10-digit Indian Railways PNR number.');
      return;
    }
    setQuickPnrError('');
    const target = `/rail?pnr=${encodeURIComponent(digits)}`;
    saveRecentSearch(`PNR ${digits}`, target);
    router.push(target);
  }

  function handleQuickFlightSubmit(e: FormEvent) {
    e.preventDefault();
    const clean = quickFlight.trim().toUpperCase().replace(/[^A-Z0-9\s-]/g, '');
    if (clean.length < 3) {
      setQuickFlightError('Enter a flight code (e.g. 6E 2045, AI 101, UK 835).');
      return;
    }
    setQuickFlightError('');
    const url = `https://www.google.com/search?q=${encodeURIComponent(`flight status ${clean}`)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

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

  function clearRecentSearches() {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore unavailable storage
    }
  }

  function handleSwap() {
    setFromVal(toVal);
    setToVal(fromVal);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSearchHint('');
    setActiveField(null);
    const cleanFrom = fromVal.trim();
    const cleanTo = toVal.trim();
    const cleanTrack = trackVal.trim();

    if (intent === 'track') {
      if (!cleanTrack && mode !== 'metro') {
        setSearchHint('Enter a 5-digit train number, 10-digit PNR, flight code, or metro station.');
        return;
      }
      if (/^\d{10}$/.test(cleanTrack)) {
        const href = `/rail?pnr=${cleanTrack}`;
        saveRecentSearch(`PNR ${cleanTrack}`, href);
        router.push(href);
        return;
      }
      if (/^\d{5}$/.test(cleanTrack)) {
        const href = `/rail?train=${cleanTrack}`;
        saveRecentSearch(`Train ${cleanTrack}`, href);
        router.push(href);
        return;
      }
      if (mode === 'trains') {
        const href = cleanTrack ? `/rail?q=${encodeURIComponent(cleanTrack)}` : '/rail';
        if (cleanTrack) saveRecentSearch(`Track ${cleanTrack}`, href);
        router.push(href);
        return;
      }
      if (mode === 'metro') {
        const low = cleanTrack.toLowerCase();
        const netId = /(kochi|aluva|edapally|vyttila|pettah|kaloor|ernakulam)/.test(low)
          ? 'kochi'
          : /(ncrtc|rrts|sahibabad|modinagar|ghaziabad|duhai)/.test(low)
            ? 'ncrtc'
            : 'delhi';
        const href = cleanTrack ? `/metro?network=${netId}` : '/metro';
        if (cleanTrack) saveRecentSearch(`Metro: ${cleanTrack}`, href);
        router.push(href);
        return;
      }
      if (cleanTrack) saveRecentSearch(`Live ${cleanTrack}`, '/live');
      router.push('/live');
      return;
    }

    if (mode === 'metro') {
      if (cleanFrom && cleanTo) {
        const combined = `${cleanFrom} ${cleanTo}`.toLowerCase();
        const isKochi = /(aluva|edapally|vyttila|pettah|kaloor|palarivattom|ernakulam|kalamassery|kadavanthra|thrippunithura)/.test(combined);
        const isNcrtc = /(sahibabad|modinagar|ghaziabad|duhai|guldhar|murad nagar)/.test(combined);
        const netId = isKochi ? 'kochi' : isNcrtc ? 'ncrtc' : 'delhi';
        const href = `/metro/${netId}/route?from=${encodeURIComponent(cleanFrom)}&to=${encodeURIComponent(cleanTo)}`;
        saveRecentSearch(`${cleanFrom} → ${cleanTo} (Metro)`, href);
        router.push(href);
      } else {
        router.push('/metro');
      }
      return;
    }

    if (mode === 'trains') {
      if (/^\d{10}$/.test(cleanFrom)) {
        const href = `/rail?pnr=${cleanFrom}`;
        saveRecentSearch(`PNR ${cleanFrom}`, href);
        router.push(href);
        return;
      }
      if (/^\d{10}$/.test(cleanTo)) {
        const href = `/rail?pnr=${cleanTo}`;
        saveRecentSearch(`PNR ${cleanTo}`, href);
        router.push(href);
        return;
      }
      if (/^\d{5}$/.test(cleanFrom) && !cleanTo) {
        const href = `/rail?train=${cleanFrom}`;
        saveRecentSearch(`Train ${cleanFrom}`, href);
        router.push(href);
        return;
      }
      if (/^\d{5}$/.test(cleanTo) && !cleanFrom) {
        const href = `/rail?train=${cleanTo}`;
        saveRecentSearch(`Train ${cleanTo}`, href);
        router.push(href);
        return;
      }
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

  function renderSuggestions(field: 'from' | 'to' | 'dest' | 'track', value: string, onPick: (val: string) => void) {
    if (activeField !== field) return null;
    const matches = filterSuggestions(value);
    if (matches.length === 0) return null;
    return (
      <ul className="etn-suggest-list" role="listbox" aria-label="Suggestions">
        {matches.map((opt) => (
          <li key={opt.value}>
            <button
              type="button"
              className="etn-suggest-item"
              onMouseDown={(e) => {
                e.preventDefault();
                onPick(opt.value);
                setActiveField(null);
                setSearchHint('');
              }}
            >
              <span>{opt.value}</span>
              <span className="etn-suggest-sub">{opt.sub}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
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
                  setActiveField(null);
                  if (item.id === 'live') {
                    router.push('/live');
                    return;
                  }
                  setMode(item.id);
                  if (item.isStay) setIntent('book');
                }}
              >
                <span className="etn-cmode-icon-wrap" aria-hidden="true">
                  <VerticalIcon id={item.id} />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="etn-intent-toggle" role="group" aria-label="Action type">
          <button
            type="button"
            className={`etn-intent-btn ${intent === 'book' ? 'etn-intent-btn--active' : ''}`}
            onClick={() => { setIntent('book'); setActiveField(null); }}
          >
            Plan &amp; Book
          </button>
          <button
            type="button"
            className={`etn-intent-btn ${intent === 'track' ? 'etn-intent-btn--active' : ''}`}
            onClick={() => { setIntent('track'); setActiveField(null); }}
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
                    autoComplete="off"
                    value={toVal}
                    onFocus={() => setActiveField('dest')}
                    onBlur={() => setTimeout(() => setActiveField((curr) => (curr === 'dest' ? null : curr)), 150)}
                    onChange={(e) => { setToVal(e.target.value); setActiveField('dest'); setSearchHint(''); }}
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
                {renderSuggestions('dest', toVal, setToVal)}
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
            <div className={mode === 'metro' ? 'etn-route-inputs' : 'etn-route-inputs--extended'}>
              <div className="etn-input-box">
                <span className="etn-input-label">From</span>
                <div className="etn-input-field-row">
                  <input
                    type="text"
                    autoComplete="off"
                    value={fromVal}
                    onFocus={() => setActiveField('from')}
                    onBlur={() => setTimeout(() => setActiveField((curr) => (curr === 'from' ? null : curr)), 150)}
                    onChange={(e) => { setFromVal(e.target.value); setActiveField('from'); setSearchHint(''); }}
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
                {renderSuggestions('from', fromVal, setFromVal)}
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
                    autoComplete="off"
                    value={toVal}
                    onFocus={() => setActiveField('to')}
                    onBlur={() => setTimeout(() => setActiveField((curr) => (curr === 'to' ? null : curr)), 150)}
                    onChange={(e) => { setToVal(e.target.value); setActiveField('to'); setSearchHint(''); }}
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
                {renderSuggestions('to', toVal, setToVal)}
              </div>

              {mode !== 'metro' && (
                <>
                  <div className="etn-input-box">
                    <span className="etn-input-label">Date</span>
                    <input
                      type="date"
                      min={todayIso}
                      value={dateVal}
                      onChange={(e) => setDateVal(e.target.value)}
                      aria-label="Departure date"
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
                      <option value="1">1 Adult</option>
                      <option value="2">2 Adults</option>
                      <option value="3">3 Adults</option>
                      <option value="4">4 Adults</option>
                      <option value="6">6 Adults</option>
                    </select>
                  </div>
                </>
              )}

              <button type="submit" className="etn-csearch-cta">
                {mode === 'metro' ? 'Find Route' : mode === 'trip-planner' ? 'Compare & Plan' : 'Search'}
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
                  autoComplete="off"
                  value={trackVal}
                  onFocus={() => setActiveField('track')}
                  onBlur={() => setTimeout(() => setActiveField((curr) => (curr === 'track' ? null : curr)), 150)}
                  onChange={(e) => { setTrackVal(e.target.value); setActiveField('track'); setSearchHint(''); }}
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
              {renderSuggestions('track', trackVal, setTrackVal)}
            </div>
            <button type="submit" className="etn-csearch-cta">
              Track Live
            </button>
          </div>
        )}
        {searchHint && (
          <p className="etn-search-hint" role="status">
            {searchHint}
          </p>
        )}
      </form>

      {mode === 'trains' && (
        <div className="etn-rail-quick-strip" aria-label="Quick Indian Railways tools">
          <form className="etn-rail-quick-pnr" onSubmit={handleQuickPnrSubmit}>
            <span className="etn-compare-badge">PNR Status</span>
            <div className="etn-rail-quick-input-wrap">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={10}
                autoComplete="off"
                value={quickPnr}
                onChange={(e) => {
                  setQuickPnr(e.target.value.replace(/\D/g, '').slice(0, 10));
                  if (quickPnrError) setQuickPnrError('');
                }}
                placeholder="Enter 10-digit PNR number"
                aria-label="10-digit PNR number"
              />
              {quickPnr && (
                <button
                  type="button"
                  className="etn-input-clear"
                  onClick={() => { setQuickPnr(''); setQuickPnrError(''); }}
                  aria-label="Clear PNR"
                >
                  ×
                </button>
              )}
            </div>
            <button type="submit" className="etn-rail-quick-btn">
              Check PNR
            </button>
          </form>

          {quickPnrError && (
            <p className="etn-rail-quick-err" role="alert">
              {quickPnrError}
            </p>
          )}

          <div className="etn-rail-quick-meta">
            <span className={`etn-rail-tatkal-pill ${tatkalBadge.isOpen ? 'etn-rail-tatkal-pill--open' : ''}`}>
              <strong>{tatkalBadge.label}:</strong> {tatkalBadge.detail}
            </span>
            <div className="etn-rail-quick-links">
              <button
                type="button"
                className="etn-compare-preset"
                onClick={() => {
                  setIntent('track');
                  setActiveField('track');
                }}
              >
                Live Train Status
              </button>
              <Link href="/rail" className="etn-compare-preset">
                Full Rail &amp; PNR Hub →
              </Link>
              <a
                href="https://www.irctc.co.in/nget/train-search"
                target="_blank"
                rel="noopener noreferrer"
                className="etn-compare-preset"
              >
                Book on IRCTC ↗
              </a>
            </div>
          </div>
        </div>
      )}

      {mode === 'metro' && (
        <div className="etn-rail-quick-strip" aria-label="Quick City Metro tools">
          <div className="etn-rail-quick-meta">
            <span className="etn-compare-badge">Official Metro</span>
            <div className="etn-rail-quick-links">
              <Link href="/metro?network=delhi" className="etn-compare-preset">
                Delhi Metro
              </Link>
              <Link href="/metro?network=kochi" className="etn-compare-preset">
                Kochi Metro
              </Link>
              <Link href="/metro?network=ncrtc" className="etn-compare-preset">
                Namo Bharat RRTS
              </Link>
              <Link href="/metro" className="etn-compare-preset">
                Nearest Station &amp; Map →
              </Link>
            </div>
          </div>
          <div className="etn-rail-quick-meta">
            <span className="etn-rail-tatkal-pill">
              <strong>Quick Routes:</strong> Fare, interchanges &amp; first/last train
            </span>
            <div className="etn-rail-quick-links">
              <Link href="/metro/delhi/route?from=49&to=154" className="etn-compare-preset">
                New Delhi → IGI Airport (T3)
              </Link>
              <Link href="/metro/delhi/route?from=50&to=8" className="etn-compare-preset">
                Rajiv Chowk → Kashmere Gate
              </Link>
              <Link href="/metro/kochi/route?from=ALVA&to=MGRD" className="etn-compare-preset">
                Aluva → MG Road
              </Link>
            </div>
          </div>
        </div>
      )}

      {mode === 'buses' && (
        <div className="etn-rail-quick-strip" aria-label="Quick Bus routes and tools">
          <div className="etn-rail-quick-meta">
            <span className="etn-compare-badge">Popular Bus Routes</span>
            <div className="etn-rail-quick-links">
              <Link href="/buses?from=Delhi&to=Jaipur" className="etn-compare-preset">
                Delhi → Jaipur
              </Link>
              <Link href="/buses?from=Bengaluru&to=Hyderabad" className="etn-compare-preset">
                Bengaluru → Hyderabad
              </Link>
              <Link href="/buses?from=Mumbai&to=Pune" className="etn-compare-preset">
                Mumbai → Pune
              </Link>
              <Link href="/buses?from=Delhi&to=Manali" className="etn-compare-preset">
                Delhi → Manali
              </Link>
            </div>
          </div>
          <div className="etn-rail-quick-meta">
            <span className="etn-rail-tatkal-pill">
              <strong>City &amp; Intercity:</strong> Official city bus routes + Volvo / AC Sleeper
            </span>
            <div className="etn-rail-quick-links">
              <Link href="/buses" className="etn-compare-preset">
                City Bus Directory →
              </Link>
              <a
                href="https://www.redbus.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="etn-compare-preset"
              >
                Book on redBus ↗
              </a>
            </div>
          </div>
        </div>
      )}

      {mode === 'flights' && (
        <div className="etn-rail-quick-strip" aria-label="Quick Flight tools">
          <form className="etn-rail-quick-pnr" onSubmit={handleQuickFlightSubmit}>
            <span className="etn-compare-badge">Flight Status</span>
            <div className="etn-rail-quick-input-wrap">
              <input
                type="text"
                maxLength={12}
                autoComplete="off"
                value={quickFlight}
                onChange={(e) => {
                  setQuickFlight(e.target.value.toUpperCase());
                  if (quickFlightError) setQuickFlightError('');
                }}
                placeholder="Flight code (e.g. 6E 2045, AI 101)"
                aria-label="Flight number for live status"
              />
              {quickFlight && (
                <button
                  type="button"
                  className="etn-input-clear"
                  onClick={() => { setQuickFlight(''); setQuickFlightError(''); }}
                  aria-label="Clear flight code"
                >
                  ×
                </button>
              )}
            </div>
            <button type="submit" className="etn-rail-quick-btn">
              Check Status ↗
            </button>
          </form>

          {quickFlightError && (
            <p className="etn-rail-quick-err" role="alert">
              {quickFlightError}
            </p>
          )}

          <div className="etn-rail-quick-meta">
            <span className="etn-rail-tatkal-pill">
              <strong>Top Routes:</strong> Nonstop domestic &amp; international
            </span>
            <div className="etn-rail-quick-links">
              <Link href="/flights?from=Delhi&to=Mumbai" className="etn-compare-preset">
                DEL → BOM
              </Link>
              <Link href="/flights?from=Delhi&to=Goa" className="etn-compare-preset">
                DEL → GOX
              </Link>
              <Link href="/flights?from=Bengaluru&to=Kochi" className="etn-compare-preset">
                BLR → COK
              </Link>
              <Link href="/flights" className="etn-compare-preset">
                Checklist &amp; Deals →
              </Link>
              <Link href="/metro/delhi/route?from=49&to=154" className="etn-compare-preset">
                Airport Metro →
              </Link>
            </div>
          </div>
        </div>
      )}

      {mode === 'trip-planner' && intent === 'book' && (
        <div className="etn-compare-strip" aria-label="Multimodal route comparison">
          <div className="etn-compare-head">
            <span className="etn-compare-title">
              <span className="etn-compare-badge">Compare Modes</span>
              <span>{compareFrom} → {compareTo}</span>
            </span>
            {!hasCustomRoute && (
              <div className="etn-compare-presets">
                {COMPARE_CORRIDORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`etn-compare-preset ${c.id === compareId ? 'etn-compare-preset--active' : ''}`}
                    onClick={() => setCompareId(c.id)}
                  >
                    {c.from} → {c.to}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="etn-compare-grid">
            <Link href={`/rail?${compareQuery}`} className="etn-compare-card">
              <span className="etn-compare-mode">
                <strong>Train</strong>
                <span>{hasCustomRoute ? 'Direct rail & IRCTC' : `Est. ${selectedCorridor.trainTime} · Rail`}</span>
              </span>
              <span className="etn-compare-action">View →</span>
            </Link>
            <Link href={`/flights?${compareQuery}`} className="etn-compare-card">
              <span className="etn-compare-mode">
                <strong>Flight</strong>
                <span>{hasCustomRoute ? 'Fastest air routes' : `Est. ${selectedCorridor.flightTime} · Fastest`}</span>
              </span>
              <span className="etn-compare-action">View →</span>
            </Link>
            <Link href={`/buses?${compareQuery}`} className="etn-compare-card">
              <span className="etn-compare-mode">
                <strong>Bus</strong>
                <span>{hasCustomRoute ? 'Intercity AC & Volvo' : `Est. ${selectedCorridor.busTime} · Road`}</span>
              </span>
              <span className="etn-compare-action">View →</span>
            </Link>
          </div>
        </div>
      )}

      <div className="etn-popular-row">
        <span className="etn-popular-lbl">{recentSearches.length > 0 ? 'Recent:' : 'Popular:'}</span>
        {recentSearches.map((item) => (
          <Link key={item.href} href={item.href} className="etn-popular-chip etn-recent-chip">
            ↺ {item.label}
          </Link>
        ))}
        {recentSearches.length > 0 && (
          <button type="button" className="etn-recent-clear" onClick={clearRecentSearches}>
            Clear
          </button>
        )}
        <Link href="/metro/delhi/route?from=rajiv-chowk&to=kashmere-gate" className="etn-popular-chip">
          Delhi Metro Route
        </Link>
        <Link href="/rail?train=12951" className="etn-popular-chip">
          12951 Mumbai Rajdhani
        </Link>
        <Link href="/hotels?to=Goa" className="etn-popular-chip">
          Goa Hotels
        </Link>
        <Link href="/vacations?to=Kerala" className="etn-popular-chip">
          Kerala Vacations
        </Link>
      </div>
      </div>
      {mode === 'trip-planner' && <HomeCommuteWidget />}
    </>
  );
}
