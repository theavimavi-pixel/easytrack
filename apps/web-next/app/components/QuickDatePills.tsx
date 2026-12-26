'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BOOKINGS_KEY, type BookingReference } from './auth-store';

function toIsoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function getNextSaturdayOffset(): number {
  const day = new Date().getDay();
  const diff = (6 - day + 7) % 7;
  return diff === 0 ? 7 : diff;
}

export function QuickDatePills({
  currentDate,
  onSelectDate,
  vaultEntry,
}: {
  currentDate: string;
  onSelectDate: (iso: string) => void;
  vaultEntry?: {
    type: BookingReference['type'];
    title: string;
    partner: string;
  };
}) {
  const [saved, setSaved] = useState(false);

  const presets = [
    { label: 'Today', iso: toIsoDate(0) },
    { label: 'Tomorrow', iso: toIsoDate(1) },
    { label: 'This Weekend', iso: toIsoDate(getNextSaturdayOffset()) },
  ];

  function handleSaveToVault() {
    if (!vaultEntry) return;
    try {
      const raw = window.localStorage.getItem(BOOKINGS_KEY);
      const existing: BookingReference[] = raw ? JSON.parse(raw) : [];
      const item: BookingReference = {
        id: `etn_${Date.now().toString(36)}`,
        type: vaultEntry.type,
        title: vaultEntry.title,
        refCode: 'PLANNED',
        travelDate: currentDate || toIsoDate(1),
        partner: vaultEntry.partner,
      };
      const next = [item, ...(Array.isArray(existing) ? existing : [])].slice(0, 20);
      window.localStorage.setItem(BOOKINGS_KEY, JSON.stringify(next));
      setSaved(true);
      setTimeout(() => setSaved(false), 2600);
    } catch {
      // ignore storage errors
    }
  }

  return (
    <div className="etn-qdate-bar">
      <div className="etn-qdate-pills" role="group" aria-label="Quick travel date presets">
        <span className="etn-qdate-lbl">Quick Date:</span>
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            className={`etn-qdate-pill ${currentDate === p.iso ? 'etn-qdate-pill--active' : ''}`}
            onClick={() => onSelectDate(p.iso)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {vaultEntry && (
        <div className="etn-qdate-vault">
          <button type="button" className="etn-qdate-save" onClick={handleSaveToVault}>
            {saved ? 'Saved to My Trips ✓' : '+ Save to My Trips'}
          </button>
          {saved && (
            <Link href="/account" className="etn-qdate-link">
              View Vault →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
