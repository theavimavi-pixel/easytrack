import Link from 'next/link';
import { FIXTURE_RAIL_CATALOGUE } from '../../../../packages/rail/data/fixture-timetable.ts';
import { searchTrains, trainsBetweenStations } from '../../../../packages/rail/src/search.ts';
import { getPartnerBookingOptions } from '../../../../packages/booking/src/partners.ts';
import { TrainPassengerToolkit, type StationWeatherInfo } from './TrainPassengerToolkit';

export const dynamic = 'force-dynamic';

interface RailPageProps {
  searchParams: Promise<{ q?: string; from?: string; to?: string; train?: string }>;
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
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    }).format(parsed);
  } catch {
    return iso;
  }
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
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(`${baseUrl}/v1/trains/${trainNumber}/live?haltsOnly=true`, {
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
      route.push({
        sequence: asFiniteNumber(rec['sequence']) ?? idx + 1,
        stationCode,
        stationName,
        status: asNonEmptyString(rec['status']) ?? 'upcoming',
        scheduledArrival: asNonEmptyString(rec['scheduledArrival']),
        scheduledDeparture: asNonEmptyString(rec['scheduledDeparture']),
        actualArrival: asNonEmptyString(rec['actualArrival']),
        actualDeparture: asNonEmptyString(rec['actualDeparture']),
        arrivalDay: asFiniteNumber(rec['arrivalDay']),
        departureDay: asFiniteNumber(rec['departureDay']),
        delayArrival: asFiniteNumber(rec['delayArrival']),
        delayDeparture: asFiniteNumber(rec['delayDeparture']),
        platform,
        distance: asFiniteNumber(rec['distance']),
        provenance: asNonEmptyString(rec['provenance']),
      });
    }

    const observedAt =
      asNonEmptyString(payload['lastUpdatedAt']) ??
      asNonEmptyString(payload['observedAt']) ??
      asNonEmptyString(payload['lastUpdated']) ??
      asNonEmptyString(raw.meta?.timestamp) ??
      null;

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
  const { q = '', from = '', to = '', train = '' } = await searchParams;
  const trimmedQ = q.trim();
  const isDirectFiveDigitQuery = /^\d{5}$/.test(trimmedQ);
  const requestedTrainNumber = train.trim() || (isDirectFiveDigitQuery ? trimmedQ : '');

  const searchResults = trimmedQ ? searchTrains(FIXTURE_RAIL_CATALOGUE, trimmedQ) : [];
  const betweenResults =
    from.trim() && to.trim() ? trainsBetweenStations(FIXTURE_RAIL_CATALOGUE, from, to) : [];

  const matchedFixtureTrain = requestedTrainNumber
    ? FIXTURE_RAIL_CATALOGUE.trains.find((t) => t.trainNumber === requestedTrainNumber) ?? null
    : null;

  const selectedTrain =
    matchedFixtureTrain ??
    (requestedTrainNumber ? null : FIXTURE_RAIL_CATALOGUE.trains[0] ?? null);

  const activeTrainNumber = selectedTrain?.trainNumber ?? requestedTrainNumber;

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

  const destinationWeather = weatherTarget
    ? await fetchOpenMeteoWeather(weatherTarget.name, weatherTarget.lat, weatherTarget.lon)
    : null;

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
          <span className="etn-banner-chip">RAILWAYS &amp; TRAINS</span>
          <span className="etn-trust-badge etn-trust-badge--official">
            {liveStatus.state === 'live' ? 'RAILRADAR LIVE ACTIVE' : 'ZERO ADS · LAST-MILE READY'}
          </span>
        </div>
        <h1>Train Search, Live Status &amp; Last-Mile Connect</h1>
        <p className="etn-mode-banner-sub">
          Track any 5-digit Indian Railways train live, inspect stop timelines, destination fog
          alerts, offline coach cards, and direct Metro/City Bus connections.
        </p>

        <div className="etn-filter-row" aria-label="Quick Train Selector">
          {FIXTURE_RAIL_CATALOGUE.trains.map((t) => (
            <Link
              key={t.trainNumber}
              href={`/rail?train=${t.trainNumber}`}
              className={`etn-filter-chip ${
                activeTrainNumber === t.trainNumber ? 'etn-filter-chip--active' : ''
              }`}
            >
              {t.trainNumber} · {t.originCode}→{t.destinationCode}
            </Link>
          ))}
        </div>
      </section>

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
                      LIVE · RAILRADAR GPS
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
                </div>
              ) : (
                <div className="etn-status-strip">
                  <div>
                    <span className="etn-trust-badge etn-trust-badge--unavailable">
                      {liveStatus.state === 'unconfigured' ? 'LIVE KEY NOT SET' : 'LIVE UNAVAILABLE'}
                    </span>
                    <p className="etn-status-strip-text">
                      {liveStatus.state === 'unconfigured'
                        ? 'Add RAILRADAR_API_KEY in Cloudflare Workers Secrets to activate real-time running status — we never simulate positions.'
                        : liveStatus.reason ?? 'No live signal available right now.'}
                    </p>
                  </div>
                  <div>
                    <span className="etn-trust-badge etn-trust-badge--scheduled">SCHEDULED</span>
                    <p className="etn-status-strip-text">
                      Stop timeline below is clearly separated from live GPS per EasyTrackNow Trust
                      Contract.
                    </p>
                  </div>
                </div>
              )}

              {liveStatus.coaches && liveStatus.coaches.length > 0 && (
                <div className="etn-coach-card" aria-label="Coach Composition">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      marginBottom: '0.45rem',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: '#800020',
                        textTransform: 'uppercase',
                      }}
                    >
                      Coach Position ({liveStatus.coaches.length} units)
                    </span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5A5A60' }}>
                      Swipe →
                    </span>
                  </div>
                  <div className="etn-coach-strip">
                    {liveStatus.coaches.map((coach, idx) => {
                      const upper = coach.toUpperCase();
                      const isEngine = upper.startsWith('ENG') || upper.startsWith('LOCO');
                      const isAc = /^(A|B|CC|EC|H|M|E)\d*$/i.test(upper);
                      return (
                        <span
                          key={`${coach}-${idx}`}
                          className={`etn-coach-pill ${
                            isEngine
                              ? 'etn-coach-pill--engine'
                              : isAc
                                ? 'etn-coach-pill--ac'
                                : ''
                          }`}
                        >
                          {coach}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              <TrainPassengerToolkit
                trainNumber={activeTrainNumber}
                trainName={liveStatus.trainName ?? selectedTrain?.name ?? `Train ${activeTrainNumber}`}
                originCode={effectiveOriginCode}
                destinationCode={effectiveDestCode}
                destinationName={effectiveDestName}
                weather={destinationWeather}
                partnerOptions={trainPartners}
              />

              {liveStops ? (
                <ol className="etn-rail-timeline" aria-label="Live Halting Stations">
                  {liveStops.map((st, idx) => {
                    const isCurrent =
                      st.status === 'at-station' ||
                      (liveStatus.currentStationCode !== null &&
                        liveStatus.currentStationCode === st.stationCode);
                    const isDeparted = st.status === 'departed';
                    const delayVal =
                      st.delayDeparture ?? st.delayArrival ?? null;
                    const arrText = st.actualArrival ?? st.scheduledArrival;
                    const depText = st.actualDeparture ?? st.scheduledDeparture;

                    return (
                      <li
                        key={`${st.stationCode}-${st.sequence}`}
                        className={`etn-rail-stop ${
                          isCurrent
                            ? 'etn-rail-stop--current'
                            : isDeparted
                              ? 'etn-rail-stop--departed'
                              : ''
                        }`}
                      >
                        <span
                          className={`etn-rail-dot ${
                            idx === 0 || idx === liveStops.length - 1
                              ? 'etn-rail-dot--terminal'
                              : ''
                          }`}
                          aria-hidden="true"
                        />
                        <div className="etn-rail-stop-body">
                          <div className="etn-rail-stop-head">
                            <strong>
                              {st.stationCode} — {st.stationName}
                              {st.platform && (
                                <span className="etn-rail-platform-tag">PF {st.platform}</span>
                              )}
                            </strong>
                            {st.distance !== null && st.distance !== undefined && (
                              <span className="etn-rail-km">{Math.round(st.distance)} km</span>
                            )}
                          </div>
                          <div className="etn-rail-stop-meta">
                            {isCurrent ? 'At Station ●' : isDeparted ? 'Departed ✓' : 'Upcoming'}
                            {arrText ? ` · Arr ${arrText}` : ''}
                            {depText ? ` · Dep ${depText}` : ''}
                            {delayVal !== null && delayVal > 0 ? ` · +${Math.round(delayVal)}m` : ''}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                selectedTrain && (
                  <ol className="etn-rail-timeline">
                    {selectedTrain.stops.map((st, idx) => (
                      <li key={st.stationCode} className="etn-rail-stop">
                        <span
                          className={`etn-rail-dot ${
                            idx === 0 || idx === selectedTrain.stops.length - 1
                              ? 'etn-rail-dot--terminal'
                              : ''
                          }`}
                          aria-hidden="true"
                        />
                        <div className="etn-rail-stop-body">
                          <div className="etn-rail-stop-head">
                            <strong>
                              {st.stationCode} — {st.stationName}
                            </strong>
                            <span className="etn-rail-km">{st.distanceKm} km</span>
                          </div>
                          <div className="etn-rail-stop-meta">
                            Day {st.day} · {st.scheduledArrival ? `Arr ${st.scheduledArrival}` : 'Origin'}{' '}
                            · {st.scheduledDeparture ? `Dep ${st.scheduledDeparture}` : 'Terminus'}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                )
              )}

              <div className="etn-honest-callout">
                <strong>Data Attribution:</strong> Live running status via RailRadar passenger GPS
                (cached 2 min; verify critical timings on official NTES/IRCTC). Weather via
                Open-Meteo (CC BY 4.0).
              </div>
            </>
          ) : (
            <p>Enter any 5-digit train number to check live running status and last-mile transit.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
