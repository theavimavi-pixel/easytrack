'use client';

import { useMemo, useState } from 'react';

export interface InteractiveStopItem {
  sequence: number;
  stationCode: string;
  stationName: string;
  status: 'departed' | 'current' | 'upcoming';
  scheduledArrival?: string | null;
  scheduledDeparture?: string | null;
  actualArrival?: string | null;
  actualDeparture?: string | null;
  delayMinutes?: number | null;
  platform?: string | null;
  distanceKm?: number | null;
  day?: number | null;
}

interface RailInteractiveTimelineProps {
  trainNumber: string;
  stops: readonly InteractiveStopItem[];
  currentDistanceKm?: number | null;
  isLive: boolean;
}

export function RailInteractiveTimeline({
  trainNumber,
  stops,
  currentDistanceKm,
  isLive,
}: RailInteractiveTimelineProps) {
  const [filter, setFilter] = useState<'remaining' | 'all' | 'departed'>(
    isLive ? 'remaining' : 'all',
  );
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const [myStopCode, setMyStopCode] = useState<string | null>(null);

  const stats = useMemo(() => {
    const departed = stops.filter((s) => s.status === 'departed');
    const remaining = stops.filter((s) => s.status !== 'departed');
    const current = stops.find((s) => s.status === 'current') ?? null;
    const currentIdx = stops.findIndex((s) => s.status === 'current');
    const lastDepartedIdx = stops.reduce(
      (acc, s, i) => (s.status === 'departed' ? i : acc),
      -1,
    );
    const activeIdx = currentIdx >= 0 ? currentIdx : lastDepartedIdx;
    return { departed, remaining, current, activeIdx };
  }, [stops]);

  const visibleStops = useMemo(() => {
    if (filter === 'departed') return stats.departed;
    if (filter === 'remaining') {
      return stats.remaining.length > 0 ? stats.remaining : stops;
    }
    return stops;
  }, [filter, stats, stops]);

  const myStopInfo = useMemo(() => {
    if (!myStopCode) return null;
    const idx = stops.findIndex((s) => s.stationCode === myStopCode);
    if (idx < 0) return null;
    const stop = stops[idx]!;
    const stopsAway = stats.activeIdx >= 0 ? Math.max(0, idx - stats.activeIdx) : idx;
    const kmAway =
      typeof stop.distanceKm === 'number' && typeof currentDistanceKm === 'number'
        ? Math.max(0, Math.round(stop.distanceKm - currentDistanceKm))
        : null;
    return { stop, stopsAway, kmAway };
  }, [myStopCode, stops, stats.activeIdx, currentDistanceKm]);

  if (stops.length === 0) return null;

  return (
    <section className="etn-tl-shell" aria-label={`Interactive stop timeline for train ${trainNumber}`}>
      <div className="etn-tl-header">
        <div>
          <h3 className="etn-tl-title">
            {isLive ? 'Live Stop-by-Stop Tracker' : 'Scheduled Route Stops'}
          </h3>
          <p className="etn-tl-sub">
            Tap any station to inspect platform, distance &amp; mark your deboarding stop.
          </p>
        </div>
        <div className="etn-tl-tabs" role="tablist" aria-label="Filter stops">
          {isLive && stats.remaining.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'remaining'}
              onClick={() => setFilter('remaining')}
              className={`etn-tl-tab ${filter === 'remaining' ? 'etn-tl-tab--active' : ''}`}
            >
              Upcoming ({stats.remaining.length})
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            onClick={() => setFilter('all')}
            className={`etn-tl-tab ${filter === 'all' ? 'etn-tl-tab--active' : ''}`}
          >
            All ({stops.length})
          </button>
          {isLive && stats.departed.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'departed'}
              onClick={() => setFilter('departed')}
              className={`etn-tl-tab ${filter === 'departed' ? 'etn-tl-tab--active' : ''}`}
            >
              Crossed ({stats.departed.length})
            </button>
          )}
        </div>
      </div>

      {myStopInfo && (
        <div className="etn-mystop-banner">
          <div>
            <span className="etn-mystop-kicker">★ YOUR DEBOARDING STOP</span>
            <strong className="etn-mystop-name">
              {myStopInfo.stop.stationName} ({myStopInfo.stop.stationCode})
            </strong>
            <span className="etn-mystop-meta">
              {myStopInfo.stopsAway === 0
                ? 'Arriving / At station now'
                : `${myStopInfo.stopsAway} ${myStopInfo.stopsAway === 1 ? 'stop' : 'stops'} away`}
              {myStopInfo.kmAway !== null ? ` · ${myStopInfo.kmAway} km left` : ''}
              {myStopInfo.stop.actualArrival ?? myStopInfo.stop.scheduledArrival
                ? ` · Est. ${myStopInfo.stop.actualArrival ?? myStopInfo.stop.scheduledArrival}`
                : ''}
              {myStopInfo.stop.platform ? ` · PF ${myStopInfo.stop.platform}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMyStopCode(null)}
            className="etn-mystop-clear"
            aria-label="Clear selected deboarding stop"
          >
            ✕
          </button>
        </div>
      )}

      <ol className="etn-itl-list">
        {visibleStops.map((st, idx) => {
          const isCurrent = st.status === 'current';
          const isDeparted = st.status === 'departed';
          const isExpanded = expandedCode === st.stationCode || isCurrent;
          const isMyStop = myStopCode === st.stationCode;

          const delay = st.delayMinutes ?? null;
          const delayTone =
            delay === null
              ? 'neutral'
              : delay <= 0
                ? 'ontime'
                : delay <= 20
                  ? 'amber'
                  : 'late';

          const arrDisplay = st.actualArrival ?? st.scheduledArrival;
          const depDisplay = st.actualDeparture ?? st.scheduledDeparture;
          const arrChanged =
            Boolean(st.actualArrival && st.scheduledArrival && st.actualArrival !== st.scheduledArrival);
          const depChanged =
            Boolean(st.actualDeparture && st.scheduledDeparture && st.actualDeparture !== st.scheduledDeparture);

          const kmFromCurrent =
            typeof st.distanceKm === 'number' && typeof currentDistanceKm === 'number'
              ? Math.round(st.distanceKm - currentDistanceKm)
              : null;

          const parseClockToMinutes = (label: string | null | undefined): number | null => {
            if (!label) return null;
            const m = label.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
            if (!m) return null;
            let h = Number(m[1]) % 12;
            const mins = Number(m[2]);
            if (m[3]!.toUpperCase() === 'PM') h += 12;
            return h * 60 + mins;
          };

          const arrMins = parseClockToMinutes(arrDisplay);
          const depMins = parseClockToMinutes(depDisplay);
          let haltMinutes: number | null = null;
          if (arrMins !== null && depMins !== null) {
            let diff = depMins - arrMins;
            if (diff < 0) diff += 24 * 60;
            if (diff >= 1 && diff <= 120) haltMinutes = diff;
          }

          return (
            <li
              key={`${st.stationCode}-${st.sequence}`}
              className={`etn-itl-row ${
                isCurrent
                  ? 'etn-itl-row--current'
                  : isDeparted
                    ? 'etn-itl-row--departed'
                    : 'etn-itl-row--upcoming'
              } ${isMyStop ? 'etn-itl-row--mystop' : ''}`}
            >
              <div className="etn-itl-rail" aria-hidden="true">
                <span
                  className={`etn-itl-node ${
                    isCurrent
                      ? 'etn-itl-node--current'
                      : isDeparted
                        ? 'etn-itl-node--departed'
                        : 'etn-itl-node--upcoming'
                  }`}
                >
                  {isCurrent && <span className="etn-itl-pulse" />}
                </span>
                {idx < visibleStops.length - 1 && (
                  <span
                    className={`etn-itl-line ${
                      isDeparted ? 'etn-itl-line--done' : 'etn-itl-line--ahead'
                    }`}
                  />
                )}
              </div>

              <div
                className="etn-itl-card"
                onClick={() =>
                  setExpandedCode(expandedCode === st.stationCode ? null : st.stationCode)
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setExpandedCode(expandedCode === st.stationCode ? null : st.stationCode);
                  }
                }}
              >
                <div className="etn-itl-top">
                  <div className="etn-itl-station">
                    <span className="etn-itl-code">{st.stationCode}</span>
                    <strong className="etn-itl-name">{st.stationName}</strong>
                    {isMyStop && <span className="etn-itl-star">★</span>}
                  </div>
                  <div className="etn-itl-badges">
                    {st.platform && <span className="etn-itl-pf">PF {st.platform}</span>}
                    {haltMinutes !== null && (
                      <span
                        className={`etn-itl-halt ${
                          haltMinutes >= 8 ? 'etn-itl-halt--food' : ''
                        }`}
                      >
                        {haltMinutes >= 8 ? `${haltMinutes}m Food Stop` : `${haltMinutes}m Halt`}
                      </span>
                    )}
                    {isLive && (
                      <span className={`etn-itl-status etn-itl-status--${delayTone}`}>
                        {isCurrent
                          ? 'LIVE HERE'
                          : delay !== null && delay > 0
                            ? `+${Math.round(delay)}m`
                            : delay !== null && delay <= 0
                              ? 'On Time'
                              : isDeparted
                                ? 'Crossed'
                                : 'Scheduled'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="etn-itl-times">
                  <div className="etn-itl-time-cell">
                    <span className="etn-itl-time-label">ARR</span>
                    <span className="etn-itl-time-val">
                      {arrChanged && <s className="etn-itl-old-time">{st.scheduledArrival}</s>}
                      <strong>{arrDisplay ?? 'Origin'}</strong>
                    </span>
                  </div>
                  <div className="etn-itl-time-cell">
                    <span className="etn-itl-time-label">DEP</span>
                    <span className="etn-itl-time-val">
                      {depChanged && <s className="etn-itl-old-time">{st.scheduledDeparture}</s>}
                      <strong>{depDisplay ?? 'Terminus'}</strong>
                    </span>
                  </div>
                  <div className="etn-itl-time-cell etn-itl-time-cell--right">
                    <span className="etn-itl-time-label">DIST</span>
                    <span className="etn-itl-time-val">
                      <strong>
                        {st.distanceKm !== null && st.distanceKm !== undefined
                          ? `${Math.round(st.distanceKm)} km`
                          : '—'}
                      </strong>
                    </span>
                  </div>
                </div>

                {isExpanded && (
                  <div
                    className="etn-itl-drawer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="etn-itl-drawer-meta">
                      {st.day ? `Day ${st.day}` : 'Direct Halt'}
                      {kmFromCurrent !== null && kmFromCurrent > 0
                        ? ` · ${kmFromCurrent} km ahead`
                        : kmFromCurrent !== null && kmFromCurrent < 0
                          ? ` · ${Math.abs(kmFromCurrent)} km behind`
                          : ''}
                    </span>
                    {!isDeparted && (
                      <button
                        type="button"
                        onClick={() => setMyStopCode(isMyStop ? null : st.stationCode)}
                        className={`etn-itl-mark-btn ${isMyStop ? 'etn-itl-mark-btn--on' : ''}`}
                      >
                        {isMyStop ? '★ Marked as My Stop' : '☆ Mark as My Stop'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
