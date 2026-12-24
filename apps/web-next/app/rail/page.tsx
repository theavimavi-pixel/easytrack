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
  const betweenResults = from.trim() && to.trim() ? trainsBetweenStations(FIXTURE_RAIL_CATALOGUE, from, to) : [];
  const selectedTrain = train.trim()
    ? FIXTURE_RAIL_CATALOGUE.trains.find((t) => t.trainNumber === train.trim())
    : null;

  return (
    <section>
      <h1>Indian Railways — Search &amp; Running Status</h1>
      <p>
        Timetable verification: <code>{FIXTURE_RAIL_CATALOGUE.verification}</code> (dev fixture — static{' '}
        <code>data.gov.in</code> import awaits confirmed licence). Live running status uses{' '}
        <code>THIRD_PARTY_CROWDSOURCED</code> (display-only; PNR, seat, fare, and booking are disabled).
      </p>

      <div style={{ display: 'grid', gap: '1.25rem', marginTop: '1.25rem' }}>
        <form method="GET" action="/rail" style={{ padding: '1rem', border: '1px solid var(--border, #d6d9e0)', borderRadius: '8px' }}>
          <h2>Search Trains (Number, Name, or Station)</h2>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="e.g. 12951, Shatabdi, or KOTA"
              aria-label="Search trains by number, name, or station"
              style={{ padding: '0.5rem', minWidth: '240px' }}
            />
            <button type="submit" style={{ padding: '0.5rem 1rem' }}>Search</button>
          </div>
          {q.trim() && (
            <div style={{ marginTop: '0.75rem' }}>
              {searchResults.length === 0 ? (
                <p>No trains matched &ldquo;{q}&rdquo; in the current catalogue.</p>
              ) : (
                <ul>
                  {searchResults.map((hit) => (
                    <li key={hit.trainNumber} style={{ marginBottom: '0.35rem' }}>
                      <Link href={`/rail?train=${hit.trainNumber}`}>
                        <strong>{hit.trainNumber}</strong> — {hit.name}
                      </Link>{' '}
                      ({hit.originCode} → {hit.destinationCode}, matched by {hit.matchedBy})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </form>

        <form method="GET" action="/rail" style={{ padding: '1rem', border: '1px solid var(--border, #d6d9e0)', borderRadius: '8px' }}>
          <h2>Trains Between Stations</h2>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
            <input type="text" name="from" defaultValue={from} placeholder="From (e.g. MMCT)" aria-label="From station" style={{ padding: '0.5rem' }} />
            <input type="text" name="to" defaultValue={to} placeholder="To (e.g. NDLS)" aria-label="To station" style={{ padding: '0.5rem' }} />
            <button type="submit" style={{ padding: '0.5rem 1rem' }}>Find Trains</button>
          </div>
          {from.trim() && to.trim() && (
            <div style={{ marginTop: '0.75rem' }}>
              {betweenResults.length === 0 ? (
                <p>No direct trains found from {from} to {to} in the current catalogue.</p>
              ) : (
                <ul>
                  {betweenResults.map((item) => (
                    <li key={item.trainNumber} style={{ marginBottom: '0.35rem' }}>
                      <Link href={`/rail?train=${item.trainNumber}`}>
                        <strong>{item.trainNumber}</strong> — {item.name}
                      </Link>{' '}
                      ({item.from.stationCode} {item.from.scheduledDeparture ?? ''} → {item.to.stationCode}{' '}
                      {item.to.scheduledArrival ?? ''}, {item.distanceKm} km, booking unavailable)
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </form>

        <div style={{ padding: '1rem', border: '1px solid var(--border, #d6d9e0)', borderRadius: '8px' }}>
          <h2>Running Status &amp; Trust Label</h2>
          {selectedTrain ? (
            <div>
              <p>
                <strong>
                  {selectedTrain.trainNumber} — {selectedTrain.name}
                </strong>
              </p>
              <p style={{ marginTop: '0.4rem' }}>
                Trust label: <code>DATA_UNAVAILABLE</code> (Live RailRadar Developer key not configured; position
                withheld rather than guessed. Scheduled timetable below is <code>SCHEDULED</code> and never shown as
                live.)
              </p>
              <p style={{ marginTop: '0.4rem', fontSize: '0.9rem', opacity: 0.85 }}>
                Booking: Not offered. PNR, seat availability, and fare queries are disabled by licence policy.
              </p>
              <ol style={{ marginTop: '0.75rem', paddingLeft: '1.5rem' }}>
                {selectedTrain.stops.map((st) => (
                  <li key={st.stationCode} style={{ marginBottom: '0.25rem' }}>
                    <strong>{st.stationCode}</strong> — {st.stationName} (Day {st.day},{' '}
                    {st.scheduledArrival ? `Arr ${st.scheduledArrival}` : 'Origin'} /{' '}
                    {st.scheduledDeparture ? `Dep ${st.scheduledDeparture}` : 'Terminus'}, {st.distanceKm} km)
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <p>
              Select a train to inspect its schedule and trust-labelled running status:{' '}
              {FIXTURE_RAIL_CATALOGUE.trains.map((t, i) => (
                <span key={t.trainNumber}>
                  {i > 0 ? ' | ' : ''}
                  <Link href={`/rail?train=${t.trainNumber}`}>
                    {t.trainNumber} ({t.originCode}→{t.destinationCode})
                  </Link>
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
