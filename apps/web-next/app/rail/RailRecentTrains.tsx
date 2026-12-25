'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export interface RecentTrainItem {
  trainNumber: string;
  trainName: string;
  routeLabel?: string;
  favorite?: boolean;
  savedAt: number;
}

interface RailRecentTrainsProps {
  currentTrainNumber?: string;
  currentTrainName?: string;
  currentRouteLabel?: string;
}

const STORAGE_KEY = 'etn_recent_trains_v1';
const MAX_RECENT = 6;

function loadRecent(): RecentTrainItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is RecentTrainItem =>
        Boolean(x) &&
        typeof x.trainNumber === 'string' &&
        /^\d{5}$/.test(x.trainNumber),
    );
  } catch {
    return [];
  }
}

function saveRecent(items: RecentTrainItem[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_RECENT)));
  } catch {
    // Ignore storage quota errors
  }
}

export function RailRecentTrains({
  currentTrainNumber,
  currentTrainName,
  currentRouteLabel,
}: RailRecentTrainsProps) {
  const [items, setItems] = useState<RecentTrainItem[]>([]);

  useEffect(() => {
    const existing = loadRecent();
    if (currentTrainNumber && /^\d{5}$/.test(currentTrainNumber)) {
      const prev = existing.find((i) => i.trainNumber === currentTrainNumber);
      const updated: RecentTrainItem = {
        trainNumber: currentTrainNumber,
        trainName: currentTrainName?.trim() || prev?.trainName || `Train ${currentTrainNumber}`,
        routeLabel: currentRouteLabel || prev?.routeLabel,
        favorite: prev?.favorite ?? false,
        savedAt: Date.now(),
      };
      const merged = [
        updated,
        ...existing.filter((i) => i.trainNumber !== currentTrainNumber),
      ].sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)) || b.savedAt - a.savedAt);
      saveRecent(merged);
      setItems(merged.slice(0, MAX_RECENT));
    } else {
      setItems(existing);
    }
  }, [currentTrainNumber, currentTrainName, currentRouteLabel]);

  function toggleFavorite(trainNumber: string) {
    setItems((prev) => {
      const next = prev
        .map((item) =>
          item.trainNumber === trainNumber
            ? { ...item, favorite: !item.favorite }
            : item,
        )
        .sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)) || b.savedAt - a.savedAt);
      saveRecent(next);
      return next;
    });
  }

  if (items.length === 0) return null;

  return (
    <div className="etn-recent-bar" aria-label="Recent and Favorite Trains">
      <div className="etn-recent-head">
        <span className="etn-recent-label">Recent &amp; ★ Saved Trains</span>
        <span className="etn-recent-hint">1-tap track</span>
      </div>
      <div className="etn-filter-row">
        {items.map((item) => (
          <div key={item.trainNumber} className="etn-recent-chip-wrap">
            <button
              type="button"
              onClick={() => toggleFavorite(item.trainNumber)}
              className={`etn-recent-star ${item.favorite ? 'etn-recent-star--on' : ''}`}
              aria-label={item.favorite ? `Unfavorite ${item.trainNumber}` : `Favorite ${item.trainNumber}`}
              title={item.favorite ? 'Remove favorite' : 'Pin as favorite'}
            >
              {item.favorite ? '★' : '☆'}
            </button>
            <Link
              href={`/rail?train=${item.trainNumber}`}
              className={`etn-filter-chip ${
                currentTrainNumber === item.trainNumber ? 'etn-filter-chip--active' : ''
              }`}
            >
              {item.trainNumber}
              {item.routeLabel ? ` · ${item.routeLabel}` : ''}
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
