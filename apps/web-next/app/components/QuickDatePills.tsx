'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BOOKINGS_KEY, type BookingReference } from './auth-store';

function toLocalIsoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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
  const [savedLabel, setSavedLabel] = useState('');

  const presets = [
    { label: 'Today', iso: toLocalIsoDate(0) },
    { label: 'Tomorrow', iso: toLocalIsoDate(1) },
    { label: 'This Weekend', iso: toLocalIsoDate(getNextSaturdayOffset()) },
  ];

  function handleSaveToVault() {
    if (!vaultEntry) return;
    try {
      const raw = window.localStorage.getItem(BOOKINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const existing: BookingReference[] = Array.isArray(parsed) ? parsed : [];
      const travelDate = currentDate || toLocalIsoDate(1);
      const normTitle = vaultEntry.title.trim().toLowerCase();
      const alreadyExists = existing.some(
        (b) =>
          b.type === vaultEntry.type &&
          b.title.trim().toLowerCase() === normTitle &&
          b.travelDate === travelDate,
      );
      if (alreadyExists) {
        setSavedLabel('Already in My Trips ✓');
        setTimeout(() => setSavedLabel(''), 2600);
        return;
      }
      const item: BookingReference = {
        id: `etn_${Date.now().toString(36)}`,
        type: vaultEntry.type,
        title: vaultEntry.title.trim(),
        refCode: 'PLANNED',
        travelDate,
        partner: vaultEntry.partner,
      };
      const next = [item, ...existing].slice(0, 20);
      window.localStorage.setItem(BOOKINGS_KEY, JSON.stringify(next));
      setSavedLabel('Saved to My Trips ✓');
      setTimeout(() => setSavedLabel(''), 2600);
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
            {savedLabel || '+ Save to My Trips'}
          </button>
          {savedLabel && (
            <Link href="/account" className="etn-qdate-link">
              View Vault →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
