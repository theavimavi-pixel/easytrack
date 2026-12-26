/**
 * Unified Rail Data Provider Layer (EasyTrackNow)
 *
 * Currently routes live reservation & operational queries to RailRadar API v1
 * (`RAILRADAR_API_KEY`). Designed with a single provider switch
 * (`RAIL_RESERVATION_PROVIDER=irctc`) so that once official IRCTC/CRIS API
 * credentials are provisioned, PNR Status, Seat Availability, and Fare calls
 * swap cleanly in this file without changing any UI components.
 */

export type RailReservationProvider = 'railradar' | 'irctc';

export function getReservationProvider(): RailReservationProvider {
  const configured = (process.env.RAIL_RESERVATION_PROVIDER ?? 'railradar').trim().toLowerCase();
  if (configured === 'irctc' && (process.env.IRCTC_API_KEY ?? '').trim()) {
    return 'irctc';
  }
  return 'railradar';
}

export function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

export function asStr(val: unknown): string | null {
  if (typeof val === 'string' && val.trim()) return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return null;
}

export function asNum(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() && Number.isFinite(Number(val))) return Number(val);
  return null;
}

export function asBool(val: unknown): boolean | null {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const low = val.trim().toLowerCase();
    if (low === 'true' || low === 'yes' || low === 'prepared' || low === '1') return true;
    if (low === 'false' || low === 'no' || low === 'not prepared' || low === '0') return false;
  }
  return null;
}

export function extractArray(payload: unknown, keys: string[]): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.map(asRecord).filter((x): x is Record<string, unknown> => Boolean(x));
  }
  const rec = asRecord(payload);
  if (!rec) return [];
  for (const k of keys) {
    const candidate = rec[k];
    if (Array.isArray(candidate)) {
      return candidate.map(asRecord).filter((x): x is Record<string, unknown> => Boolean(x));
    }
  }
  return [];
}

