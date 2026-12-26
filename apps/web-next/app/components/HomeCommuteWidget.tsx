'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { COMMUTE_KEY, type PinnedCommute } from './auth-store';
import { useAppLang } from './LanguageToggle';

const DEFAULT_COMMUTES: readonly PinnedCommute[] = [
  {
    mode: 'Metro',
    from: 'New Delhi',
    to: 'IGI Airport (T3)',
    networkLabel: 'Delhi Metro · Airport Express',
    href: '/metro/delhi/route?from=49&to=154',
  },
  {
    mode: 'Metro',
    from: 'Rajiv Chowk',
    to: 'Kashmere Gate',
    networkLabel: 'Delhi Metro · Yellow Line',
    href: '/metro/delhi/route?from=rajiv-chowk&to=kashmere-gate',
  },
  {
    mode: 'Metro',
    from: 'Aluva',
    to: 'M. G. Road',
    networkLabel: 'Kochi Metro · Line 1',
    href: '/metro/kochi/route?from=ALVA&to=MGRD',
  },
  {
    mode: 'Train',
    from: 'MMCT',
    to: 'NDLS',
    networkLabel: '12951 Mumbai Rajdhani',
    href: '/rail?train=12951',
  },
];

export function HomeCommuteWidget() {
  const [lang] = useAppLang();
  const [pinned, setPinned] = useState<PinnedCommute | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(COMMUTE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PinnedCommute;
        if (parsed && parsed.from && parsed.to && parsed.href) {
          setPinned(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const active = pinned ?? DEFAULT_COMMUTES[selectedIdx] ?? DEFAULT_COMMUTES[0];

  function handlePinPreset(item: PinnedCommute) {
    setPinned(item);
    setSavedNotice(true);
    try {
      window.localStorage.setItem(COMMUTE_KEY, JSON.stringify(item));
    } catch {
      // ignore storage errors
    }
    setTimeout(() => setSavedNotice(false), 2200);
  }

  function handleClearPinned() {
    setPinned(null);
    try {
      window.localStorage.removeItem(COMMUTE_KEY);
    } catch {
      // ignore storage errors
    }
  }

  return (
    <section className="etn-commute-strip" aria-label="Daily Commute & Live Shortcut">
      <div className="etn-commute-strip-main">
        <div className="etn-commute-strip-info">
          <div className="etn-commute-strip-badges">
            <span className="etn-commute-pill">
              {lang === 'hi'
                ? pinned ? 'पिन किया गया रूट' : 'डेली कम्यूट'
                : pinned ? 'Pinned Commute' : 'Daily Commute'}
            </span>
            <span className="etn-commute-net">{active.networkLabel}</span>
            {savedNotice && <span className="etn-commute-saved">{lang === 'hi' ? 'सेव हुआ ✓' : 'Saved ✓'}</span>}
          </div>
          <strong className="etn-commute-strip-title">
            {active.from} → {active.to}
          </strong>
        </div>

        <div className="etn-commute-strip-actions">
          {!pinned ? (
            <button
              type="button"
              className="etn-commute-pin-btn"
              onClick={() => handlePinPreset(active)}
            >
              {lang === 'hi' ? 'रूट पिन करें' : 'Pin Route'}
            </button>
          ) : (
            <button
              type="button"
              className="etn-commute-pin-btn"
              onClick={handleClearPinned}
            >
              {lang === 'hi' ? 'बदलें' : 'Switch'}
            </button>
          )}
          <Link href={active.href} className="etn-commute-go-btn">
            {lang === 'hi' ? 'लाइव रूट खोलें →' : 'Open Live Route →'}
          </Link>
        </div>
      </div>

      {!pinned && (
        <div className="etn-commute-presets" role="group" aria-label="Quick commute presets">
          {DEFAULT_COMMUTES.map((item, idx) => (
            <button
              key={`${item.from}-${item.to}`}
              type="button"
              className={`etn-commute-chip ${idx === selectedIdx ? 'etn-commute-chip--active' : ''}`}
              onClick={() => setSelectedIdx(idx)}
            >
              {item.mode}: {item.from} → {item.to}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
