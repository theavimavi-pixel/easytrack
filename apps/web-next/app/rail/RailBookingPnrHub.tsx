'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BOOKINGS_KEY, type BookingReference } from '../components/auth-store';
import { QuickDatePills } from '../components/QuickDatePills';
import { useAppLang } from '../components/LanguageToggle';

const RECENT_PNR_KEY = 'etn_recent_pnrs_v1';

type HubTab = 'pnr' | 'book';

function toLocalIsoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTatkalStatus(lang: 'en' | 'hi'): { badge: string; text: string; isOpen: boolean } {
  try {
    const now = new Date();
    const istParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hour = Number(istParts.find((p) => p.type === 'hour')?.value ?? '0');
    const minute = Number(istParts.find((p) => p.type === 'minute')?.value ?? '0');
    const totalMins = hour * 60 + minute;
    const acStart = 10 * 60; // 10:00 AM IST
    const nonAcStart = 11 * 60; // 11:00 AM IST
    const peakEnd = 12 * 60; // 12:00 PM IST

    if (totalMins < acStart) {
      const diff = acStart - totalMins;
      const h = Math.floor(diff / 60);
      const m = diff % 60;
      const timeLeft = h > 0 ? `${h}h ${m}m` : `${m}m`;
      return {
        badge: lang === 'hi' ? 'तत्काल काउंटडाउन' : 'Tatkal Window',
        text:
          lang === 'hi'
            ? `AC तत्काल (10:00 AM IST) खुलने में ${timeLeft} · Non-AC 11:00 AM से`
            : `AC Tatkal (10:00 AM IST) opens in ${timeLeft} · Non-AC at 11:00 AM`,
        isOpen: false,
      };
    }

    if (totalMins >= acStart && totalMins < nonAcStart) {
      const diff = nonAcStart - totalMins;
      return {
        badge: lang === 'hi' ? 'AC तत्काल खुला है' : 'AC Tatkal OPEN',
        text:
          lang === 'hi'
            ? `AC क्लास (1A/2A/3A/CC) तत्काल अभी खुला है · Non-AC (SL/2S) ${diff}m में खुलेगा`
            : `AC Tatkal booking is live now · Non-AC (SL/2S) opens in ${diff}m`,
        isOpen: true,
      };
    }

    if (totalMins >= nonAcStart && totalMins < peakEnd) {
      return {
        badge: lang === 'hi' ? 'तत्काल खुला है' : 'Tatkal OPEN Now',
        text:
          lang === 'hi'
            ? 'AC और Non-AC (Sleeper) दोनों तत्काल बुकिंग विंडो अभी खुली हैं।'
            : 'Both AC and Non-AC (Sleeper) Tatkal booking windows are open now.',
        isOpen: true,
      };
    }

    return {
      badge: lang === 'hi' ? 'अगला तत्काल' : 'Next Tatkal',
      text:
        lang === 'hi'
          ? 'कल सुबह 10:00 AM IST (AC) और 11:00 AM IST (Non-AC) — यात्रा से 1 दिन पहले।'
          : 'Tomorrow 10:00 AM IST (AC) & 11:00 AM IST (Non-AC) — opens 1 day before journey.',
      isOpen: false,
    };
  } catch {
    return {
      badge: 'Tatkal',
      text: 'AC Tatkal opens 10:00 AM IST · Non-AC Tatkal opens 11:00 AM IST.',
      isOpen: false,
    };
  }
}

