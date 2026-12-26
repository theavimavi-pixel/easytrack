/**
 * Unified Flight Data Provider Layer (EasyTrackNow)
 *
 * - Live Flight Tracking & Airport FIDS Board: AirLabs API v9 (`AIRLABS_API_KEY`)
 *   with a single provider switch (`FLIGHT_TRACKING_PROVIDER=aerodatabox|flightaware`)
 *   for future commercial upgrades without changing UI components.
 * - Live Cheapest INR Flight Fares: Travelpayouts Aviasales Data API v3
 *   (`TRAVELPAYOUTS_API_TOKEN` + optional `TRAVELPAYOUTS_MARKER`) with a future
 *   switch (`FLIGHT_FARES_PROVIDER=duffel`) for direct in-app ticketing.
 */

export type FlightTrackingProvider = 'airlabs' | 'aerodatabox' | 'flightaware';
export type FlightFaresProvider = 'travelpayouts' | 'duffel';

const AIRLABS_ORIGIN = 'https://airlabs.co';
const TRAVELPAYOUTS_PRICES_ENDPOINT = 'https://api.travelpayouts.com/aviasales/v3/prices_for_dates';

export function getFlightTrackingProvider(): FlightTrackingProvider {
  const configured = (process.env.FLIGHT_TRACKING_PROVIDER ?? 'airlabs').trim().toLowerCase();
  if (configured === 'aerodatabox' || configured === 'flightaware') {
    return configured;
  }
  return 'airlabs';
}

export function getFlightFaresProvider(): FlightFaresProvider {
  const configured = (process.env.FLIGHT_FARES_PROVIDER ?? 'travelpayouts').trim().toLowerCase();
  if (configured === 'duffel') return 'duffel';
  return 'travelpayouts';
}

const CITY_TO_IATA: Record<string, string> = {
  DELHI: 'DEL',
  'NEW DELHI': 'DEL',
  MUMBAI: 'BOM',
  BOMBAY: 'BOM',
  BENGALURU: 'BLR',
  BANGALORE: 'BLR',
  GOA: 'GOX',
  MOPA: 'GOX',
  DABOLIM: 'GOI',
  HYDERABAD: 'HYD',
  CHENNAI: 'MAA',
  KOLKATA: 'CCU',
  KOCHI: 'COK',
  COCHIN: 'COK',
  PUNE: 'PNQ',
  AHMEDABAD: 'AMD',
  JAIPUR: 'JAI',
  LUCKNOW: 'LKO',
  CHANDIGARH: 'IXC',
  PATNA: 'PAT',
  GUWAHATI: 'GAU',
  VARANASI: 'VNS',
  SRINAGAR: 'SXR',
  LEH: 'IXL',
  INDORE: 'IDR',
  BHOPAL: 'BHO',
  NAGPUR: 'NAG',
  COIMBATORE: 'CJB',
  THIRUVANANTHAPURAM: 'TRV',
  AMRITSAR: 'ATQ',
  DUBAI: 'DXB',
  'ABU DHABI': 'AUH',
  DOHA: 'DOH',
  SINGAPORE: 'SIN',
  BANGKOK: 'BKK',
  LONDON: 'LHR',
  PARIS: 'CDG',
  FRANKFURT: 'FRA',
  'NEW YORK': 'JFK',
  TOKYO: 'NRT',
  'KUALA LUMPUR': 'KUL',
  KATHMANDU: 'KTM',
  COLOMBO: 'CMB',
  MALE: 'MLE',
  MALDIVES: 'MLE',
  BALI: 'DPS',
};

export function resolveAirportIata(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return '';
  const parenMatch = trimmed.match(/\(([A-Z]{3})\)/);
  if (parenMatch) return parenMatch[1];
  if (/^[A-Z]{3}$/.test(trimmed)) return trimmed;
  if (CITY_TO_IATA[trimmed]) return CITY_TO_IATA[trimmed];
  for (const [city, code] of Object.entries(CITY_TO_IATA)) {
    if (trimmed.includes(city)) return code;
  }
  return trimmed.replace(/[^A-Z]/g, '').slice(0, 3);
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asStr(val: unknown): string | null {
  if (typeof val === 'string' && val.trim()) return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return null;
}

function asNum(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() && Number.isFinite(Number(val))) return Number(val);
  return null;
}

