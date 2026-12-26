'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BOOKINGS_KEY, type BookingReference } from '../components/auth-store';
import { QuickDatePills } from '../components/QuickDatePills';
import { useAppLang } from '../components/LanguageToggle';

const RECENT_PNR_KEY = 'etn_recent_pnrs_v1';

type HubTab = 'pnr' | 'book';

interface PnrPassenger {
  index: number;
  bookingStatus: string;
  currentStatus: string;
  coach: string | null;
  berth: string | null;
}

interface PnrStatusData {
  provider: string;
  pnr: string;
  trainNumber: string;
  trainName: string;
  fromCode: string;
  fromName: string;
  toCode: string;
  toName: string;
  boardingCode: string | null;
  journeyDate: string | null;
  travelClass: string | null;
  quota: string | null;
  chartPrepared: boolean | null;
  chartStatusLabel: string;
  departureTime: string | null;
  arrivalTime: string | null;
  platform: string | null;
  passengers: PnrPassenger[];
  confirmationProbability: number | null;
  predictionLabel: string | null;
}

interface BetweenTrainItem {
  number: string;
  name: string;
  type: string | null;
  fromCode: string;
  toCode: string;
  departure: string | null;
  arrival: string | null;
  duration: string | null;
  classes: string[];
  runningDays: string | null;
  liveStatus: string | null;
}

interface SeatDayStatus {
  date: string;
  status: string;
  availability: string;
  probability: number | null;
}

interface FareBreakdown {
  totalFare: number | null;
  baseFare: number | null;
  reservationCharge: number | null;
  superfastCharge: number | null;
  gst: number | null;
  cateringCharge: number | null;
  dynamicFare: number | null;
  currency: string;
}

