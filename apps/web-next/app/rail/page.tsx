import Link from 'next/link';
import { FIXTURE_RAIL_CATALOGUE } from '../../../../packages/rail/data/fixture-timetable.ts';
import { searchTrains, trainsBetweenStations } from '../../../../packages/rail/src/search.ts';
import { getPartnerBookingOptions } from '../../../../packages/booking/src/partners.ts';
import { TrainPassengerToolkit, type StationWeatherInfo } from './TrainPassengerToolkit';

export const dynamic = 'force-dynamic';

interface RailPageProps {
  searchParams: Promise<{ q?: string; from?: string; to?: string; train?: string }>;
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

export default async function RailPage({ searchParams }: RailPageProps) {
  const { q = '', from = '', to = '', train = '' } = await searchParams;
  const searchResults = q.trim() ? searchTrains(FIXTURE_RAIL_CATALOGUE, q) : [];
  const betweenResults =
    from.trim() && to.trim() ? trainsBetweenStations(FIXTURE_RAIL_CATALOGUE, from, to) : [];
  const selectedTrain =
    (train.trim()
      ? FIXTURE_RAIL_CATALOGUE.trains.find((t) => t.trainNumber === train.trim())
      : null) ?? FIXTURE_RAIL_CATALOGUE.trains[0] ?? null;

  const destStation = selectedTrain
    ? FIXTURE_RAIL_CATALOGUE.stations.find((s) => s.code === selectedTrain.destinationCode) ?? null
    : null;

  const destinationWeather =
    destStation && typeof destStation.lat === 'number' && typeof destStation.lon === 'number'
      ? await fetchOpenMeteoWeather(destStation.name, destStation.lat, destStation.lon)
      : null;

  const trainPartners = getPartnerBookingOptions('trains', {
    from: selectedTrain?.originCode,
    to: selectedTrain?.destinationCode,
  });

  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--rail">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">RAILWAYS &amp; TRAINS</span>
          <span className="etn-trust-badge etn-trust-badge--official">ZERO ADS · LAST-MILE READY</span>
        </div>
        <h1>Train Search, Weather &amp; Last-Mile Connect</h1>
        <p className="etn-mode-banner-sub">
          Inspect stop timelines, live destination fog/weather alerts, offline coach cards, and
          direct Metro/City Bus connections right from your arrival station.
        </p>

        <div className="etn-filter-row" aria-label="Quick Train Selector">
          {FIXTURE_RAIL_CATALOGUE.trains.map((t) => (
            <Link
              key={t.trainNumber}
              href={`/rail?train=${t.trainNumber}`}
              className={`etn-filter-chip ${
                selectedTrain?.trainNumber === t.trainNumber ? 'etn-filter-chip--active' : ''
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
                <h2>Search Trains</h2>
                <p>Find by 5-digit train number, name, or station code.</p>
              </div>
            </div>
            <div className="etn-inline-form">
              <input
                type="text"
                name="q"
                defaultValue={q}
                placeholder="e.g. 12951, Rajdhani, or KOTA"
                aria-label="Search trains by number, name, or station"
                className="etn-input"
              />
              <button type="submit" className="etn-btn-primary">
                Search
              </button>
            </div>
            {q.trim() && (
              <div className="etn-result-box">
                {searchResults.length === 0 ? (
                  <p className="etn-empty-msg">
                    No trains matched &ldquo;{q}&rdquo; in the current catalogue.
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
                    No direct trains found from {from} to {to} in the current catalogue.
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
          {selectedTrain ? (
            <>
              <div className="etn-panel-head">
                <div>
                  <h2>
                    {selectedTrain.trainNumber} — {selectedTrain.name}
                  </h2>
                  <p>
                    {selectedTrain.originCode} → {selectedTrain.destinationCode} ·{' '}
                    {selectedTrain.stops.length} scheduled stops
                  </p>
                </div>
              </div>

              <TrainPassengerToolkit
                trainNumber={selectedTrain.trainNumber}
                trainName={selectedTrain.name}
                originCode={selectedTrain.originCode}
                destinationCode={selectedTrain.destinationCode}
                destinationName={destStation?.name ?? selectedTrain.destinationCode}
                weather={destinationWeather}
                partnerOptions={trainPartners}
              />

              <div className="etn-status-strip">
                <div>
                  <span className="etn-trust-badge etn-trust-badge--unavailable">
                    LIVE GPS KEY READY
                  </span>
                  <p className="etn-status-strip-text">
                    Live running status activates automatically once RailRadar API key is connected
                    — we never guess or simulate train positions.
                  </p>
                </div>
                <div>
                  <span className="etn-trust-badge etn-trust-badge--scheduled">SCHEDULED</span>
                  <p className="etn-status-strip-text">
                    Stop timeline below is separated from live GPS per EasyTrackNow Trust Contract.
                  </p>
                </div>
              </div>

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

              <div className="etn-honest-callout">
                <strong>Weather &amp; Booking Attribution:</strong> Live destination weather by
                Open-Meteo (CC BY 4.0). Official ticket booking and PNR checks open directly on
                IRCTC and authorised partners.
              </div>
            </>
          ) : (
            <p>Select a train to inspect its schedule and trust-labelled status.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
