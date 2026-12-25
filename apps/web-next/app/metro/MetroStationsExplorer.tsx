'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

export interface CompactStationItem {
  id: string;
  name: string;
  lat: number | null;
  lon: number | null;
  lineLabels: string[];
}

export interface CompactLineItem {
  id: string;
  name: string;
  stationIds: string[];
}

interface MetroStationsExplorerProps {
  networkId: string;
  stations: CompactStationItem[];
  lines: CompactLineItem[];
  initialLineId?: string | null;
}

const INITIAL_VISIBLE = 12;

export function MetroStationsExplorer({
  networkId,
  stations,
  lines,
  initialLineId = null,
}: MetroStationsExplorerProps) {
  const [selectedLineId, setSelectedLineId] = useState<string>(initialLineId ?? 'all');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);

  const stationById = useMemo(() => {
    const map = new Map<string, CompactStationItem>();
    for (const s of stations) map.set(s.id, s);
    return map;
  }, [stations]);

  const filteredStations = useMemo(() => {
    let base: CompactStationItem[];
    if (selectedLineId !== 'all') {
      const line = lines.find((l) => l.id === selectedLineId);
      base = line
        ? line.stationIds
            .map((id) => stationById.get(id))
            .filter((s): s is CompactStationItem => Boolean(s))
        : stations;
    } else {
      base = stations;
    }

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.lineLabels.some((lbl) => lbl.toLowerCase().includes(q)),
    );
  }, [selectedLineId, lines, stations, stationById, query]);

  const visibleStations =
    showAll || query.trim().length > 0
      ? filteredStations
      : filteredStations.slice(0, INITIAL_VISIBLE);

  const activeLine = lines.find((l) => l.id === selectedLineId) ?? null;

  return (
    <section className="etn-panel-card" aria-label="Stations Directory">
      <div className="etn-panel-head">
        <div>
          <h2>
            {activeLine
              ? `${activeLine.name} (${filteredStations.length} Stations)`
              : `Stations Directory (${filteredStations.length})`}
          </h2>
          <p>Filter by corridor or search by station name. Tap any station for lines &amp; interchanges.</p>
        </div>
      </div>

      {lines.length > 1 && (
        <div className="etn-filter-row" role="group" aria-label="Filter by Metro Line">
          <button
            type="button"
            className={`etn-filter-chip ${selectedLineId === 'all' ? 'etn-filter-chip--active' : ''}`}
            onClick={() => {
              setSelectedLineId('all');
              setShowAll(false);
            }}
          >
            All Lines ({stations.length})
          </button>
          {lines.map((l) => (
            <button
              key={l.id}
              type="button"
              className={`etn-filter-chip ${selectedLineId === l.id ? 'etn-filter-chip--active' : ''}`}
              onClick={() => {
                setSelectedLineId(l.id);
                setShowAll(false);
              }}
            >
              {l.name.split(' (')[0] ?? l.name} ({l.stationIds.length})
            </button>
          ))}
        </div>
      )}

      <div className="etn-station-search-row">
        <input
          type="search"
          className="etn-station-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${stations.length} stations (e.g. Rajiv Chowk, Airport, Aluva)...`}
          aria-label="Search metro stations"
        />
        {query && (
          <button
            type="button"
            className="etn-btn-sm"
            onClick={() => setQuery('')}
          >
            ✕ Clear
          </button>
        )}
      </div>

      <div className="etn-station-grid">
        {visibleStations.map((st, idx) => (
          <Link
            key={st.id}
            href={`/metro/${networkId}/${encodeURIComponent(st.id)}`}
            className="etn-station-card"
          >
            <div className="etn-station-card-top">
              <span className="etn-station-num">#{idx + 1}</span>
              <span className="etn-station-line">
                {st.lineLabels.length > 1
                  ? `${st.lineLabels.length} Lines · Interchange`
                  : (st.lineLabels[0] ?? 'Line 1')}
              </span>
            </div>
            <strong>{st.name}</strong>
            <div className="etn-station-coords">
              {st.lat !== null && st.lon !== null
                ? `${st.lat.toFixed(4)}, ${st.lon.toFixed(4)}`
                : 'Official station'}
            </div>
          </Link>
        ))}
      </div>

      {filteredStations.length === 0 && (
        <p className="etn-section-sub" style={{ marginTop: '0.75rem' }}>
          No stations matched &ldquo;{query}&rdquo;. Try another station name or switch to All Lines.
        </p>
      )}

      {!query.trim() && filteredStations.length > INITIAL_VISIBLE && (
        <div className="etn-show-more-bar">
          <button
            type="button"
            className="etn-show-more-btn"
            onClick={() => setShowAll((prev) => !prev)}
          >
            {showAll
              ? `Show Compact View (${INITIAL_VISIBLE})`
              : `Show All ${filteredStations.length} Stations (+${filteredStations.length - INITIAL_VISIBLE})`}
          </button>
        </div>
      )}
    </section>
  );
}
