import Link from 'next/link';
import { FIXTURE_RAIL_CATALOGUE } from '../../../../packages/rail/data/fixture-timetable.ts';
import { searchTrains, trainsBetweenStations } from '../../../../packages/rail/src/search.ts';
import { getPartnerBookingOptions } from '../../../../packages/booking/src/partners.ts';
import { TrainPassengerToolkit, type StationWeatherInfo } from './TrainPassengerToolkit';
import { CoachPositionFinder } from './CoachPositionFinder';
import type { RouteMapStop } from './RailRouteMap';
import { LazyRailRouteMap } from './LazyRailRouteMap';
import { RailSmartExtras, type UpcomingAlertStop } from './RailSmartExtras';
import { RailInteractiveTimeline, type InteractiveStopItem } from './RailInteractiveTimeline';
import { RailRecentTrains } from './RailRecentTrains';
import { RailSmartFilters } from './RailSmartFilters';
import { RailBookingPnrHub } from './RailBookingPnrHub';
import { RailLiveToolsHub } from './RailLiveToolsHub';

export const dynamic = 'force-dynamic';

interface RailPageProps {
  searchParams: Promise<{ q?: string; from?: string; to?: string; train?: string; pnr?: string }>;
}

interface RailRadarStationRef {
  code: string;
  name: string;
  lat?: number;
  lng?: number;
}

interface RailRadarHaltRef {
  stationCode: string;
  stationName: string;
  distance?: number | null;
}

interface RailRadarRouteStop {
  sequence: number;
  stationCode: string;
  stationName: string;
  status: string;
  scheduledArrival?: string | null;
  scheduledDeparture?: string | null;
  actualArrival?: string | null;
  actualDeparture?: string | null;
  arrivalDay?: number | null;
  departureDay?: number | null;
  delayArrival?: number | null;
  delayDeparture?: number | null;
  platform?: string | null;
  distance?: number | null;
  provenance?: string | null;
  lat?: number | null;
  lng?: number | null;
}

interface RailRadarLiveStatus {
  state: 'live' | 'unconfigured' | 'unavailable';
  trainName?: string;
  trainType?: string | null;
  statusText?: string;
  trackingMode?: string | null;
  delayMinutes?: number | null;
  currentStationName?: string | null;
  currentStationCode?: string | null;
  currentLocationStatus?: string | null;
  speedKmh?: number | null;
  distanceCoveredKm?: number | null;
  totalDistanceKm?: number | null;
  previousHalt?: RailRadarHaltRef | null;
  nextHalt?: RailRadarHaltRef | null;
  source?: RailRadarStationRef | null;
  destination?: RailRadarStationRef | null;
  runDays?: boolean[] | null;
  durationText?: string | null;
  returnTrain?: string | null;
  delayTrend?: 'recovering' | 'slipping' | 'steady' | null;
  progressPercent?: number | null;
  coaches?: string[];
  exceptions?: string[];
  route?: RailRadarRouteStop[];
  observedAt?: string | null;
  reason?: string;
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asNonEmptyString(val: unknown): string | null {
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function asFiniteNumber(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function formatObservedTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })
      .format(parsed)
      .toUpperCase();
  } catch {
    return iso;
  }
}

function formatClockTime(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.includes('T') || /^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      try {
        return new Intl.DateTimeFormat('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
          timeZone: 'Asia/Kolkata',
        })
          .format(parsed)
          .toUpperCase();
      } catch {
        // Fall through to regex extraction
      }
    }
  }
  const match = trimmed.match(/(\d{1,2}):(\d{2})/);
  if (match) {
    const h24 = Number(match[1]);
    const mins = match[2];
    if (Number.isFinite(h24) && h24 >= 0 && h24 <= 23) {
      const period = h24 >= 12 ? 'PM' : 'AM';
      const h12 = h24 % 12 || 12;
      return `${h12}:${mins} ${period}`;
    }
  }
  return trimmed;
}