export async function fetchRailRadarJson(path: string, revalidateSec: number) {
  const apiKey = (process.env.RAILRADAR_API_KEY ?? '').trim();
  if (!apiKey) {
    return {
      ok: false as const,
      status: 503,
      message: 'Live rail service key is not configured yet.',
    };
  }

  const baseUrl = (process.env.RAILRADAR_BASE_URL ?? 'https://api.railradar.in').replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'X-API-Key': apiKey,
      },
      signal: controller.signal,
      next: { revalidate: revalidateSec },
    });

    if (res.status === 429) {
      return {
        ok: false as const,
        status: 429,
        message: 'Live rail feed is busy right now. Please try again in a minute.',
      };
    }
    if (res.status === 404 || res.status === 204) {
      return { ok: true as const, data: null };
    }
    if (!res.ok) {
      return {
        ok: false as const,
        status: res.status,
        message: 'Could not reach live rail service right now. Please try again shortly.',
      };
    }

    const raw = (await res.json()) as { data?: unknown };
    const data =
      raw && typeof raw === 'object' && 'data' in raw && raw.data !== undefined ? raw.data : raw;
    return { ok: true as const, data };
  } catch {
    return {
      ok: false as const,
      status: 504,
      message: 'Live rail request timed out. Please try again.',
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ── Normalized Types ─────────────────────────────────────────────────── */

export interface PnrPassenger {
  index: number;
  bookingStatus: string;
  currentStatus: string;
  coach: string | null;
  berth: string | null;
}

export interface PnrStatusResult {
  provider: RailReservationProvider;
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

export interface SeatDayStatus {
  date: string;
  status: string;
  availability: string;
  probability: number | null;
}

export interface FareBreakdown {
  totalFare: number | null;
  baseFare: number | null;
  reservationCharge: number | null;
  superfastCharge: number | null;
  gst: number | null;
  cateringCharge: number | null;
  dynamicFare: number | null;
  currency: string;
}

export interface SeatsAndFareResult {
  provider: RailReservationProvider;
  trainNumber: string;
  fromCode: string;
  toCode: string;
  journeyDate: string;
  classCode: string;
  quotaCode: string;
  days: SeatDayStatus[];
  fare: FareBreakdown | null;
}

export interface BetweenTrainItem {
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

export interface CoachPositionItem {
  position: number;
  code: string;
  coachClass: string;
  label: string;
}

export interface CoachCompositionResult {
  trainNumber: string;
  trainName: string;
  totalCoaches: number;
  coaches: CoachPositionItem[];
  classSummary: string[];
  reversalStations: string[];
}

/* ── 1. PNR Status + Confirmation Prediction ──────────────────────────── */

export async function fetchPnrStatus(pnr: string): Promise<
  | { ok: true; result: PnrStatusResult }
  | { ok: false; status: number; message: string }
> {
  const provider = getReservationProvider();

  // Future official IRCTC API hook:
  // if (provider === 'irctc') { return fetchOfficialIrctcPnr(pnr); }

  const [pnrRes, predRes] = await Promise.all([
    fetchRailRadarJson(`/v1/pnr/${encodeURIComponent(pnr)}`, 60),
    fetchRailRadarJson(`/v1/pnr/${encodeURIComponent(pnr)}/prediction`, 120),
  ]);

  if (!pnrRes.ok) {
    return { ok: false, status: pnrRes.status, message: pnrRes.message };
  }
  if (!pnrRes.data) {
    return {
      ok: false,
      status: 404,
      message: 'PNR not found or flushed. Please double-check the 10-digit PNR number.',
    };
  }

  const root = asRecord(pnrRes.data);
  const trainObj = asRecord(root?.['train']);
  const journeyObj = asRecord(root?.['journey']) ?? asRecord(root?.['route']);
  const sourceObj = asRecord(root?.['sourceStation']) ?? asRecord(root?.['fromStation']) ?? asRecord(journeyObj?.['from']);
  const destObj = asRecord(root?.['destinationStation']) ?? asRecord(root?.['toStation']) ?? asRecord(journeyObj?.['to']);
  const boardingObj = asRecord(root?.['boardingPoint']) ?? asRecord(root?.['boardingStation']);

  const trainNumber =
    asStr(root?.['trainNumber']) ??
    asStr(trainObj?.['number']) ??
    asStr(trainObj?.['trainNumber']) ??
    '';
  const trainName =
    asStr(root?.['trainName']) ??
    asStr(trainObj?.['name']) ??
    asStr(trainObj?.['trainName']) ??
    (trainNumber ? `Train ${trainNumber}` : 'Indian Railways Train');

  const fromCode =
    asStr(root?.['sourceCode']) ??
    asStr(root?.['from']) ??
    asStr(root?.['source']) ??
    asStr(sourceObj?.['code']) ??
    '';
  const fromName =
    asStr(root?.['sourceName']) ??
    asStr(sourceObj?.['name']) ??
    fromCode;

  const toCode =
    asStr(root?.['destinationCode']) ??
    asStr(root?.['to']) ??
    asStr(root?.['destination']) ??
    asStr(destObj?.['code']) ??
    '';
  const toName =
    asStr(root?.['destinationName']) ??
    asStr(destObj?.['name']) ??
    toCode;

  const boardingCode =
    asStr(root?.['boardingPointCode']) ??
    asStr(boardingObj?.['code']) ??
    (fromCode || null);

  const journeyDate =
    asStr(root?.['journeyDate']) ??
    asStr(root?.['dateOfJourney']) ??
    asStr(root?.['doj']) ??
    asStr(journeyObj?.['date']);

  const travelClass =
    asStr(root?.['class']) ??
    asStr(root?.['classCode']) ??
    asStr(root?.['journeyClass']);

  const quota = asStr(root?.['quota']) ?? asStr(root?.['quotaCode']);
  const chartPrepared =
    asBool(root?.['chartPrepared']) ??
    asBool(root?.['isChartPrepared']) ??
    asBool(root?.['chartStatus']);
  const chartStatusLabel =
    asStr(root?.['chartStatus']) ??
    (chartPrepared === true
      ? 'Chart Prepared'
      : chartPrepared === false
        ? 'Chart Not Prepared'
        : 'Status Live');

  const departureTime =
    asStr(root?.['departureTime']) ??
    asStr(root?.['scheduledDeparture']) ??
    asStr(journeyObj?.['departure']);
  const arrivalTime =
    asStr(root?.['arrivalTime']) ??
    asStr(root?.['scheduledArrival']) ??
    asStr(journeyObj?.['arrival']);
  const platform = asStr(root?.['platform']) ?? asStr(root?.['expectedPlatform']);

  const rawPassengers = extractArray(pnrRes.data, [
    'passengers',
    'passengerList',
    'passengerStatus',
    'pax',
  ]);
  const passengers: PnrPassenger[] = rawPassengers.map((p, idx) => ({
    index: asNum(p['number']) ?? asNum(p['passengerSerialNumber']) ?? idx + 1,
    bookingStatus:
      asStr(p['bookingStatus']) ??
      asStr(p['bookingStatusDetails']) ??
      asStr(p['bookedStatus']) ??
      '—',
    currentStatus:
      asStr(p['currentStatus']) ??
      asStr(p['currentStatusDetails']) ??
      asStr(p['status']) ??
      '—',
    coach: asStr(p['coach']) ?? asStr(p['currentCoachId']) ?? asStr(p['coachPosition']),
    berth: asStr(p['berth']) ?? asStr(p['currentBerthNo']) ?? asStr(p['seatNumber']),
  }));

  // Prediction envelope
  let confirmationProbability: number | null = null;
  let predictionLabel: string | null = null;
  if (predRes.ok && predRes.data) {
    const pRoot = asRecord(predRes.data);
    const rawProb =
      asNum(pRoot?.['probability']) ??
      asNum(pRoot?.['confirmationProbability']) ??
      asNum(pRoot?.['confirmProbability']) ??
      asNum(pRoot?.['chance']);
    if (rawProb !== null) {
      confirmationProbability = rawProb <= 1 ? Math.round(rawProb * 100) : Math.round(rawProb);
    }
    predictionLabel =
      asStr(pRoot?.['verdict']) ??
      asStr(pRoot?.['label']) ??
      asStr(pRoot?.['recommendation']) ??
      asStr(pRoot?.['summary']);
  }

  return {
    ok: true,
    result: {
      provider,
      pnr,
      trainNumber,
      trainName,
      fromCode,
      fromName,
      toCode,
      toName,
      boardingCode,
      journeyDate,
      travelClass,
      quota,
      chartPrepared,
      chartStatusLabel,
      departureTime,
      arrivalTime,
      platform,
      passengers,
      confirmationProbability,
      predictionLabel,
    },
  };
}

/* ── 2. Seat Availability (14-Day) + Ticket Fare ──────────────────────── */

export async function fetchSeatsAndFare(params: {
  trainNumber: string;
  fromCode: string;
  toCode: string;
  journeyDate: string;
  classCode: string;
  quotaCode: string;
}): Promise<
  | { ok: true; result: SeatsAndFareResult }
  | { ok: false; status: number; message: string }
> {
  const provider = getReservationProvider();
  const qs = new URLSearchParams({
    source: params.fromCode,
    destination: params.toCode,
    journeyDate: params.journeyDate,
    classCode: params.classCode,
    quotaCode: params.quotaCode,
  }).toString();

  const [seatsRes, fareRes] = await Promise.all([
    fetchRailRadarJson(`/v1/trains/${encodeURIComponent(params.trainNumber)}/seats?${qs}`, 120),
    fetchRailRadarJson(`/v1/trains/${encodeURIComponent(params.trainNumber)}/fare?${qs}`, 600),
  ]);

  if (!seatsRes.ok && !fareRes.ok) {
    return { ok: false, status: seatsRes.status, message: seatsRes.message };
  }

  const rawDays = seatsRes.ok
    ? extractArray(seatsRes.data, ['availability', 'days', 'forecast', 'dates', 'seats', 'items'])
    : [];

  const days: SeatDayStatus[] = rawDays.slice(0, 14).map((d) => {
    const rawProb = asNum(d['probability']) ?? asNum(d['confirmProbability']);
    return {
      date: asStr(d['date']) ?? asStr(d['journeyDate']) ?? '',
      status: asStr(d['status']) ?? asStr(d['availabilityStatus']) ?? asStr(d['currentStatus']) ?? 'Check',
      availability: asStr(d['availability']) ?? asStr(d['status']) ?? asStr(d['display']) ?? '—',
      probability: rawProb !== null ? (rawProb <= 1 ? Math.round(rawProb * 100) : Math.round(rawProb)) : null,
    };
  }).filter((d) => Boolean(d.date || d.availability));

  let fare: FareBreakdown | null = null;
  if (fareRes.ok && fareRes.data) {
    const fRoot = asRecord(fareRes.data);
    const breakdown = asRecord(fRoot?.['breakdown']) ?? asRecord(fRoot?.['fare']) ?? fRoot;
    const totalFare =
      asNum(fRoot?.['totalFare']) ??
      asNum(breakdown?.['totalFare']) ??
      asNum(breakdown?.['total']) ??
      asNum(fRoot?.['total']);
    const baseFare = asNum(breakdown?.['baseFare']) ?? asNum(breakdown?.['base']);
    const reservationCharge =
      asNum(breakdown?.['reservationCharge']) ?? asNum(breakdown?.['reservationCharges']);
    const superfastCharge =
      asNum(breakdown?.['superfastCharge']) ?? asNum(breakdown?.['superfastSurcharge']);
    const gst = asNum(breakdown?.['gst']) ?? asNum(breakdown?.['serviceTax']);
    const cateringCharge =
      asNum(breakdown?.['cateringCharge']) ?? asNum(breakdown?.['cateringCharges']);
    const dynamicFare =
      asNum(breakdown?.['dynamicFare']) ?? asNum(breakdown?.['dynamicPricing']);

    if (totalFare !== null || baseFare !== null) {
      fare = {
        totalFare,
        baseFare,
        reservationCharge,
        superfastCharge,
        gst,
        cateringCharge,
        dynamicFare,
        currency: asStr(fRoot?.['currency']) ?? 'INR',
      };
    }
  }

  return {
    ok: true,
    result: {
      provider,
      trainNumber: params.trainNumber,
      fromCode: params.fromCode,
      toCode: params.toCode,
      journeyDate: params.journeyDate,
      classCode: params.classCode,
      quotaCode: params.quotaCode,
      days,
      fare,
    },
  };
}

/* ── 3. Trains Between Stations (with Live Status) ────────────────────── */

export async function fetchTrainsBetween(params: {
  fromCode: string;
  toCode: string;
  journeyDate?: string;
}): Promise<
  | { ok: true; fromCode: string; toCode: string; trains: BetweenTrainItem[] }
  | { ok: false; status: number; message: string }
> {
  const qs = new URLSearchParams({ byCity: 'true', live: 'true' });
  if (params.journeyDate && /^\d{4}-\d{2}-\d{2}$/.test(params.journeyDate)) {
    qs.set('date', params.journeyDate);
  }

  const res = await fetchRailRadarJson(
    `/v1/trains/between/${encodeURIComponent(params.fromCode)}/${encodeURIComponent(params.toCode)}?${qs.toString()}`,
    180,
  );
  if (!res.ok) {
    return { ok: false, status: res.status, message: res.message };
  }

  const rows = extractArray(res.data, ['trains', 'results', 'items', 'data']);
  const trains: BetweenTrainItem[] = rows.slice(0, 30).map((r) => {
    const trainObj = asRecord(r['train']);
    const liveObj = asRecord(r['live']);
    const number =
      asStr(r['trainNumber']) ?? asStr(r['number']) ?? asStr(trainObj?.['number']) ?? '';
    const name =
      asStr(r['trainName']) ?? asStr(r['name']) ?? asStr(trainObj?.['name']) ?? 'Indian Railways Train';
    const type = asStr(r['type']) ?? asStr(r['category']) ?? asStr(trainObj?.['type']);
    const fromCode =
      asStr(r['fromStationCode']) ?? asStr(r['from']) ?? asStr(r['source']) ?? params.fromCode;
    const toCode =
      asStr(r['toStationCode']) ?? asStr(r['to']) ?? asStr(r['destination']) ?? params.toCode;
    const departure =
      asStr(r['departureTime']) ?? asStr(r['departure']) ?? asStr(r['std']) ?? asStr(r['fromTime']);
    const arrival =
      asStr(r['arrivalTime']) ?? asStr(r['arrival']) ?? asStr(r['sta']) ?? asStr(r['toTime']);
    const duration =
      asStr(r['duration']) ??
      asStr(r['travelTime']) ??
      (asNum(r['durationMinutes']) !== null
        ? `${Math.floor(Number(r['durationMinutes']) / 60)}h ${Number(r['durationMinutes']) % 60}m`
        : null);

    const rawClasses = Array.isArray(r['classes'])
      ? (r['classes'] as unknown[]).map(asStr).filter((x): x is string => Boolean(x))
      : Array.isArray(r['availableClasses'])
        ? (r['availableClasses'] as unknown[]).map(asStr).filter((x): x is string => Boolean(x))
        : ['3A', '2A', 'SL'];

    const runningDays =
      asStr(r['runningDays']) ??
      (Array.isArray(r['runDays']) ? (r['runDays'] as unknown[]).map(asStr).filter(Boolean).join(', ') : null);

    const liveDelay = asNum(liveObj?.['delayMinutes']) ?? asNum(liveObj?.['delay']);
    const liveStatus =
      asStr(liveObj?.['status']) ??
      (liveDelay !== null ? (liveDelay <= 2 ? 'On Time' : `+${Math.round(liveDelay)}m late`) : null);

    return {
      number,
      name,
      type,
      fromCode,
      toCode,
      departure,
      arrival,
      duration,
      classes: rawClasses.slice(0, 8),
      runningDays,
      liveStatus,
    };
  }).filter((t) => Boolean(t.number));

  return { ok: true, fromCode: params.fromCode, toCode: params.toCode, trains };
}

/* ── 4. Live Coach Position & Rake Layout ─────────────────────────────── */

export async function fetchCoachComposition(trainNumber: string): Promise<
  | { ok: true; result: CoachCompositionResult }
  | { ok: false; status: number; message: string }
> {
  const res = await fetchRailRadarJson(
    `/v1/trains/${encodeURIComponent(trainNumber)}/coaches`,
    1800,
  );
  if (!res.ok) {
    return { ok: false, status: res.status, message: res.message };
  }
  if (!res.data) {
    return {
      ok: false,
      status: 404,
      message: `Coach layout not available for train ${trainNumber}.`,
    };
  }

  const root = asRecord(res.data);
  const trainObj = asRecord(root?.['train']);
  const trainName =
    asStr(root?.['trainName']) ?? asStr(trainObj?.['name']) ?? `Train ${trainNumber}`;

  const rawCoaches = extractArray(res.data, ['coaches', 'rake', 'composition', 'sequence']);
  const coaches: CoachPositionItem[] = rawCoaches.map((c, idx) => {
    const code =
      asStr(c['code']) ??
      asStr(c['coachCode']) ??
      asStr(c['name']) ??
      asStr(c['id']) ??
      `C${idx + 1}`;
    const coachClass =
      asStr(c['classCode']) ??
      asStr(c['class']) ??
      asStr(c['type']) ??
      'GEN';
    const label = asStr(c['description']) ?? asStr(c['label']) ?? coachClass;
    const position = asNum(c['position']) ?? asNum(c['sequence']) ?? idx + 1;
    return { position: Math.round(position), code, coachClass, label };
  });

  const classSummary = Array.from(
    new Set(coaches.map((c) => c.coachClass).filter((c) => Boolean(c) && c !== 'LOCO' && c !== 'ENG')),
  ).slice(0, 10);

  const reversalStations = Array.isArray(root?.['reversalStations'])
    ? (root['reversalStations'] as unknown[])
        .map((s) => asStr(s) ?? asStr(asRecord(s)?.['stationCode']) ?? asStr(asRecord(s)?.['name']))
        .filter((x): x is string => Boolean(x))
    : [];

  return {
    ok: true,
    result: {
      trainNumber,
      trainName,
      totalCoaches: coaches.length,
      coaches,
      classSummary,
      reversalStations,
    },
  };
}
