import Link from 'next/link';
import { FIXTURE_RAIL_CATALOGUE } from '../../../../packages/rail/data/fixture-timetable.ts';
import { searchTrains, trainsBetweenStations } from '../../../../packages/rail/src/search.ts';

export const dynamic = 'force-dynamic';

interface RailPageProps {
  searchParams: Promise<{ q?: string; from?: string; to?: string; train?: string }>;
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

  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--rail">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">RAILWAYS · LICENCE-GATED DISPLAY</span>
          <span className="etn-trust-badge etn-trust-badge--crowd">THIRD_PARTY_CROWDSOURCED</span>
        </div>
        <h1>Railways Search &amp; Running Status</h1>
        <p className="etn-mode-banner-sub">
          Timetable verification: <code>{FIXTURE_RAIL_CATALOGUE.verification}</code> (dev fixture —
          static <code>data.gov.in</code> import awaits confirmed licence). Display-only running
          status; PNR, seat availability, fare, and booking are disabled by licence policy.
        </p>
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
                <p>Check direct corridors in the verified/fixture catalogue.</p>
              </div>
            </div>
            <div className="etn-inline-form">
              <input
                type="text"
                name="from"
                defaultValue={from}
                placeholder="From (e.g. MMCT)"
                aria-label="From station"
                className="etn-input"
              />
              <input
                type="text"
                name="to"
                defaultValue={to}
                placeholder="To (e.g. NDLS)"
                aria-label="To station"
                className="etn-input"
              />
              <button type="submit" className="etn-btn-primary">
                Find Trains
              </button>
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
                            {item.distanceKm} km · booking unavailable
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </form>

          <div className="etn-panel-card">
            <span className="etn-preset-label">Quick Train Selector</span>
            <div className="etn-preset-links">
              {FIXTURE_RAIL_CATALOGUE.trains.map((t) => (
                <Link
                  key={t.trainNumber}
                  href={`/rail?train=${t.trainNumber}`}
                  className={`etn-preset-chip ${
                    selectedTrain?.trainNumber === t.trainNumber ? 'etn-preset-chip--active' : ''
                  }`}
                >
                  {t.trainNumber} · {t.originCode}→{t.destinationCode}
                </Link>
              ))}
            </div>
          </div>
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

              <div className="etn-status-strip">
                <div>
                  <span className="etn-trust-badge etn-trust-badge--unavailable">
                    DATA_UNAVAILABLE
                  </span>
                  <p className="etn-status-strip-text">
                    Live RailRadar Developer key is not configured — live position is withheld
                    rather than guessed.
                  </p>
                </div>
                <div>
                  <span className="etn-trust-badge etn-trust-badge--scheduled">SCHEDULED</span>
                  <p className="etn-status-strip-text">
                    Timetable stops below are static schedule entries and are never displayed as
                    live GPS.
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
                <strong>Licence Policy:</strong> Booking is not offered. PNR, seat availability, and
                fare queries remain hard-blocked until an authorised IRCTC partner licence is
                confirmed.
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