function formatStatusLabel(raw: string | null | undefined): string {
  if (!raw) return 'Running';
  return raw
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function parseStationRef(val: unknown): RailRadarStationRef | null {
  const obj = asRecord(val);
  if (!obj) return null;
  const code = asNonEmptyString(obj['code'])?.toUpperCase() ?? '';
  const name = asNonEmptyString(obj['name']) ?? code;
  if (!code && !name) return null;
  return {
    code: code || 'IN',
    name,
    lat: asFiniteNumber(obj['lat']) ?? undefined,
    lng: asFiniteNumber(obj['lng']) ?? undefined,
  };
}

function parseHaltRef(val: unknown): RailRadarHaltRef | null {
  const obj = asRecord(val);
  if (!obj) return null;
  const stationCode = asNonEmptyString(obj['stationCode'])?.toUpperCase() ?? '';
  const stationName = asNonEmptyString(obj['stationName']) ?? stationCode;
  if (!stationCode && !stationName) return null;
  return {
    stationCode,
    stationName,
    distance: asFiniteNumber(obj['distance']),
  };
}

function parseRunDays(val: unknown): boolean[] | null {
  const dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  if (typeof val === 'string') {
    const clean = val.trim();
    if (/^[01YNyn]{7}$/.test(clean)) {
      return clean.split('').map((c) => c === '1' || c.toUpperCase() === 'Y');
    }
    const lower = clean.toLowerCase();
    if (lower === 'daily' || lower === 'all' || lower === 'all days') {
      return [true, true, true, true, true, true, true];
    }
    const flags = dayKeys.map((k) => lower.includes(k));
    return flags.some(Boolean) ? flags : null;
  }
  if (Array.isArray(val) && val.length > 0) {
    if (val.length === 7 && val.every((x) => typeof x === 'boolean' || x === 0 || x === 1)) {
      return val.map((x) => Boolean(x));
    }
    const joined = val.map((x) => String(x).toLowerCase()).join(' ');
    const flags = dayKeys.map((k) => joined.includes(k));
    return flags.some(Boolean) ? flags : null;
  }
  const obj = asRecord(val);
  if (obj) {
    const flags = dayKeys.map((k) => {
      for (const [ok, ov] of Object.entries(obj)) {
        if (ok.toLowerCase().startsWith(k)) return Boolean(ov);
      }
      return false;
    });
    return flags.some(Boolean) ? flags : null;
  }
  return null;
}

function computeDelayTrend(
  route: readonly RailRadarRouteStop[],
): 'recovering' | 'slipping' | 'steady' | null {
  const observedDelays: number[] = [];
  for (const st of route) {
    if (st.status === 'departed' || st.status === 'at-station' || st.provenance === 'observed') {
      const d = st.delayDeparture ?? st.delayArrival;
      if (d !== null && d !== undefined && Number.isFinite(d)) {
        observedDelays.push(d);
      }
    }
  }
  if (observedDelays.length < 2) return null;
  const latest = observedDelays[observedDelays.length - 1]!;
  const earlier = observedDelays[Math.max(0, observedDelays.length - 3)]!;
  const delta = latest - earlier;
  if (delta <= -3) return 'recovering';
  if (delta >= 3) return 'slipping';
  return 'steady';
}

function computeProgressPercent(
  distanceCoveredKm: number | null,
  totalDistanceKm: number | null,
  route: readonly RailRadarRouteStop[],
): number | null {
  if (
    distanceCoveredKm !== null &&
    totalDistanceKm !== null &&
    totalDistanceKm > 0
  ) {
    const pct = Math.round((distanceCoveredKm / totalDistanceKm) * 100);
    return Math.max(0, Math.min(100, pct));
  }
  if (route.length >= 2) {
    const departedCount = route.filter((s) => s.status === 'departed').length;
    const atStation = route.some((s) => s.status === 'at-station');
    if (departedCount > 0 || atStation) {
      const pct = Math.round((departedCount / (route.length - 1)) * 100);
      return Math.max(0, Math.min(100, pct));
    }
  }
  return null;
}

function describeWeatherCode(code: number): { label: string; alert: boolean } {
  if (code === 0) return { label: 'Clear Sky', alert: false };
  if (code <= 3) return { label: 'Partly Cloudy', alert: false };
  if (code === 45 || code === 48) return { label: 'Fog / Mist', alert: true };
  if (code >= 51 && code <= 67) return { label: 'Rain / Drizzle', alert: true };
  if (code >= 71 && code <= 77) return { label: 'Snow / Sleet', alert: true };
  if (code >= 80 && code <= 82) return { label: 'Rain Showers', alert: true };
  if (code >= 95) return { label: 'Thunderstorm', alert: true };
  return { label: 'Fair', alert: false };
}

async function fetchOpenMeteoWeather(
  stationName: string,
  lat: number,
  lon: number,
): Promise<StationWeatherInfo | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m`;
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 900 },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
    };
    const temp = data.current?.temperature_2m;
    const code = data.current?.weather_code;
    const wind = data.current?.wind_speed_10m;
    if (typeof temp !== 'number' || typeof code !== 'number') return null;
    const desc = describeWeatherCode(code);
    return {
      stationName,
      temperatureC: temp,
      windKmh: typeof wind === 'number' ? wind : 0,
      conditionLabel: desc.label,
      fogOrRainAlert: desc.alert,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRailRadarLiveStatus(trainNumber: string): Promise<RailRadarLiveStatus> {
  const apiKey = (process.env.RAILRADAR_API_KEY ?? '').trim();
  if (!apiKey) {
    return { state: 'unconfigured' };
  }
  if (!/^\d{5}$/.test(trainNumber)) {
    return { state: 'unavailable', reason: 'Enter a valid 5-digit Indian Railways train number.' };
  }

  const baseUrl = (process.env.RAILRADAR_BASE_URL ?? 'https://api.railradar.in').replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);

  try {
    const res = await fetch(`${baseUrl}/v1/trains/${trainNumber}/live?haltsOnly=true&includeCoordinates=true`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'X-API-Key': apiKey,
      },
      signal: controller.signal,
      next: { revalidate: 120 },
    });

    if (res.status === 404 || res.status === 204) {
      return {
        state: 'unavailable',
        reason: 'No active live GPS signal for this train right now.',
      };
    }
    if (!res.ok) {
      return {
        state: 'unavailable',
        reason: `Live feed temporarily unavailable (HTTP ${res.status}).`,
      };
    }

    const raw = (await res.json()) as {
      success?: boolean;
      data?: Record<string, unknown>;
      meta?: { timestamp?: string };
    };

    const payload = (raw && typeof raw === 'object' && raw.data && typeof raw.data === 'object'
      ? raw.data
      : raw) as Record<string, unknown>;

    const trainMeta = asRecord(payload['train']);
    const currentLoc = asRecord(payload['currentLocation']);

    const trainName =
      asNonEmptyString(payload['trainName']) ?? asNonEmptyString(trainMeta?.['name']) ?? undefined;
    const trainType = asNonEmptyString(trainMeta?.['type']) ?? asNonEmptyString(trainMeta?.['category']);
    const statusText = asNonEmptyString(payload['status']) ?? 'running';
    const trackingMode = asNonEmptyString(payload['trackingMode']);

    const delayRaw =
      asFiniteNumber(payload['delayMinutes']) ?? asFiniteNumber(currentLoc?.['delayMinutes']);
    const delayMinutes = delayRaw !== null ? Math.round(delayRaw) : null;

    const currentStationName =
      asNonEmptyString(currentLoc?.['stationName']) ??
      asNonEmptyString(payload['currentStationName']) ??
      asNonEmptyString(payload['currentStation']);
    const currentStationCode =
      asNonEmptyString(currentLoc?.['stationCode'])?.toUpperCase() ??
      asNonEmptyString(payload['currentStationCode'])?.toUpperCase() ??
      null;
    const currentLocationStatus = asNonEmptyString(currentLoc?.['status']);
    const speedKmh =
      asFiniteNumber(currentLoc?.['speedKmh']) ?? asFiniteNumber(trainMeta?.['avgSpeed']);
    const distanceCoveredKm = asFiniteNumber(currentLoc?.['distanceFromOriginKm']);
    const totalDistanceKm = asFiniteNumber(trainMeta?.['distance']);

    const previousHalt = parseHaltRef(payload['previousHalt']);
    const nextHalt = parseHaltRef(payload['nextHalt']);
    const source = parseStationRef(trainMeta?.['source']);
    const destination = parseStationRef(trainMeta?.['destination']);

    const returnTrainRaw = trainMeta?.['returnTrain'];
    const returnTrain =
      typeof returnTrainRaw === 'string' && /^\d{5}$/.test(returnTrainRaw.trim())
        ? returnTrainRaw.trim()
        : typeof returnTrainRaw === 'number' && Number.isFinite(returnTrainRaw)
          ? String(returnTrainRaw)
          : null;

    const durationRaw = trainMeta?.['duration'];
    const durationText =
      typeof durationRaw === 'string' && durationRaw.trim()
        ? durationRaw.trim()
        : typeof durationRaw === 'number' && Number.isFinite(durationRaw) && durationRaw > 0
          ? `${Math.floor(durationRaw / 60)}h ${Math.round(durationRaw % 60)}m`
          : null;

    const runDays = parseRunDays(trainMeta?.['runDays']);

    const coachPositionRaw = asNonEmptyString(trainMeta?.['coachPosition']);
    const coaches = coachPositionRaw
      ? coachPositionRaw
          .split(/[-\s,]+/)
          .map((c) => c.trim())
          .filter(Boolean)
      : [];

    const exceptionsRaw = Array.isArray(payload['exceptions']) ? payload['exceptions'] : [];
    const exceptions = exceptionsRaw
      .map((item) => {
        if (typeof item === 'string' && item.trim()) return item.trim();
        const rec = asRecord(item);
        return (
          asNonEmptyString(rec?.['message']) ??
          asNonEmptyString(rec?.['description']) ??
          asNonEmptyString(rec?.['type'])
        );
      })
      .filter((x): x is string => Boolean(x));

    const routeRaw = Array.isArray(payload['route']) ? payload['route'] : [];
    const route: RailRadarRouteStop[] = [];
    for (let idx = 0; idx < routeRaw.length; idx += 1) {
      const rec = asRecord(routeRaw[idx]);
      if (!rec) continue;
      const stationCode = asNonEmptyString(rec['stationCode'])?.toUpperCase() ?? '';
      const stationName = asNonEmptyString(rec['stationName']) ?? stationCode;
      if (!stationCode && !stationName) continue;
      const platformVal = rec['platform'];
      const platform =
        typeof platformVal === 'number' && Number.isFinite(platformVal)
          ? String(platformVal)
          : asNonEmptyString(platformVal);
      const coordsObj = asRecord(rec['coordinates']) ?? asRecord(rec['location']);
      const lat =
        asFiniteNumber(rec['lat']) ??
        asFiniteNumber(rec['latitude']) ??
        asFiniteNumber(coordsObj?.['lat']) ??
        asFiniteNumber(coordsObj?.['latitude']);
      const lng =
        asFiniteNumber(rec['lng']) ??
        asFiniteNumber(rec['lon']) ??
        asFiniteNumber(rec['longitude']) ??
        asFiniteNumber(coordsObj?.['lng']) ??
        asFiniteNumber(coordsObj?.['lon']) ??
        asFiniteNumber(coordsObj?.['longitude']);
      route.push({
        sequence: asFiniteNumber(rec['sequence']) ?? idx + 1,
        stationCode,
        stationName,
        status: asNonEmptyString(rec['status']) ?? 'upcoming',
        scheduledArrival: formatClockTime(asNonEmptyString(rec['scheduledArrival'])),
        scheduledDeparture: formatClockTime(asNonEmptyString(rec['scheduledDeparture'])),
        actualArrival: formatClockTime(asNonEmptyString(rec['actualArrival'])),
        actualDeparture: formatClockTime(asNonEmptyString(rec['actualDeparture'])),
        arrivalDay: asFiniteNumber(rec['arrivalDay']),
        departureDay: asFiniteNumber(rec['departureDay']),
        delayArrival: asFiniteNumber(rec['delayArrival']),
        delayDeparture: asFiniteNumber(rec['delayDeparture']),
        platform,
        distance: asFiniteNumber(rec['distance']),
        provenance: asNonEmptyString(rec['provenance']),
        lat,
        lng,
      });
    }

    const observedAt =
      asNonEmptyString(payload['lastUpdatedAt']) ??
      asNonEmptyString(payload['observedAt']) ??
      asNonEmptyString(payload['lastUpdated']) ??
      asNonEmptyString(raw.meta?.timestamp) ??
      null;

    const delayTrend = computeDelayTrend(route);
    const progressPercent = computeProgressPercent(distanceCoveredKm, totalDistanceKm, route);

    return {
      state: 'live',
      trainName,
      trainType,
      statusText,
      trackingMode,
      delayMinutes,
      currentStationName,
      currentStationCode,
      currentLocationStatus,
      speedKmh: speedKmh !== null ? Math.round(speedKmh) : null,
      distanceCoveredKm: distanceCoveredKm !== null ? Math.round(distanceCoveredKm) : null,
      totalDistanceKm: totalDistanceKm !== null ? Math.round(totalDistanceKm) : null,
      previousHalt,
      nextHalt,
      source,
      destination,
      runDays,
      durationText,
      returnTrain,
      delayTrend,
      progressPercent,
      coaches,
      exceptions,
      route,
      observedAt,
    };
  } catch {
    return {
      state: 'unavailable',
      reason: 'Live feed timed out. Showing verified timetable below.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export default async function RailPage({ searchParams }: RailPageProps) {
  const { q = '', from = '', to = '', train = '', pnr = '' } = await searchParams;
  const trimmedQ = q.trim();
  const isDirectFiveDigitQuery = /^\d{5}$/.test(trimmedQ);
  const requestedTrainNumber = train.trim() || (isDirectFiveDigitQuery ? trimmedQ : '');

  const searchResults = trimmedQ ? searchTrains(FIXTURE_RAIL_CATALOGUE, trimmedQ) : [];
  const betweenResults =
    from.trim() && to.trim() ? trainsBetweenStations(FIXTURE_RAIL_CATALOGUE, from, to) : [];

  const matchedFixtureTrain = requestedTrainNumber
    ? FIXTURE_RAIL_CATALOGUE.trains.find((t) => t.trainNumber === requestedTrainNumber) ?? null
    : null;

  const selectedTrain = matchedFixtureTrain;
  const activeTrainNumber = requestedTrainNumber;

  // Strict Quota Protection: NEVER call RailRadar automatically on /rail load.
  // Only fetch live status when the user explicitly searches or taps a train.
  const liveStatus: RailRadarLiveStatus = activeTrainNumber
    ? await fetchRailRadarLiveStatus(activeTrainNumber)
    : { state: 'unconfigured' };

  const fixtureDestStation = selectedTrain
    ? FIXTURE_RAIL_CATALOGUE.stations.find((s) => s.code === selectedTrain.destinationCode) ?? null
    : null;

  const weatherTarget =
    liveStatus.destination &&
    typeof liveStatus.destination.lat === 'number' &&
    typeof liveStatus.destination.lng === 'number'
      ? {
          name: liveStatus.destination.name,
          lat: liveStatus.destination.lat,
          lon: liveStatus.destination.lng,
        }
      : fixtureDestStation &&
          typeof fixtureDestStation.lat === 'number' &&
          typeof fixtureDestStation.lon === 'number'
        ? {
            name: fixtureDestStation.name,
            lat: fixtureDestStation.lat,
            lon: fixtureDestStation.lon,
          }
        : null;

  const currentRouteStop =
    liveStatus.route?.find(
      (s) =>
        s.status === 'at-station' ||
        (liveStatus.currentStationCode !== null && s.stationCode === liveStatus.currentStationCode),
    ) ?? null;

  const currentWeatherTarget =
    currentRouteStop &&
    typeof currentRouteStop.lat === 'number' &&
    typeof currentRouteStop.lng === 'number' &&
    currentRouteStop.stationCode !== (liveStatus.destination?.code ?? selectedTrain?.destinationCode)
      ? {
          name: currentRouteStop.stationName,
          lat: currentRouteStop.lat,
          lon: currentRouteStop.lng,
        }
      : null;

  const [destinationWeather, currentAreaWeather] = await Promise.all([
    weatherTarget
      ? fetchOpenMeteoWeather(weatherTarget.name, weatherTarget.lat, weatherTarget.lon)
      : Promise.resolve(null),
    currentWeatherTarget
      ? fetchOpenMeteoWeather(
          currentWeatherTarget.name,
          currentWeatherTarget.lat,
          currentWeatherTarget.lon,
        )
      : Promise.resolve(null),
  ]);

  const effectiveOriginCode = liveStatus.source?.code ?? selectedTrain?.originCode ?? 'IN';
  const effectiveDestCode = liveStatus.destination?.code ?? selectedTrain?.destinationCode ?? 'IN';
  const effectiveDestName =
    liveStatus.destination?.name ?? fixtureDestStation?.name ?? selectedTrain?.destinationCode ?? 'Destination';

  const trainPartners = getPartnerBookingOptions('trains', {
    from: effectiveOriginCode !== 'IN' ? effectiveOriginCode : undefined,
    to: effectiveDestCode !== 'IN' ? effectiveDestCode : undefined,
  });

  const liveStops = liveStatus.route && liveStatus.route.length > 0 ? liveStatus.route : null;
  const formattedObservedAt = formatObservedTime(liveStatus.observedAt);

  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--rail">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">INDIAN RAILWAYS</span>
          <span className="etn-trust-badge etn-trust-badge--official">
            {liveStatus.state === 'live' ? 'LIVE TRACKING ACTIVE' : 'ZERO ADS · OFFICIAL LINKS'}
          </span>
        </div>
        <h1>Trains, PNR Status &amp; Live Tracking</h1>
        <p className="etn-mode-banner-sub">
          Check PNR, book official tickets, track any 5-digit train live, or view station boards — all in one clean workspace.
        </p>

        <nav className="etn-hero-jump-row" aria-label="Rail sections">
          <a href="#rail-pnr-booking" className="etn-hero-jump-pill">
            01 · PNR &amp; Booking
          </a>
          <a href="#rail-live-tracker" className="etn-hero-jump-pill">
            02 · Live Train Tracker
          </a>
          <a href="#rail-live-tools" className="etn-hero-jump-pill">
            03 · Station Board &amp; Alerts
          </a>
        </nav>
      </section>

      <div className="etn-rail-section-block" id="rail-pnr-booking">
        <div className="etn-rail-section-eyebrow">01 · PNR Status &amp; Official Ticket Booking</div>
        <RailBookingPnrHub initialPnr={pnr} initialFrom={from} initialTo={to} />
      </div>

      <div className="etn-rail-section-block" id="rail-live-tracker">
        <div className="etn-rail-section-eyebrow">02 · Live Train Tracker &amp; Route Timetable</div>
        <div className="etn-split-workspace">
        <div className="etn-stack-col">
          <form method="GET" action="/rail" className="etn-panel-card">
            <div className="etn-panel-head">
              <div>
                <h2>Track Any Train (5-Digit Number)</h2>
                <p>Enter any 5-digit Indian train number (e.g. 12951, 12919) or search by name.</p>
              </div>
            </div>
            <div className="etn-inline-form">
              <input
                type="text"
                name="q"
                defaultValue={q}
                placeholder="e.g. 12951, 12919, Rajdhani"
                aria-label="Search trains by number, name, or station"
                className="etn-input"
              />
              <button type="submit" className="etn-btn-primary">
                Track
              </button>
            </div>
            <RailSmartFilters
              trains={FIXTURE_RAIL_CATALOGUE.trains.map((t) => ({
                trainNumber: t.trainNumber,
                name: t.name,
                originCode: t.originCode,
                destinationCode: t.destinationCode,
              }))}
              activeTrainNumber={activeTrainNumber}
            />
            <RailRecentTrains
              currentTrainNumber={activeTrainNumber || undefined}
              currentTrainName={liveStatus.trainName ?? selectedTrain?.name}
              currentRouteLabel={
                effectiveOriginCode !== 'IN' && effectiveDestCode !== 'IN'
                  ? `${effectiveOriginCode}→${effectiveDestCode}`
                  : undefined
              }
            />
            {trimmedQ && !isDirectFiveDigitQuery && (
              <div className="etn-result-box">
                {searchResults.length === 0 ? (
                  <p className="etn-empty-msg">
                    No sample schedule matched &ldquo;{q}&rdquo;. Enter a 5-digit train number to
                    check live running status.
                  </p>
                ) : (
                  <ul className="etn-result-list">
                    {searchResults.map((hit) => (
                      <li key={hit.trainNumber}>
                        <Link href={`/rail?train=${hit.trainNumber}`} className="etn-result-link">
                          <strong>{hit.trainNumber}</strong> — {hit.name}
                          <span>
                            {hit.originCode} → {hit.destinationCode} · matched by {hit.matchedBy}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </form>

          <form method="GET" action="/rail" className="etn-panel-card">
            <div className="etn-panel-head">
              <div>
                <h2>Trains Between Stations</h2>
                <p>Check direct train corridors in the schedule directory.</p>
              </div>
            </div>
            <div className="etn-planner-form-grid">
              <label className="etn-planner-field">
                <span>From Code</span>
                <input
                  type="text"
                  name="from"
                  defaultValue={from}
                  placeholder="e.g. MMCT"
                  aria-label="From station"
                />
              </label>
              <label className="etn-planner-field">
                <span>To Code</span>
                <input
                  type="text"
                  name="to"
                  defaultValue={to}
                  placeholder="e.g. NDLS"
                  aria-label="To station"
                />
              </label>
              <div className="etn-planner-actions">
                <button type="submit" className="etn-btn-primary">
                  Find Trains
                </button>
              </div>
            </div>
            {from.trim() && to.trim() && (
              <div className="etn-result-box">
                {betweenResults.length === 0 ? (
                  <p className="etn-empty-msg">
                    No direct trains found from {from} to {to} in the sample directory.
                  </p>
                ) : (
                  <ul className="etn-result-list">
                    {betweenResults.map((item) => (
                      <li key={item.trainNumber}>
                        <Link href={`/rail?train=${item.trainNumber}`} className="etn-result-link">
                          <strong>{item.trainNumber}</strong> — {item.name}
                          <span>
                            {item.from.stationCode} {item.from.scheduledDeparture ?? ''} →{' '}
                            {item.to.stationCode} {item.to.scheduledArrival ?? ''} ·{' '}
                            {item.distanceKm} km
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </form>
        </div>

        <aside className="etn-panel-card etn-panel-card--sheet" aria-label="Train Running Status & Stop Timeline">
          {activeTrainNumber ? (
            <>
              <div className="etn-panel-head">
                <div>
                  <h2>
                    {activeTrainNumber} —{' '}
                    {liveStatus.trainName ?? selectedTrain?.name ?? 'Indian Railways Train'}
                  </h2>
                  <p>
                    {effectiveOriginCode !== 'IN' && effectiveDestCode !== 'IN'
                      ? `${effectiveOriginCode} → ${effectiveDestCode}`
                      : 'Indian Railways'}
                    {liveStops
                      ? ` · ${liveStops.length} live halts`
                      : selectedTrain
                        ? ` · ${selectedTrain.stops.length} scheduled stops`
                        : ''}
                    {liveStatus.trainType ? ` · ${liveStatus.trainType}` : ''}
                  </p>
                </div>
              </div>

              {liveStatus.state === 'live' ? (
                <div className="etn-rail-live-box">
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.45rem',
                    }}
                  >
                    <span className="etn-trust-badge etn-trust-badge--official">
                      LIVE GPS
                    </span>
                    <strong style={{ color: '#800020', fontSize: '0.88rem' }}>
                      {liveStatus.delayMinutes === null || liveStatus.delayMinutes === undefined
                        ? formatStatusLabel(liveStatus.statusText)
                        : liveStatus.delayMinutes <= 0
                          ? 'On Time'
                          : `Delayed +${liveStatus.delayMinutes} min`}
                    </strong>
                  </div>

                  {liveStatus.exceptions && liveStatus.exceptions.length > 0 && (
                    <div
                      style={{
                        marginTop: '0.5rem',
                        padding: '0.45rem 0.65rem',
                        borderRadius: '8px',
                        background: '#800020',
                        color: '#F7F7F7',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                      }}
                    >
                      Alert: {liveStatus.exceptions.join(' · ')}
                    </div>
                  )}

                  <div className="etn-rail-live-grid">
                    <div className="etn-rail-stat-tile">
                      <span className="etn-rail-stat-label">Current Station</span>
                      <span className="etn-rail-stat-value">
                        {liveStatus.currentStationName
                          ? `${liveStatus.currentStationName}${liveStatus.currentStationCode ? ` (${liveStatus.currentStationCode})` : ''}`
                          : liveStatus.currentStationCode ?? formatStatusLabel(liveStatus.statusText)}
                      </span>
                      {liveStatus.currentLocationStatus && (
                        <span className="etn-rail-stat-sub">
                          {formatStatusLabel(liveStatus.currentLocationStatus)}
                        </span>
                      )}
                    </div>

                    <div className="etn-rail-stat-tile">
                      <span className="etn-rail-stat-label">
                        {liveStatus.nextHalt ? 'Next Halt' : 'Previous Halt'}
                      </span>
                      <span className="etn-rail-stat-value">
                        {liveStatus.nextHalt
                          ? `${liveStatus.nextHalt.stationName} (${liveStatus.nextHalt.stationCode})`
                          : liveStatus.previousHalt
                            ? `${liveStatus.previousHalt.stationName} (${liveStatus.previousHalt.stationCode})`
                            : 'Check timeline'}
                      </span>
                      {liveStatus.previousHalt && liveStatus.nextHalt && (
                        <span className="etn-rail-stat-sub">
                          Prev: {liveStatus.previousHalt.stationCode}
                        </span>
                      )}
                    </div>

                    <div className="etn-rail-stat-tile">
                      <span className="etn-rail-stat-label">Speed &amp; Distance</span>
                      <span className="etn-rail-stat-value">
                        {liveStatus.speedKmh !== null && liveStatus.speedKmh !== undefined
                          ? `${liveStatus.speedKmh} km/h`
                          : formatStatusLabel(liveStatus.statusText)}
                      </span>
                      {liveStatus.distanceCoveredKm !== null &&
                        liveStatus.distanceCoveredKm !== undefined && (
                          <span className="etn-rail-stat-sub">
                            {liveStatus.distanceCoveredKm} km
                            {liveStatus.totalDistanceKm ? ` / ${liveStatus.totalDistanceKm} km` : ' covered'}
                          </span>
                        )}
                    </div>

                    <div className="etn-rail-stat-tile">
                      <span className="etn-rail-stat-label">Running Status</span>
                      <span className="etn-rail-stat-value">
                        {formatStatusLabel(liveStatus.statusText)}
                      </span>
                      <span className="etn-rail-stat-sub">
                        {formattedObservedAt ? `Updated ${formattedObservedAt} IST` : 'Cached 2 min'}
                      </span>
                    </div>
                  </div>

                  {liveStatus.progressPercent !== null && liveStatus.progressPercent !== undefined && (
                    <div className="etn-progress-wrap" aria-label="Journey progress">
                      <div className="etn-progress-head">
                        <span>
                          Journey {liveStatus.progressPercent}% complete
                          {liveStatus.totalDistanceKm !== null &&
                          liveStatus.totalDistanceKm !== undefined &&
                          liveStatus.distanceCoveredKm !== null &&
                          liveStatus.distanceCoveredKm !== undefined
                            ? ` · ${Math.max(0, liveStatus.totalDistanceKm - liveStatus.distanceCoveredKm)} km left`
                            : ''}
                        </span>
                        {liveStatus.delayTrend && (
                          <span
                            className={`etn-trend-pill ${
                              liveStatus.delayTrend === 'slipping' ? 'etn-trend-pill--slipping' : ''
                            }`}
                          >
                            {liveStatus.delayTrend === 'recovering'
                              ? 'Recovering Time ↓'
                              : liveStatus.delayTrend === 'slipping'
                                ? 'Delay Rising ↑'
                                : 'Holding Pace →'}
                          </span>
                        )}
                      </div>
                      <div className="etn-progress-track">
                        <div
                          className="etn-progress-fill"
                          style={{ width: `${liveStatus.progressPercent}%` }}
                        />
                        <div
                          className="etn-progress-marker"
                          style={{ left: `${Math.min(96, Math.max(4, liveStatus.progressPercent))}%` }}
                          aria-hidden="true"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="4" y="3" width="16" height="14" rx="3" />
                            <path d="M4 11h16" />
                            <path d="M12 3v8" />
                            <path d="m8 19-2 3" />
                            <path d="m16 19 2 3" />
                          </svg>
                        </div>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: '#5A5A60',
                          marginTop: '0.25rem',
                        }}
                      >
                        <span>{effectiveOriginCode}</span>
                        <span>{effectiveDestCode}</span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="etn-status-strip">
                  <div>
                    <span className="etn-trust-badge etn-trust-badge--unavailable">
                      {liveStatus.state === 'unconfigured' ? 'SCHEDULED VIEW' : 'LIVE UNAVAILABLE'}
                    </span>
                    <p className="etn-status-strip-text">
                      {liveStatus.state === 'unconfigured'
                        ? 'Live GPS is currently unavailable for this train. Showing the verified timetable below.'
                        : liveStatus.reason ?? 'No live signal available right now.'}
                    </p>
                  </div>
                  <div>
                    <span className="etn-trust-badge etn-trust-badge--scheduled">SCHEDULED</span>
                    <p className="etn-status-strip-text">
                      Stop timings below are based on the official train schedule.
                    </p>
                  </div>
                </div>
              )}

              {(liveStatus.runDays || liveStatus.returnTrain || liveStatus.durationText) && (
                <div className="etn-rundays-card" aria-label="Train Schedule Days and Return Train">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
                    {liveStatus.runDays && (
                      <div className="etn-rundays-row" aria-label="Running days">
                        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, idx) => (
                          <span
                            key={`${label}-${idx}`}
                            className={`etn-runday-pill ${
                              liveStatus.runDays?.[idx] ? 'etn-runday-pill--on' : ''
                            }`}
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                    )}
                    {liveStatus.durationText && (
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#5A5A60' }}>
                        Journey Time: {liveStatus.durationText}
                      </span>
                    )}
                  </div>
                  {liveStatus.returnTrain && (
                    <Link
                      href={`/rail?train=${liveStatus.returnTrain}`}
                      className="etn-filter-chip etn-filter-chip--active"
                    >
                      Track Return {liveStatus.returnTrain} →
                    </Link>
                  )}
                </div>
              )}

              {liveStatus.coaches && liveStatus.coaches.length > 0 && (
                <CoachPositionFinder trainNumber={activeTrainNumber} coaches={liveStatus.coaches} />
              )}

              {(() => {
                const mapStops: RouteMapStop[] = [];
                if (liveStops && liveStops.length > 0) {
                  for (const st of liveStops) {
                    if (typeof st.lat === 'number' && typeof st.lng === 'number') {
                      const isCurr =
                        st.status === 'at-station' ||
                        (liveStatus.currentStationCode !== null &&
                          liveStatus.currentStationCode === st.stationCode);
                      mapStops.push({
                        stationCode: st.stationCode,
                        stationName: st.stationName,
                        lat: st.lat,
                        lng: st.lng,
                        status: isCurr
                          ? 'current'
                          : st.status === 'departed'
                            ? 'departed'
                            : 'upcoming',
                        distanceKm: st.distance,
                        platform: st.platform,
                        arrival: st.actualArrival ?? st.scheduledArrival,
                        departure: st.actualDeparture ?? st.scheduledDeparture,
                        delayMinutes: st.delayDeparture ?? st.delayArrival,
                      });
                    }
                  }
                }
                if (mapStops.length < 2 && selectedTrain) {
                  for (const st of selectedTrain.stops) {
                    const meta = FIXTURE_RAIL_CATALOGUE.stations.find(
                      (s) => s.code === st.stationCode,
                    );
                    if (meta && typeof meta.lat === 'number' && typeof meta.lon === 'number') {
                      mapStops.push({
                        stationCode: st.stationCode,
                        stationName: st.stationName,
                        lat: meta.lat,
                        lng: meta.lon,
                        status: 'upcoming',
                        distanceKm: st.distanceKm,
                        arrival: formatClockTime(st.scheduledArrival),
                        departure: formatClockTime(st.scheduledDeparture),
                      });
                    }
                  }
                }
                return mapStops.length >= 2 ? (
                  <LazyRailRouteMap trainNumber={activeTrainNumber} stops={mapStops} />
                ) : null;
              })()}

              <TrainPassengerToolkit
                trainNumber={activeTrainNumber}
                trainName={liveStatus.trainName ?? selectedTrain?.name ?? `Train ${activeTrainNumber}`}
                originCode={effectiveOriginCode}
                destinationCode={effectiveDestCode}
                destinationName={effectiveDestName}
                liveSummary={
                  liveStatus.state === 'live'
                    ? [
                        formatStatusLabel(liveStatus.statusText),
                        liveStatus.delayMinutes !== null && liveStatus.delayMinutes !== undefined
                          ? liveStatus.delayMinutes <= 0
                            ? 'On Time'
                            : `Delayed +${liveStatus.delayMinutes} min`
                          : null,
                        liveStatus.currentStationName
                          ? `At ${liveStatus.currentStationName}${liveStatus.currentStationCode ? ` (${liveStatus.currentStationCode})` : ''}`
                          : null,
                        liveStatus.nextHalt
                          ? `Next: ${liveStatus.nextHalt.stationName} (${liveStatus.nextHalt.stationCode})`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : null
                }
                currentWeather={currentAreaWeather}
                weather={destinationWeather}
                partnerOptions={trainPartners}
              />

              {(() => {
                const upcomingForAlarm: UpcomingAlertStop[] = liveStops
                  ? liveStops
                      .filter((s) => s.status !== 'departed')
                      .map((s) => ({
                        stationCode: s.stationCode,
                        stationName: s.stationName,
                        etaText: s.actualArrival ?? s.scheduledArrival ?? null,
                      }))
                  : selectedTrain
                    ? selectedTrain.stops.map((s) => ({
                        stationCode: s.stationCode,
                        stationName: s.stationName,
                        etaText: formatClockTime(s.scheduledArrival),
                      }))
                    : [];
                return (
                  <RailSmartExtras
                    trainNumber={activeTrainNumber}
                    upcomingStops={upcomingForAlarm}
                  />
                );
              })()}

              {(() => {
                const interactiveStops: InteractiveStopItem[] = liveStops
                  ? liveStops.map((st) => {
                      const isCurrent =
                        st.status === 'at-station' ||
                        (liveStatus.currentStationCode !== null &&
                          liveStatus.currentStationCode === st.stationCode);
                      return {
                        sequence: st.sequence,
                        stationCode: st.stationCode,
                        stationName: st.stationName,
                        status: isCurrent
                          ? 'current'
                          : st.status === 'departed'
                            ? 'departed'
                            : 'upcoming',
                        scheduledArrival: st.scheduledArrival,
                        scheduledDeparture: st.scheduledDeparture,
                        actualArrival: st.actualArrival,
                        actualDeparture: st.actualDeparture,
                        delayMinutes: st.delayDeparture ?? st.delayArrival ?? null,
                        platform: st.platform,
                        distanceKm: st.distance,
                        day: st.arrivalDay ?? st.departureDay ?? null,
                      };
                    })
                  : selectedTrain
                    ? selectedTrain.stops.map((st, idx) => ({
                        sequence: idx + 1,
                        stationCode: st.stationCode,
                        stationName: st.stationName,
                        status: 'upcoming' as const,
                        scheduledArrival: formatClockTime(st.scheduledArrival),
                        scheduledDeparture: formatClockTime(st.scheduledDeparture),
                        actualArrival: null,
                        actualDeparture: null,
                        delayMinutes: null,
                        platform: null,
                        distanceKm: st.distanceKm,
                        day: st.day,
                      }))
                    : [];

                return (
                  <RailInteractiveTimeline
                    trainNumber={activeTrainNumber}
                    stops={interactiveStops}
                    currentDistanceKm={liveStatus.distanceCoveredKm}
                    isLive={Boolean(liveStops)}
                  />
                );
              })()}

              <div className="etn-honest-callout">
                <strong>Note:</strong> Live running updates refresh every 2 minutes. Please verify
                critical boarding timings on official IRCTC / NTES. Weather data via Open-Meteo.
              </div>
            </>
          ) : (
            <div className="etn-rail-idle-card">
              <span className="etn-trust-badge etn-trust-badge--official">
                LIVE TRAIN TRACKER
              </span>
              <h2 className="etn-rail-idle-title">Ready to Track Any Indian Train</h2>
              <p className="etn-rail-idle-sub">
                Enter any 5-digit Indian Railways train number and tap <strong>Track</strong>, or
                choose a popular train below.
              </p>
              <div className="etn-rail-idle-actions">
                <Link href="/rail?train=12951" className="etn-filter-chip etn-filter-chip--active">
                  Try 12951 · Tejas Rajdhani →
                </Link>
                <Link href="/rail?train=12035" className="etn-filter-chip">
                  Try 12035 · Jan Shatabdi →
                </Link>
                <Link href="/rail?train=12919" className="etn-filter-chip">
                  Try 12919 · Malwa Express →
                </Link>
              </div>
            </div>
          )}
        </aside>
        </div>
      </div>

      <div className="etn-rail-section-block" id="rail-live-tools">
        <div className="etn-rail-section-eyebrow">03 · Live Station Board, Cancelled Trains &amp; Punctuality</div>
        <RailLiveToolsHub initialTrainNumber={activeTrainNumber ?? ''} />
      </div>
    </div>
  );
}
