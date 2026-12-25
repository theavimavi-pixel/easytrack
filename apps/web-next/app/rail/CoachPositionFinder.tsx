'use client';

import { useEffect, useState } from 'react';

interface CoachPositionFinderProps {
  trainNumber: string;
  coaches: readonly string[];
}

function storageKey(trainNumber: string): string {
  return `etn_train_card_v1_${trainNumber}`;
}

function normalizeCoach(raw: string): string {
  return raw.trim().toUpperCase();
}

export function CoachPositionFinder({ trainNumber, coaches }: CoachPositionFinderProps) {
  const [selectedCoach, setSelectedCoach] = useState<string>('');

  useEffect(() => {
    function syncFromStorage() {
      try {
        const raw = window.localStorage.getItem(storageKey(trainNumber));
        if (!raw) return;
        const parsed = JSON.parse(raw) as { coach?: string };
        if (parsed.coach && parsed.coach.trim()) {
          setSelectedCoach(normalizeCoach(parsed.coach));
        }
      } catch {
        // Ignore storage errors
      }
    }

    syncFromStorage();

    function handleCardUpdated(event: Event) {
      const custom = event as CustomEvent<{ trainNumber?: string; coach?: string }>;
      if (custom.detail?.trainNumber === trainNumber) {
        setSelectedCoach(normalizeCoach(custom.detail.coach ?? ''));
      }
    }

    window.addEventListener('etn-coach-card-updated', handleCardUpdated);
    return () => window.removeEventListener('etn-coach-card-updated', handleCardUpdated);
  }, [trainNumber]);

  if (coaches.length === 0) return null;

  const matchedIndex = selectedCoach
    ? coaches.findIndex((c) => normalizeCoach(c) === selectedCoach)
    : -1;

  const engineIndex = coaches.findIndex((c) => {
    const u = normalizeCoach(c);
    return u.startsWith('ENG') || u.startsWith('LOCO');
  });

  const posFromEngine =
    matchedIndex >= 0
      ? engineIndex === 0
        ? matchedIndex
        : matchedIndex + 1
      : null;
  const posFromRear = matchedIndex >= 0 ? coaches.length - matchedIndex : null;

  return (
    <div className="etn-coach-card" aria-label="Interactive Coach Position Finder">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.45rem',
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
          Tap Your Coach ({coaches.length} units)
        </span>
        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5A5A60' }}>
          Engine → Rear · Swipe →
        </span>
      </div>

      <div className="etn-coach-strip" role="listbox" aria-label="Coach sequence">
        {coaches.map((coach, idx) => {
          const upper = normalizeCoach(coach);
          const isEngine = upper.startsWith('ENG') || upper.startsWith('LOCO');
          const isAc = /^(A|B|CC|EC|H|M|E)\d*$/i.test(upper);
          const isSelected = matchedIndex === idx;

          return (
            <button
              key={`${coach}-${idx}`}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => setSelectedCoach(isSelected ? '' : upper)}
              className={`etn-coach-pill ${
                isSelected
                  ? 'etn-coach-pill--selected'
                  : isEngine
                    ? 'etn-coach-pill--engine'
                    : isAc
                      ? 'etn-coach-pill--ac'
                      : ''
              }`}
            >
              {coach}
            </button>
          );
        })}
      </div>

      {matchedIndex >= 0 && posFromEngine !== null && posFromRear !== null && (
        <div className="etn-coach-callout">
          <strong>{coaches[matchedIndex]}</strong>:{' '}
          {engineIndex === 0 && matchedIndex === 0
            ? 'Locomotive (Front of train)'
            : `#${posFromEngine} behind Engine · #${posFromRear} from Rear`}
        </div>
      )}
    </div>
  );
}