async function fetchJsonWithTimeout(url: string, headers: Record<string, string>, revalidateSec: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json', ...headers },
      signal: controller.signal,
      next: { revalidate: revalidateSec },
    });
    if (res.status === 429) {
      return { ok: false as const, status: 429, message: 'Live flight feed is busy right now. Please retry shortly.' };
    }
    if (!res.ok) {
      return { ok: false as const, status: res.status, message: 'Live flight service returned an error. Please try again.' };
    }
    const json = (await res.json()) as Record<string, unknown>;
    return { ok: true as const, json };
  } catch {
    return { ok: false as const, status: 504, message: 'Live flight request timed out. Please try again.' };
  } finally {
    clearTimeout(timer);
  }
}

/* ── Normalized Types ─────────────────────────────────────────────────── */

export interface LiveFlightStatusResult {
  provider: FlightTrackingProvider;
  flightIata: string;
  airlineName: string;
  airlineIata: string;
  status: string;
  depIata: string;
  depName: string;
  depTerminal: string | null;
  depGate: string | null;
  depTime: string | null;
  depEstimated: string | null;
  depDelayedMinutes: number | null;
  arrIata: string;
  arrName: string;
  arrTerminal: string | null;
  arrGate: string | null;
  arrBaggage: string | null;
  arrTime: string | null;
  arrEstimated: string | null;
  arrDelayedMinutes: number | null;
  durationMinutes: number | null;
  aircraftReg: string | null;
  aircraftIcao: string | null;
  lat: number | null;
  lng: number | null;
  altMeters: number | null;
  speedKmh: number | null;
}

export interface AirportBoardRow {
  flightIata: string;
  airlineIata: string;
  counterpartIata: string;
  terminal: string | null;
  gate: string | null;
  scheduledTime: string | null;
  estimatedTime: string | null;
  delayMinutes: number | null;
  status: string;
}

export interface LiveFlightFareItem {
  airline: string;
  flightNumber: string;
  origin: string;
  destination: string;
  priceInr: number;
  departureAt: string;
  returnAt: string | null;
  transfers: number;
  durationMinutes: number | null;
  bookingPath: string | null;
}

/* ── 1. AirLabs Live Flight Status ────────────────────────────────────── */

export async function fetchLiveFlightStatus(rawFlight: string): Promise<
  | { ok: true; result: LiveFlightStatusResult }
  | { ok: false; status: number; message: string }
> {
  const provider = getFlightTrackingProvider();
  const flightIata = rawFlight.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z0-9]{2,3}\d{1,5}$/.test(flightIata)) {
    return {
      ok: false,
      status: 400,
      message: 'Enter a valid flight number (e.g. 6E204, AI101, UK955, EK511).',
    };
  }

  const apiKey = (process.env.AIRLABS_API_KEY ?? '').trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      message: 'AirLabs API key (AIRLABS_API_KEY) is not configured yet in environment variables.',
    };
  }

  const base = (process.env.AIRLABS_BASE_URL ?? AIRLABS_ORIGIN).replace(/\/+$/, '');
  const endpoint = new URL('/api/v9/flight', base);
  endpoint.searchParams.set('flight_iata', flightIata);
  endpoint.searchParams.set('api_key', apiKey);

  const res = await fetchJsonWithTimeout(endpoint.toString(), {}, 60);
  if (!res.ok) return res;

  const errorObj = asRecord(res.json['error']);
  if (errorObj) {
    return {
      ok: false,
      status: 404,
      message: asStr(errorObj['message']) ?? `No live record found for flight ${flightIata}.`,
    };
  }

  const data = asRecord(res.json['response']);
  if (!data) {
    return {
      ok: false,
      status: 404,
      message: `No active or scheduled flight found right now for ${flightIata}.`,
    };
  }

  return {
    ok: true,
    result: {
      provider,
      flightIata: asStr(data['flight_iata']) ?? flightIata,
      airlineName: asStr(data['airline_name']) ?? asStr(data['airline_iata']) ?? 'Airline',
      airlineIata: asStr(data['airline_iata']) ?? flightIata.slice(0, 2),
      status: asStr(data['status']) ?? 'scheduled',
      depIata: asStr(data['dep_iata']) ?? '—',
      depName: asStr(data['dep_name']) ?? asStr(data['dep_city']) ?? asStr(data['dep_iata']) ?? '',
      depTerminal: asStr(data['dep_terminal']),
      depGate: asStr(data['dep_gate']),
      depTime: asStr(data['dep_time']),
      depEstimated: asStr(data['dep_estimated']) ?? asStr(data['dep_actual']),
      depDelayedMinutes: asNum(data['dep_delayed']) ?? asNum(data['delayed']),
      arrIata: asStr(data['arr_iata']) ?? '—',
      arrName: asStr(data['arr_name']) ?? asStr(data['arr_city']) ?? asStr(data['arr_iata']) ?? '',
      arrTerminal: asStr(data['arr_terminal']),
      arrGate: asStr(data['arr_gate']),
      arrBaggage: asStr(data['arr_baggage']),
      arrTime: asStr(data['arr_time']),
      arrEstimated: asStr(data['arr_estimated']) ?? asStr(data['arr_actual']),
      arrDelayedMinutes: asNum(data['arr_delayed']),
      durationMinutes: asNum(data['duration']),
      aircraftReg: asStr(data['reg_number']),
      aircraftIcao: asStr(data['aircraft_icao']),
      lat: asNum(data['lat']),
      lng: asNum(data['lng']),
      altMeters: asNum(data['alt']),
      speedKmh: asNum(data['speed']),
    },
  };
}