export function RailBookingPnrHub({
  initialPnr = '',
  initialFrom = '',
  initialTo = '',
}: {
  initialPnr?: string;
  initialFrom?: string;
  initialTo?: string;
}) {
  const [lang] = useAppLang();
  const cleanInitPnr = initialPnr.replace(/\D/g, '').slice(0, 10);
  const [activeTab, setActiveTab] = useState<HubTab>(
    cleanInitPnr ? 'pnr' : initialFrom || initialTo ? 'book' : 'pnr',
  );

  // PNR state
  const [pnr, setPnr] = useState(cleanInitPnr);
  const [recentPnrs, setRecentPnrs] = useState<string[]>([]);
  const [pnrNotice, setPnrNotice] = useState('');
  const [pnrSaved, setPnrSaved] = useState(false);

  // Train Ticket Booking state
  const [fromStation, setFromStation] = useState(initialFrom || 'NDLS');
  const [toStation, setToStation] = useState(initialTo || 'MMCT');
  const [journeyDate, setJourneyDate] = useState(toLocalIsoDate(1));
  const [travelClass, setTravelClass] = useState<'ALL' | 'SL' | '3A' | '2A' | '1A' | 'CC'>('3A');
  const [quota, setQuota] = useState<'GN' | 'TQ' | 'LD' | 'SS'>('GN');

  // Live Tatkal countdown tick
  const [tatkal, setTatkal] = useState(() => getTatkalStatus('en'));

  useEffect(() => {
    setTatkal(getTatkalStatus(lang));
    const timer = window.setInterval(() => setTatkal(getTatkalStatus(lang)), 30000);
    return () => window.clearInterval(timer);
  }, [lang]);

  useEffect(() => {
    const cleaned = initialPnr.replace(/\D/g, '').slice(0, 10);
    if (cleaned) {
      setPnr(cleaned);
      setActiveTab('pnr');
    }
  }, [initialPnr]);

  useEffect(() => {
    if (initialFrom) setFromStation(initialFrom);
    if (initialTo) setToStation(initialTo);
  }, [initialFrom, initialTo]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_PNR_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecentPnrs(parsed.filter((x): x is string => typeof x === 'string' && /^\d{10}$/.test(x)).slice(0, 3));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const isValidPnr = /^\d{10}$/.test(pnr);

  function rememberPnr(code: string) {
    if (!/^\d{10}$/.test(code)) return;
    setRecentPnrs((prev) => {
      const next = [code, ...prev.filter((p) => p !== code)].slice(0, 3);
      try {
        window.localStorage.setItem(RECENT_PNR_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  async function handleOpenOfficialPnr(target: 'indianrail' | 'irctc') {
    if (!isValidPnr) {
      setPnrNotice(
        lang === 'hi'
          ? 'कृपया सही 10-अंकों का PNR नंबर डालें।'
          : 'Please enter a valid 10-digit PNR number.',
      );
      return;
    }
    rememberPnr(pnr);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(pnr);
      }
    } catch {
      // clipboard optional
    }
    const url =
      target === 'indianrail'
        ? 'https://www.indianrail.gov.in/enquiry/PNR/PnrEnquiry.html'
        : 'https://www.irctc.co.in/nget/train-search';
    window.open(url, '_blank', 'noopener,noreferrer');
    setPnrNotice(
      lang === 'hi'
        ? `PNR ${pnr} कॉपी हो गया — खुले हुए ऑफ़िशियल पेज पर पेस्ट करके तुरंत स्टेटस देखें।`
        : `PNR ${pnr} copied to clipboard — paste it on the official page to view live status.`,
    );
  }

  function handleSavePnrToVault() {
    if (!isValidPnr) {
      setPnrNotice(
        lang === 'hi'
          ? 'सेव करने के लिए 10-अंकों का PNR नंबर डालें।'
          : 'Enter a valid 10-digit PNR number to save.',
      );
      return;
    }
    rememberPnr(pnr);
    try {
      const raw = window.localStorage.getItem(BOOKINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const existing: BookingReference[] = Array.isArray(parsed) ? parsed : [];
      const already = existing.some((b) => b.refCode === pnr && b.type === 'Train');
      if (!already) {
        const entry: BookingReference = {
          id: `etn_pnr_${Date.now().toString(36)}`,
          type: 'Train',
          title: `Train Ticket · PNR ${pnr}`,
          refCode: pnr,
          travelDate: toLocalIsoDate(1),
          partner: 'IRCTC / Indian Railways',
        };
        const next = [entry, ...existing].slice(0, 20);
        window.localStorage.setItem(BOOKINGS_KEY, JSON.stringify(next));
      }
      setPnrSaved(true);
      setPnrNotice(
        lang === 'hi'
          ? `PNR ${pnr} आपके My Trips वॉल्ट में सेव हो गया ✓`
          : `PNR ${pnr} saved to your My Trips Vault ✓`,
      );
      setTimeout(() => setPnrSaved(false), 3000);
    } catch {
      // ignore
    }
  }

  function clearRecentPnrs() {
    setRecentPnrs([]);
    try {
      window.localStorage.removeItem(RECENT_PNR_KEY);
    } catch {
      // ignore
    }
  }

  const todayIso = toLocalIsoDate(0);
  const cleanFrom = fromStation.trim() || 'NDLS';
  const cleanTo = toStation.trim() || 'MMCT';
  const ixigoUrl = `https://www.ixigo.com/trains`;
  const irctcUrl = `https://www.irctc.co.in/nget/train-search`;

  return (
    <section className="etn-rail-hub" aria-label="Train PNR Status and Ticket Booking">
      <div className="etn-rail-hub-head">
        <div className="etn-rail-hub-tabs" role="tablist" aria-label="Rail quick tools">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pnr'}
            className={`etn-rail-hub-tab ${activeTab === 'pnr' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => setActiveTab('pnr')}
          >
            {lang === 'hi' ? '10-अंक PNR स्टेटस' : 'PNR Status Check'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'book'}
            className={`etn-rail-hub-tab ${activeTab === 'book' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => setActiveTab('book')}
          >
            {lang === 'hi' ? 'ट्रेन टिकट बुक करें' : 'Book Train Tickets'}
          </button>
        </div>

        <span className="etn-rail-hub-note">
          {lang === 'hi' ? 'ऑफ़िशियल IRCTC · ₹0 एक्स्ट्रा चार्ज' : 'Official IRCTC · ₹0 Extra Markup'}
        </span>
      </div>

      {activeTab === 'pnr' ? (
        <div className="etn-rail-hub-body">
          <div className="etn-pnr-row">
            <label className="etn-pnr-input-wrap">
              <span className="etn-input-label">
                {lang === 'hi' ? '10-अंकों का PNR नंबर' : '10-Digit PNR Number'}
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={pnr}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setPnr(digits);
                  setPnrNotice('');
                }}
                placeholder="e.g. 2418956320"
                aria-label="Enter 10-digit Indian Railways PNR number"
                className="etn-pnr-input"
              />
            </label>

            <div className="etn-pnr-actions">
              <button
                type="button"
                className="etn-btn-primary"
                onClick={() => handleOpenOfficialPnr('indianrail')}
              >
                {lang === 'hi' ? 'ऑफ़िशियल PNR चेक करें ↗' : 'Check Official PNR ↗'}
              </button>
              <button
                type="button"
                className="etn-btn-sm"
                onClick={() => handleOpenOfficialPnr('irctc')}
              >
                IRCTC ↗
              </button>
              <a
                href={isValidPnr ? `sms:139?body=${encodeURIComponent(`PNR ${pnr}`)}` : 'sms:139?body=PNR%20'}
                className="etn-btn-sm etn-btn-sm--link"
                title="Works without mobile internet — sends PNR SMS to 139"
              >
                {lang === 'hi' ? '139 ऑफ़लाइन SMS' : '139 Offline SMS'}
              </a>
              <button type="button" className="etn-btn-sm" onClick={handleSavePnrToVault}>
                {pnrSaved ? 'Saved ✓' : lang === 'hi' ? '+ My Trips में सेव' : '+ Save to My Trips'}
              </button>
            </div>
          </div>

          {pnr.length > 0 && !isValidPnr && (
            <p className="etn-pnr-hint">
              {lang === 'hi'
                ? `${10 - pnr.length} अंक और डालें (पूरे 10 अंक चाहिए)`
                : `Enter ${10 - pnr.length} more digit${10 - pnr.length === 1 ? '' : 's'} for a valid 10-digit PNR.`}
            </p>
          )}

          {pnrNotice && (
            <p className="etn-pnr-notice" role="status">
              {pnrNotice}{' '}
              {pnrSaved && (
                <Link href="/account" className="etn-qdate-link">
                  View Vault →
                </Link>
              )}
            </p>
          )}

          {recentPnrs.length > 0 && (
            <div className="etn-pnr-recent">
              <span className="etn-popular-lbl">{lang === 'hi' ? 'हाल के PNR:' : 'Recent PNRs:'}</span>
              {recentPnrs.map((code) => (
                <button
                  key={code}
                  type="button"
                  className="etn-popular-pill"
                  onClick={() => {
                    setPnr(code);
                    setPnrNotice('');
                  }}
                >
                  {code}
                </button>
              ))}
              <button type="button" className="etn-recent-clear" onClick={clearRecentPnrs}>
                Clear
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="etn-rail-hub-body">
          <div className="etn-rail-book-grid">
            <label className="etn-planner-field">
              <span>{lang === 'hi' ? 'कहाँ से (स्टेशन)' : 'From Station'}</span>
              <input
                type="text"
                value={fromStation}
                onChange={(e) => setFromStation(e.target.value)}
                placeholder="NDLS / New Delhi"
              />
            </label>

            <button
              type="button"
              className="etn-swap-btn etn-rail-book-swap"
              onClick={() => {
                setFromStation(toStation);
                setToStation(fromStation);
              }}
              aria-label="Swap stations"
              title="Swap stations"
            >
              ⇄
            </button>

            <label className="etn-planner-field">
              <span>{lang === 'hi' ? 'कहाँ तक (स्टेशन)' : 'To Station'}</span>
              <input
                type="text"
                value={toStation}
                onChange={(e) => setToStation(e.target.value)}
                placeholder="MMCT / Mumbai"
              />
            </label>

            <label className="etn-planner-field">
              <span>{lang === 'hi' ? 'यात्रा की तारीख' : 'Journey Date'}</span>
              <input
                type="date"
                min={todayIso}
                value={journeyDate}
                onChange={(e) => setJourneyDate(e.target.value)}
              />
            </label>

            <label className="etn-planner-field">
              <span>{lang === 'hi' ? 'क्लास' : 'Class'}</span>
              <select
                value={travelClass}
                onChange={(e) => setTravelClass(e.target.value as typeof travelClass)}
              >
                <option value="ALL">All Classes</option>
                <option value="SL">Sleeper (SL)</option>
                <option value="3A">AC 3 Tier (3A)</option>
                <option value="2A">AC 2 Tier (2A)</option>
                <option value="1A">First AC (1A)</option>
                <option value="CC">AC Chair Car (CC)</option>
              </select>
            </label>

            <label className="etn-planner-field">
              <span>{lang === 'hi' ? 'कोटा' : 'Quota'}</span>
              <select
                value={quota}
                onChange={(e) => setQuota(e.target.value as typeof quota)}
              >
                <option value="GN">General (GN)</option>
                <option value="TQ">Tatkal (TQ)</option>
                <option value="LD">Ladies (LD)</option>
                <option value="SS">Lower Berth / Sr. Citizen</option>
              </select>
            </label>
          </div>

          <QuickDatePills
            currentDate={journeyDate}
            onSelectDate={setJourneyDate}
            vaultEntry={{
              type: 'Train',
              title: `${cleanFrom} → ${cleanTo} (${travelClass} · ${quota})`,
              partner: 'IRCTC / ixigo Trains',
            }}
          />

          <div className="etn-rail-book-ctas">
            <a
              href={irctcUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="etn-btn-primary"
            >
              {lang === 'hi' ? 'IRCTC ऑफ़िशियल पर बुक करें ↗' : 'Book on IRCTC Official ↗'}
            </a>
            <a
              href={ixigoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="etn-btn-sm etn-btn-sm--link"
            >
              {lang === 'hi' ? 'ixigo Trains पर बुक करें ↗' : 'Book on ixigo Trains ↗'}
            </a>
            <Link
              href={`/rail?from=${encodeURIComponent(cleanFrom)}&to=${encodeURIComponent(cleanTo)}`}
              className="etn-btn-sm etn-btn-sm--link"
            >
              {lang === 'hi' ? 'रूट की ट्रेनें देखें →' : 'See Trains on Route →'}
            </Link>
          </div>
        </div>
      )}

      <div className={`etn-tatkal-strip ${tatkal.isOpen ? 'etn-tatkal-strip--open' : ''}`}>
        <span className="etn-tatkal-badge">{tatkal.badge}</span>
        <span className="etn-tatkal-text">{tatkal.text}</span>
      </div>
    </section>
  );
}
