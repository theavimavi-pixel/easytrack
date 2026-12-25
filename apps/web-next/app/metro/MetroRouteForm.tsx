'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { CompactStationItem } from './MetroStationsExplorer';

interface PopularCorridorItem {
  from: string;
  to: string;
  label: string;
}

interface MetroRouteFormProps {
  networkId: string;
  stations: CompactStationItem[];
  defaultFromId: string;
  defaultToId: string;
  popular: readonly PopularCorridorItem[];
}

export function MetroRouteForm({
  networkId,
  stations,
  defaultFromId,
  defaultToId,
  popular,
}: MetroRouteFormProps) {
  const router = useRouter();

  const initialFrom = stations.find((s) => s.id === defaultFromId) ?? stations[0];
  const initialTo = stations.find((s) => s.id === defaultToId) ?? stations[Math.min(1, stations.length - 1)];

  const [fromId, setFromId] = useState(initialFrom?.id ?? '');
  const [fromQuery, setFromQuery] = useState(initialFrom?.name ?? '');
  const [fromOpen, setFromOpen] = useState(false);

  const [toId, setToId] = useState(initialTo?.id ?? '');
  const [toQuery, setToQuery] = useState(initialTo?.name ?? '');
  const [toOpen, setToOpen] = useState(false);

  const [mode, setMode] = useState<'shortest' | 'fewest_interchanges'>('shortest');

  const fromSuggestions = useMemo(() => {
    const q = fromQuery.trim().toLowerCase();
    const list = q
      ? stations.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.lineLabels.some((l) => l.toLowerCase().includes(q)),
        )
      : stations;
    return list.slice(0, 8);
  }, [stations, fromQuery]);

  const toSuggestions = useMemo(() => {
    const q = toQuery.trim().toLowerCase();
    const list = q
      ? stations.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.lineLabels.some((l) => l.toLowerCase().includes(q)),
        )
      : stations;
    return list.slice(0, 8);
  }, [stations, toQuery]);

  function resolveStation(queryText: string, currentId: string): string {
    const exact = stations.find((s) => s.id === currentId && s.name.toLowerCase() === queryText.trim().toLowerCase());
    if (exact) return exact.id;
    const q = queryText.trim().toLowerCase();
    const byExactName = stations.find((s) => s.name.toLowerCase() === q);
    if (byExactName) return byExactName.id;
    const byPartial = stations.find((s) => s.name.toLowerCase().includes(q));
    return byPartial?.id ?? currentId;
  }

  function handleSwap() {
    const nextFromId = toId;
    const nextFromQuery = toQuery;
    setFromId(nextFromId);
    setFromQuery(nextFromQuery);
    setToId(fromId);
    setToQuery(fromQuery);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const resolvedFrom = resolveStation(fromQuery, fromId);
    const resolvedTo = resolveStation(toQuery, toId);
    if (!resolvedFrom || !resolvedTo) return;
    router.push(
      `/metro/${encodeURIComponent(networkId)}/route?from=${encodeURIComponent(resolvedFrom)}&to=${encodeURIComponent(resolvedTo)}&mode=${encodeURIComponent(mode)}`,
    );
  }

  return (
    <section className="etn-panel-card etn-panel-card--sheet" aria-label="Metro Route Planner">
      <div className="etn-planner-section-head">
        <div>
          <h2 className="etn-planner-card-title">Plan Metro Journey</h2>
          <p className="etn-section-sub">
            Type any station name for instant suggestions, shortest stops, or fewest interchanges.
          </p>
        </div>
        <button type="button" className="etn-btn-sm" onClick={handleSwap}>
          ⇄ Swap
        </button>
      </div>

      <form onSubmit={handleSubmit} className="etn-planner-form-grid">
        <div className="etn-planner-field" style={{ position: 'relative' }}>
          <span>From Station</span>
          <input
            type="search"
            value={fromQuery}
            autoComplete="off"
            placeholder="Type boarding station..."
            aria-label="From Metro Station"
            onFocus={() => setFromOpen(true)}
            onBlur={() => window.setTimeout(() => setFromOpen(false), 160)}
            onChange={(e) => {
              setFromQuery(e.target.value);
              setFromOpen(true);
            }}
          />
          {fromOpen && fromSuggestions.length > 0 && (
            <ul className="etn-suggest-list" role="listbox" aria-label="From station suggestions">
              {fromSuggestions.map((st) => (
                <li key={st.id}>
                  <button
                    type="button"
                    className="etn-suggest-item"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setFromId(st.id);
                      setFromQuery(st.name);
                      setFromOpen(false);
                    }}
                  >
                    <span>{st.name}</span>
                    <span className="etn-suggest-sub">
                      {st.lineLabels.length > 1 ? `${st.lineLabels.length} Lines` : st.lineLabels[0]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="etn-planner-field" style={{ position: 'relative' }}>
          <span>To Station</span>
          <input
            type="search"
            value={toQuery}
            autoComplete="off"
            placeholder="Type destination station..."
            aria-label="To Metro Station"
            onFocus={() => setToOpen(true)}
            onBlur={() => window.setTimeout(() => setToOpen(false), 160)}
            onChange={(e) => {
              setToQuery(e.target.value);
              setToOpen(true);
            }}
          />
          {toOpen && toSuggestions.length > 0 && (
            <ul className="etn-suggest-list" role="listbox" aria-label="To station suggestions">
              {toSuggestions.map((st) => (
                <li key={st.id}>
                  <button
                    type="button"
                    className="etn-suggest-item"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setToId(st.id);
                      setToQuery(st.name);
                      setToOpen(false);
                    }}
                  >
                    <span>{st.name}</span>
                    <span className="etn-suggest-sub">
                      {st.lineLabels.length > 1 ? `${st.lineLabels.length} Lines` : st.lineLabels[0]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <label className="etn-planner-field">
          <span>Route Preference</span>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as 'shortest' | 'fewest_interchanges')}
          >
            <option value="shortest">Fastest / Shortest Stops</option>
            <option value="fewest_interchanges">Fewest Interchanges</option>
          </select>
        </label>

        <div className="etn-planner-actions">
          <button type="submit" className="etn-btn-primary">
            Find Shortest &amp; Direct Route
          </button>
        </div>
      </form>

      {popular.length > 0 && (
        <div className="etn-preset-box">
          <span className="etn-preset-label">Popular Corridors</span>
          <div className="etn-filter-row">
            {popular.map((c) => (
              <Link
                key={`${c.from}-${c.to}`}
                href={`/metro/${networkId}/route?from=${encodeURIComponent(c.from)}&to=${encodeURIComponent(c.to)}`}
                className="etn-preset-chip"
                style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
              >
                {c.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
