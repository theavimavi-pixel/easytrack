'use client';

import { useState } from 'react';
import Link from 'next/link';

export interface RailFilterTrainItem {
  trainNumber: string;
  name: string;
  originCode: string;
  destinationCode: string;
  category?: string;
}

type FilterKey = 'all' | 'rajdhani' | 'shatabdi' | 'express';

const FILTERS: ReadonlyArray<{ id: FilterKey; label: string }> = [
  { id: 'all', label: 'All Trains' },
  { id: 'rajdhani', label: 'Rajdhani' },
  { id: 'shatabdi', label: 'Shatabdi / Vande Bharat' },
  { id: 'express', label: 'Superfast / Express' },
];

export function RailSmartFilters({
  trains,
  activeTrainNumber,
}: {
  trains: readonly RailFilterTrainItem[];
  activeTrainNumber: string;
}) {
  const [filter, setFilter] = useState<FilterKey>('all');

  const filtered = trains.filter((t) => {
    const text = `${t.name} ${t.category ?? ''}`.toLowerCase();
    if (filter === 'all') return true;
    if (filter === 'rajdhani') return text.includes('rajdhani');
    if (filter === 'shatabdi') return text.includes('shatabdi') || text.includes('vande');
    return !text.includes('rajdhani') && !text.includes('shatabdi') && !text.includes('vande');
  });

  const displayList = filtered.length > 0 ? filtered : trains;

  return (
    <div className="etn-rail-smart-bar">
      <div className="etn-rail-filter-tabs" role="tablist" aria-label="Filter trains by type">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            className={`etn-rail-ftab ${filter === f.id ? 'etn-rail-ftab--active' : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="etn-filter-row" aria-label="Quick Train Selector">
        {displayList.map((t) => (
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
    </div>
  );
}