interface SeatsAndFareData {
  provider: string;
  trainNumber: string;
  fromCode: string;
  toCode: string;
  journeyDate: string;
  classCode: string;
  quotaCode: string;
  days: SeatDayStatus[];
  fare: FareBreakdown | null;
}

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
    const acStart = 10 * 60;
    const nonAcStart = 11 * 60;
    const peakEnd = 12 * 60;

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

  // Live PNR state
  const [pnr, setPnr] = useState(cleanInitPnr);
  const [recentPnrs, setRecentPnrs] = useState<string[]>([]);
  const [pnrNotice, setPnrNotice] = useState('');
  const [pnrSaved, setPnrSaved] = useState(false);
  const [pnrLoading, setPnrLoading] = useState(false);
  const [pnrError, setPnrError] = useState('');
  const [pnrResult, setPnrResult] = useState<PnrStatusData | null>(null);
  const autoCheckedPnrRef = useRef<string>('');

  // Live Trains Between Stations + Seats & Fare state
  const [fromStation, setFromStation] = useState(initialFrom || 'NDLS');
  const [toStation, setToStation] = useState(initialTo || 'MMCT');
  const [journeyDate, setJourneyDate] = useState(toLocalIsoDate(1));
  const [travelClass, setTravelClass] = useState<'ALL' | 'SL' | '3A' | '2A' | '1A' | 'CC'>('3A');
  const [quota, setQuota] = useState<'GN' | 'TQ' | 'LD' | 'SS'>('GN');

  const [betweenLoading, setBetweenLoading] = useState(false);
  const [betweenError, setBetweenError] = useState('');
  const [betweenTrains, setBetweenTrains] = useState<BetweenTrainItem[] | null>(null);

  const [expandedTrain, setExpandedTrain] = useState<string | null>(null);
  const [seatsLoadingTrain, setSeatsLoadingTrain] = useState<string | null>(null);
  const [seatsError, setSeatsError] = useState('');
  const [seatsResult, setSeatsResult] = useState<SeatsAndFareData | null>(null);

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
      if (/^\d{10}$/.test(cleaned) && autoCheckedPnrRef.current !== cleaned) {
        autoCheckedPnrRef.current = cleaned;
        void checkLivePnr(cleaned);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  async function checkLivePnr(targetPnr?: string) {
    const code = (targetPnr ?? pnr).replace(/\D/g, '').slice(0, 10);
    if (!/^\d{10}$/.test(code)) {
      setPnrError(
        lang === 'hi'
          ? 'कृपया सही 10-अंकों का PNR नंबर डालें।'
          : 'Please enter a valid 10-digit PNR number.',
      );
      return;
    }
    setPnr(code);
    rememberPnr(code);
    setPnrLoading(true);
    setPnrError('');
    setPnrNotice('');
    try {
      const res = await fetch(`/api/rail/tools?type=pnr&pnr=${encodeURIComponent(code)}`);
      const json = (await res.json()) as Partial<PnrStatusData> & { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setPnrResult(null);
        setPnrError(
          json.message ??
            (lang === 'hi'
              ? 'अभी लाइव PNR स्टेटस उपलब्ध नहीं है — नीचे IRCTC ऑफ़िशियल से चेक करें।'
              : 'Live PNR lookup is unavailable right now — use Official IRCTC below.'),
        );
      } else {
        setPnrResult(json as PnrStatusData);
      }
    } catch {
      setPnrResult(null);
      setPnrError(
        lang === 'hi'
          ? 'नेटवर्क एरर — कृपया दोबारा कोशिश करें या IRCTC ऑफ़िशियल खोलें।'
          : 'Could not reach live PNR service. Please retry or use Official IRCTC.',
      );
    } finally {
      setPnrLoading(false);
    }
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
          title: pnrResult?.trainNumber
            ? `${pnrResult.trainNumber} ${pnrResult.trainName} · PNR ${pnr}`
            : `Train Ticket · PNR ${pnr}`,
          refCode: pnr,
          travelDate: pnrResult?.journeyDate ?? toLocalIsoDate(1),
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

  async function searchLiveBetweenTrains() {
    const f = fromStation.trim().toUpperCase().replace(/[^A-Z]/g, '');
    const t = toStation.trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (f.length < 2 || t.length < 2 || f === t) {
      setBetweenError(
        lang === 'hi'
          ? 'कृपया सही स्टेशन कोड डालें (जैसे NDLS से MMCT)।'
          : 'Enter valid From and To station codes (e.g. NDLS to MMCT).',
      );
      return;
    }
    setFromStation(f);
    setToStation(t);
    setBetweenLoading(true);
    setBetweenError('');
    setExpandedTrain(null);
    setSeatsResult(null);
    try {
      const qs = new URLSearchParams({ type: 'between', from: f, to: t, date: journeyDate });
      const res = await fetch(`/api/rail/tools?${qs.toString()}`);
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        trains?: BetweenTrainItem[];
      };
      if (!res.ok || !json.ok) {
        setBetweenTrains(null);
        setBetweenError(json.message ?? 'Could not fetch live trains between stations right now.');
      } else {
        setBetweenTrains(Array.isArray(json.trains) ? json.trains : []);
      }
    } catch {
      setBetweenTrains(null);
      setBetweenError('Network error while fetching trains. Please try again.');
    } finally {
      setBetweenLoading(false);
    }
  }

  async function checkSeatsAndFare(train: BetweenTrainItem, overrideClass?: string) {
    const chosenClass = overrideClass ?? (travelClass === 'ALL' ? train.classes[0] || '3A' : travelClass);
    setExpandedTrain(train.number);
    setSeatsLoadingTrain(train.number);
    setSeatsError('');
    try {
      const qs = new URLSearchParams({
        type: 'seats',
        train: train.number,
        from: train.fromCode || fromStation.trim().toUpperCase(),
        to: train.toCode || toStation.trim().toUpperCase(),
        date: journeyDate,
        class: chosenClass,
        quota,
      });
      const res = await fetch(`/api/rail/tools?${qs.toString()}`);
      const json = (await res.json()) as Partial<SeatsAndFareData> & {
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        setSeatsResult(null);
        setSeatsError(json.message ?? 'Seat availability & fare temporarily unavailable.');
      } else {
        setSeatsResult(json as SeatsAndFareData);
      }
    } catch {
      setSeatsResult(null);
      setSeatsError('Could not load seat availability & fare right now.');
    } finally {
      setSeatsLoadingTrain(null);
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
            {lang === 'hi' ? 'लाइव PNR स्टेटस' : 'Live PNR Status'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'book'}
            className={`etn-rail-hub-tab ${activeTab === 'book' ? 'etn-rail-hub-tab--active' : ''}`}
            onClick={() => setActiveTab('book')}
          >
            {lang === 'hi' ? 'ट्रेन, सीट और किराया' : 'Trains, Seats & Fare'}
          </button>
        </div>

        <span className="etn-rail-hub-note">
          {lang === 'hi' ? 'लाइव RailRadar API · ₹0 एक्स्ट्रा चार्ज' : 'Live RailRadar API · ₹0 Markup'}
        </span>
      </div>

      {activeTab === 'pnr' ? (
        <div className="etn-rail-hub-body">
          <form
            className="etn-pnr-row"
            onSubmit={(e) => {
              e.preventDefault();
              void checkLivePnr();
            }}
          >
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
                  setPnrError('');
                }}
                placeholder="e.g. 2418956320"
                aria-label="Enter 10-digit Indian Railways PNR number"
                className="etn-pnr-input"
              />
            </label>

            <div className="etn-pnr-actions">
              <button
                type="submit"
                className="etn-btn-primary"
                disabled={pnrLoading}
              >
                {pnrLoading
                  ? lang === 'hi'
                    ? 'चेक हो रहा है…'
                    : 'Checking…'
                  : lang === 'hi'
                    ? 'लाइव PNR स्टेटस देखें'
                    : 'Check Live PNR'}
              </button>
              <button
                type="button"
                className="etn-btn-sm"
                onClick={() => handleOpenOfficialPnr('indianrail')}
              >
                IRCTC / NTES ↗
              </button>
              <a
                href={isValidPnr ? `sms:139?body=${encodeURIComponent(`PNR ${pnr}`)}` : 'sms:139?body=PNR%20'}
                className="etn-btn-sm etn-btn-sm--link"
                title="Works without mobile internet — sends PNR SMS to 139"
              >
                {lang === 'hi' ? '139 SMS' : '139 SMS'}
              </a>
              <button type="button" className="etn-btn-sm" onClick={handleSavePnrToVault}>
                {pnrSaved ? 'Saved ✓' : lang === 'hi' ? '+ सेव करें' : '+ Save'}
              </button>
            </div>
          </form>

          {pnr.length > 0 && !isValidPnr && (
            <p className="etn-pnr-hint">
              {lang === 'hi'
                ? `${10 - pnr.length} अंक और डालें (पूरे 10 अंक चाहिए)`
                : `Enter ${10 - pnr.length} more digit${10 - pnr.length === 1 ? '' : 's'} for a valid 10-digit PNR.`}
            </p>
          )}

          {pnrError && (
            <p className="etn-rail-quick-err" role="alert">
              {pnrError}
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

          {pnrResult && (
            <div className="etn-pnr-result-card">
              <div className="etn-pnr-result-head">
                <div>
                  <span className="etn-station-train-num">{pnrResult.trainNumber || 'PNR'}</span>{' '}
                  <strong>{pnrResult.trainName}</strong>
                  <p className="etn-pnr-result-route">
                    {pnrResult.fromName || pnrResult.fromCode} ({pnrResult.fromCode}) →{' '}
                    {pnrResult.toName || pnrResult.toCode} ({pnrResult.toCode})
                    {pnrResult.journeyDate ? ` · ${pnrResult.journeyDate}` : ''}
                    {pnrResult.travelClass ? ` · ${pnrResult.travelClass}` : ''}
                    {pnrResult.quota ? ` (${pnrResult.quota})` : ''}
                  </p>
                </div>
                <div className="etn-pnr-result-badges">
                  <span className="etn-station-pf">{pnrResult.chartStatusLabel}</span>
                  {/^\d{5}$/.test(pnrResult.trainNumber) && (
                    <Link href={`/rail?train=${pnrResult.trainNumber}`} className="etn-compare-preset">
                      Track Live →
                    </Link>
                  )}
                </div>
              </div>

              {pnrResult.confirmationProbability !== null && (
                <div className="etn-pnr-pred-bar">
                  <span>
                    {lang === 'hi' ? 'कन्फ़र्मेशन चांस:' : 'Confirmation Chance:'}{' '}
                    <strong>{pnrResult.confirmationProbability}%</strong>
                    {pnrResult.predictionLabel ? ` · ${pnrResult.predictionLabel}` : ''}
                  </span>
                  <div className="etn-pnr-pred-track" aria-hidden="true">
                    <div
                      className="etn-pnr-pred-fill"
                      style={{ width: `${Math.min(100, Math.max(4, pnrResult.confirmationProbability))}%` }}
                    />
                  </div>
                </div>
              )}

              {pnrResult.passengers.length > 0 && (
                <div className="etn-pnr-pax-list">
                  {pnrResult.passengers.map((pax) => (
                    <div key={pax.index} className="etn-pnr-pax-row">
                      <span>Passenger {pax.index}</span>
                      <span className="etn-pnr-pax-booked">Booked: {pax.bookingStatus}</span>
                      <strong className="etn-pnr-pax-current">
                        {pax.currentStatus}
                        {pax.coach || pax.berth ? ` (${[pax.coach, pax.berth].filter(Boolean).join('/')})` : ''}
                      </strong>
                    </div>
                  ))}
                </div>
              )}

              <p className="etn-pnr-source-note">
                {lang === 'hi'
                  ? 'RailRadar लाइव फीड · अंतिम पुष्टि के लिए IRCTC ऑफ़िशियल चार्ट देखें।'
                  : 'Live via RailRadar · Always confirm final chart & berth details on official IRCTC.'}
              </p>
            </div>
          )}

          {recentPnrs.length > 0 && (
            <div className="etn-pnr-recent">
              <span className="etn-popular-lbl">{lang === 'hi' ? 'हाल के PNR:' : 'Recent PNRs:'}</span>
              {recentPnrs.map((code) => (
                <button
                  key={code}
                  type="button"
                  className="etn-popular-pill"
                  onClick={() => void checkLivePnr(code)}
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
              <span>{lang === 'hi' ? 'कहाँ से (कोड)' : 'From Station'}</span>
              <input
                type="text"
                value={fromStation}
                onChange={(e) => setFromStation(e.target.value.toUpperCase())}
                placeholder="NDLS"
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
              <span>{lang === 'hi' ? 'कहाँ तक (कोड)' : 'To Station'}</span>
              <input
                type="text"
                value={toStation}
                onChange={(e) => setToStation(e.target.value.toUpperCase())}
                placeholder="MMCT"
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
            <button
              type="button"
              className="etn-btn-primary"
              onClick={() => void searchLiveBetweenTrains()}
              disabled={betweenLoading}
            >
              {betweenLoading
                ? lang === 'hi'
                  ? 'ट्रेनें खोज रहे हैं…'
                  : 'Searching Trains…'
                : lang === 'hi'
                  ? 'लाइव ट्रेन, सीट और किराया देखें'
                  : 'Search Live Trains & Fares'}
            </button>
            <a
              href={irctcUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="etn-btn-sm etn-btn-sm--link"
            >
              {lang === 'hi' ? 'IRCTC पर बुक करें ↗' : 'Book on IRCTC ↗'}
            </a>
            <a
              href={ixigoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="etn-btn-sm etn-btn-sm--link"
            >
              {lang === 'hi' ? 'ixigo Trains ↗' : 'ixigo Trains ↗'}
            </a>
          </div>

          {betweenError && (
            <p className="etn-rail-quick-err" role="alert">
              {betweenError}
            </p>
          )}

          {betweenTrains !== null && (
            <div className="etn-between-results">
              <div className="etn-station-board-head">
                <strong>
                  {cleanFrom} → {cleanTo} ({journeyDate})
                </strong>
                <span>{betweenTrains.length} trains found</span>
              </div>

              {betweenTrains.length === 0 ? (
                <p className="etn-rail-tools-empty">
                  No direct trains found between {cleanFrom} and {cleanTo} on {journeyDate}. Try another date or nearby junction code.
                </p>
              ) : (
                <div className="etn-station-board-list">
                  {betweenTrains.map((tr) => {
                    const isOpen = expandedTrain === tr.number;
                    const isBusy = seatsLoadingTrain === tr.number;
                    return (
                      <div key={tr.number} className="etn-between-card">
                        <div className="etn-between-card-top">
                          <div className="etn-station-board-main">
                            <span className="etn-station-train-num">{tr.number}</span>
                            <span className="etn-station-train-name">{tr.name}</span>
                            {tr.liveStatus && <span className="etn-station-pf">{tr.liveStatus}</span>}
                          </div>
                          <div className="etn-between-times">
                            <strong>{tr.departure ?? '—'}</strong> ({tr.fromCode}) →{' '}
                            <strong>{tr.arrival ?? '—'}</strong> ({tr.toCode})
                            {tr.duration ? ` · ${tr.duration}` : ''}
                          </div>
                        </div>

                        <div className="etn-between-card-actions">
                          <div className="etn-between-class-pills">
                            {tr.classes.slice(0, 6).map((cls) => (
                              <button
                                key={cls}
                                type="button"
                                className={`etn-compare-preset ${
                                  isOpen && seatsResult?.classCode === cls ? 'etn-compare-preset--active' : ''
                                }`}
                                onClick={() => void checkSeatsAndFare(tr, cls)}
                                disabled={isBusy}
                              >
                                {cls}
                              </button>
                            ))}
                          </div>
                          <div className="etn-between-right-btns">
                            <button
                              type="button"
                              className="etn-compare-preset"
                              onClick={() => void checkSeatsAndFare(tr)}
                              disabled={isBusy}
                            >
                              {isBusy ? 'Loading…' : 'Seats & Fare'}
                            </button>
                            <Link href={`/rail?train=${tr.number}`} className="etn-compare-preset">
                              Track →
                            </Link>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="etn-seats-drawer">
                            {isBusy && <p className="etn-rail-tools-empty">Checking 14-day seat availability &amp; fare…</p>}
                            {!isBusy && seatsError && (
                              <p className="etn-rail-quick-err" role="alert">
                                {seatsError}
                              </p>
                            )}
                            {!isBusy && seatsResult && seatsResult.trainNumber === tr.number && (
                              <>
                                {seatsResult.fare && seatsResult.fare.totalFare !== null && (
                                  <div className="etn-fare-strip">
                                    <strong>
                                      ₹{Math.round(seatsResult.fare.totalFare)} ({seatsResult.classCode} · {seatsResult.quotaCode})
                                    </strong>
                                    <span>
                                      {[
                                        seatsResult.fare.baseFare !== null ? `Base ₹${Math.round(seatsResult.fare.baseFare)}` : null,
                                        seatsResult.fare.reservationCharge ? `Res ₹${Math.round(seatsResult.fare.reservationCharge)}` : null,
                                        seatsResult.fare.superfastCharge ? `SF ₹${Math.round(seatsResult.fare.superfastCharge)}` : null,
                                        seatsResult.fare.gst ? `GST ₹${Math.round(seatsResult.fare.gst)}` : null,
                                        seatsResult.fare.cateringCharge ? `Catering ₹${Math.round(seatsResult.fare.cateringCharge)}` : null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </span>
                                  </div>
                                )}

                                {seatsResult.days.length > 0 ? (
                                  <div className="etn-seat-days-grid">
                                    {seatsResult.days.slice(0, 7).map((d, i) => (
                                      <div key={`${d.date}-${i}`} className="etn-seat-day-chip">
                                        <span className="etn-seat-day-date">{d.date}</span>
                                        <strong className="etn-seat-day-status">{d.availability}</strong>
                                        {d.probability !== null && (
                                          <span className="etn-seat-day-prob">{d.probability}% chance</span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="etn-rail-tools-empty">
                                    No seat forecast returned for {seatsResult.classCode} ({seatsResult.quotaCode}). Confirm on IRCTC.
                                  </p>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className={`etn-tatkal-strip ${tatkal.isOpen ? 'etn-tatkal-strip--open' : ''}`}>
        <span className="etn-tatkal-badge">{tatkal.badge}</span>
        <span className="etn-tatkal-text">{tatkal.text}</span>
      </div>
    </section>
  );
}
