import Link from 'next/link';
import { FIXTURE_RAIL_CATALOGUE } from '../../../../packages/rail/data/fixture-timetable.ts';
import { searchTrains, trainsBetweenStations } from '../../../../packages/rail/src/search.ts';
import { getPartnerBookingOptions } from '../../../../packages/booking/src/partners.ts';
import { TrainPassengerToolkit, type StationWeatherInfo } from './TrainPassengerToolkit';

export const dynamic = 'force-dynamic';

interface RailPageProps {
  searchParams: Promise<{ q?: string; from?: string; to?: string; train?: string }>;
}

interface RailRadarLiveStatus {
  state: 'live' | 'unconfigured' | 'unavailable';
  trainName?: string;
  statusText?: string;
  delayMinutes?: number | null;
  currentStation?: string | null;
  observedAt?: string | null;
  reason?: string;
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
  const timer = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch(`${baseUrl}/v1/trains/${trainNumber}/live`, {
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

    const trainName =
      typeof payload['trainName'] === 'string' && payload['trainName'].trim()
        ? payload['trainName'].trim()
        : undefined;
    const statusText =
      typeof payload['status'] === 'string' && payload['status'].trim()
        ? payload['status'].trim()
        : 'Running';
    const delayMinutes =
      typeof payload['delayMinutes'] === 'number' && Number.isFinite(payload['delayMinutes'])
        ? Math.round(payload['delayMinutes'])
        : null;
    const currentStation =
      typeof payload['currentStationName'] === 'string' && payload['currentStationName'].trim()
        ? payload['currentStationName'].trim()
        : typeof payload['currentStationCode'] === 'string' && payload['currentStationCode'].trim()
          ? payload['currentStationCode'].trim().toUpperCase()
          : typeof payload['currentStation'] === 'string' && payload['currentStation'].trim()
            ? payload['currentStation'].trim()
            : null;
    const observedAt =
      typeof payload['observedAt'] === 'string'
        ? payload['observedAt']
        : typeof payload['lastUpdated'] === 'string'
          ? payload['lastUpdated']
          : typeof raw.meta?.timestamp === 'string'
            ? raw.meta.timestamp
            : null;

    return {
      state: 'live',
      trainName,
      statusText,
      delayMinutes,
      currentStation,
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

  const destStation = selectedTrain
    ? FIXTURE_RAIL_CATALOGUE.stations.find((s) => s.code === selectedTrain.destinationCode) ?? null
    : null;

  const [destinationWeather, liveStatus] = await Promise.all([
    destStation && typeof destStation.lat === 'number' && typeof destStation.lon === 'number'
      ? fetchOpenMeteoWeather(destStation.name, destStation.lat, destStation.lon)
      : Promise.resolve(null),
    activeTrainNumber
      ? fetchRailRadarLiveStatus(activeTrainNumber)
      : Promise.resolve<RailRadarLiveStatus>({ state: 'unconfigured' }),
  ]);

  const trainPartners = getPartnerBookingOptions('trains', {
    from: selectedTrain?.originCode,
    to: selectedTrain?.destinationCode,
  });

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
                    {selectedTrain?.name ?? liveStatus.trainName ?? 'Indian Railways Train'}
                  </h2>
                  {selectedTrain && (
                    <p>
                      {selectedTrain.originCode} → {selectedTrain.destinationCode} ·{' '}
                      {selectedTrain.stops.length} scheduled stops
                    </p>
                  )}
                </div>
              </div>

              {liveStatus.state === 'live' ? (
                <div
                  style={{
                    padding: '0.85rem 1rem',
                    borderRadius: '12px',
                    background: '#F5E6EA',
                    border: '1.5px solid #800020',
                    marginBottom: '0.85rem',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.45rem',
                      marginBottom: '0.35rem',
                    }}
                  >
                    <span className="etn-trust-badge etn-trust-badge--official">
                      LIVE · CROWDSOURCED (RAILRADAR)
                    </span>
                    <strong style={{ color: '#800020', fontSize: '0.88rem' }}>
                      {liveStatus.delayMinutes === null || liveStatus.delayMinutes === undefined
                        ? liveStatus.statusText
                        : liveStatus.delayMinutes <= 0
                          ? 'On Time'
                          : `Delayed +${liveStatus.delayMinutes} min`}
                    </strong>
                  </div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#1D1D1F' }}>
                    Status: {liveStatus.statusText}
                    {liveStatus.currentStation ? ` · Current Station: ${liveStatus.currentStation}` : ''}
                  </div>
                  {liveStatus.observedAt && (
                    <div style={{ fontSize: '0.76rem', color: '#5A5A60', marginTop: '0.2rem' }}>
                      Last updated: {liveStatus.observedAt} · Cached 2 min to protect API quota
                    </div>
                  )}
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

              <TrainPassengerToolkit
                trainNumber={activeTrainNumber}
                trainName={selectedTrain?.name ?? liveStatus.trainName ?? `Train ${activeTrainNumber}`}
                originCode={selectedTrain?.originCode ?? 'IN'}
                destinationCode={selectedTrain?.destinationCode ?? 'IN'}
                destinationName={destStation?.name ?? selectedTrain?.destinationCode ?? 'Destination'}
                weather={destinationWeather}
                partnerOptions={trainPartners}
              />

              {selectedTrain && (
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