/* ── 2. AirLabs Live Airport Board (Departures / Arrivals) ────────────── */

export async function fetchAirportBoard(
  rawCode: string,
  mode: 'departures' | 'arrivals',
): Promise<
  | { ok: true; provider: FlightTrackingProvider; airportCode: string; mode: 'departures' | 'arrivals'; flights: AirportBoardRow[] }
  | { ok: false; status: number; message: string }
> {
  const provider = getFlightTrackingProvider();
  const airportCode = resolveAirportIata(rawCode);
  if (!/^[A-Z]{3}$/.test(airportCode)) {
    return {
      ok: false,
      status: 400,
      message: 'Enter a valid 3-letter airport IATA code (e.g. DEL, BOM, BLR, GOX, DXB).',
    };
  }

  const apiKey = (process.env.AIRLABS_API_KEY ?? '').trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      message: 'AirLabs API key (AIRLABS_API_KEY) is not configured yet in environment variables.',
    };
  }

  const base = (process.env.AIRLABS_BASE_URL ?? AIRLABS_ORIGIN).replace(/\/+$/, '');
  const endpoint = new URL('/api/v9/schedules', base);
  endpoint.searchParams.set(mode === 'arrivals' ? 'arr_iata' : 'dep_iata', airportCode);
  endpoint.searchParams.set('limit', '25');
  endpoint.searchParams.set('api_key', apiKey);

  const res = await fetchJsonWithTimeout(endpoint.toString(), {}, 120);
  if (!res.ok) return res;

  const errorObj = asRecord(res.json['error']);
  if (errorObj) {
    return {
      ok: false,
      status: 400,
      message: asStr(errorObj['message']) ?? 'Could not load airport schedule board.',
    };
  }

  const rows = Array.isArray(res.json['response']) ? (res.json['response'] as unknown[]) : [];
  const flights: AirportBoardRow[] = rows
    .map(asRecord)
    .filter((r): r is Record<string, unknown> => Boolean(r))
    .slice(0, 25)
    .map((r) => {
      const flightIata = asStr(r['flight_iata']) ?? asStr(r['flight_icao']) ?? '';
      const airlineIata = asStr(r['airline_iata']) ?? flightIata.slice(0, 2);
      const counterpartIata =
        mode === 'arrivals'
          ? asStr(r['dep_iata']) ?? '—'
          : asStr(r['arr_iata']) ?? '—';
      const terminal = mode === 'arrivals' ? asStr(r['arr_terminal']) : asStr(r['dep_terminal']);
      const gate = mode === 'arrivals' ? asStr(r['arr_gate']) : asStr(r['dep_gate']);
      const scheduledTime = mode === 'arrivals' ? asStr(r['arr_time']) : asStr(r['dep_time']);
      const estimatedTime =
        mode === 'arrivals'
          ? asStr(r['arr_estimated']) ?? asStr(r['arr_actual'])
          : asStr(r['dep_estimated']) ?? asStr(r['dep_actual']);
      const delayMinutes =
        mode === 'arrivals'
          ? asNum(r['arr_delayed']) ?? asNum(r['delayed'])
          : asNum(r['dep_delayed']) ?? asNum(r['delayed']);
      const status = asStr(r['status']) ?? 'scheduled';
      return {
        flightIata,
        airlineIata,
        counterpartIata,
        terminal,
        gate,
        scheduledTime,
        estimatedTime,
        delayMinutes: delayMinutes !== null ? Math.round(delayMinutes) : null,
        status,
      };
    })
    .filter((f) => Boolean(f.flightIata));

  return { ok: true, provider, airportCode, mode, flights };
}

/* ── 3. Travelpayouts Aviasales v3 Cheapest Live INR Fares ────────────── */

export async function fetchLiveFlightFares(params: {
  from: string;
  to: string;
  departDate?: string;
  returnDate?: string;
}): Promise<
  | { ok: true; provider: FlightFaresProvider; origin: string; destination: string; fares: LiveFlightFareItem[] }
  | { ok: false; status: number; message: string }
> {
  const provider = getFlightFaresProvider();
  const origin = resolveAirportIata(params.from);
  const destination = resolveAirportIata(params.to);

  if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || origin === destination) {
    return {
      ok: false,
      status: 400,
      message: 'Enter valid origin and destination cities or 3-letter IATA codes (e.g. DEL to GOX).',
    };
  }

  const token = (process.env.TRAVELPAYOUTS_API_TOKEN ?? '').trim();
  if (!token) {
    return {
      ok: false,
      status: 503,
      message: 'Travelpayouts API token (TRAVELPAYOUTS_API_TOKEN) is not configured yet in environment variables.',
    };
  }

  const endpoint = new URL(process.env.TRAVELPAYOUTS_PRICES_URL ?? TRAVELPAYOUTS_PRICES_ENDPOINT);
  endpoint.searchParams.set('origin', origin);
  endpoint.searchParams.set('destination', destination);
  endpoint.searchParams.set('currency', 'inr');
  endpoint.searchParams.set('sorting', 'price');
  endpoint.searchParams.set('limit', '12');
  endpoint.searchParams.set('token', token);
  if (params.departDate && /^\d{4}-\d{2}-\d{2}$/.test(params.departDate)) {
    endpoint.searchParams.set('departure_at', params.departDate.slice(0, 7));
  }
  if (params.returnDate && /^\d{4}-\d{2}-\d{2}$/.test(params.returnDate)) {
    endpoint.searchParams.set('return_at', params.returnDate.slice(0, 7));
  }

  const res = await fetchJsonWithTimeout(endpoint.toString(), { 'X-Access-Token': token }, 300);
  if (!res.ok) return res;

  const rawList = Array.isArray(res.json['data']) ? (res.json['data'] as unknown[]) : [];
  const fares: LiveFlightFareItem[] = rawList
    .map(asRecord)
    .filter((r): r is Record<string, unknown> => Boolean(r))
    .slice(0, 12)
    .map((r) => {
      const priceInr = asNum(r['price']) ?? 0;
      const airline = asStr(r['airline']) ?? 'Airline';
      const flightNum = asStr(r['flight_number']) ?? '';
      return {
        airline,
        flightNumber: flightNum ? `${airline}${flightNum}` : airline,
        origin: asStr(r['origin']) ?? origin,
        destination: asStr(r['destination']) ?? destination,
        priceInr: Math.round(priceInr),
        departureAt: asStr(r['departure_at']) ?? '',
        returnAt: asStr(r['return_at']),
        transfers: Math.round(asNum(r['transfers']) ?? 0),
        durationMinutes: asNum(r['duration_to']) ?? asNum(r['duration']),
        bookingPath: asStr(r['link']),
      };
    })
    .filter((f) => f.priceInr > 0);

  return { ok: true, provider, origin, destination, fares };
}
