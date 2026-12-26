'use client';

import { useState } from 'react';
import { COMMUTE_KEY, type PinnedCommute } from '../components/auth-store';

export function MetroRouteActions({
  fromName,
  toName,
  networkName,
  href,
  summaryText,
}: {
  fromName: string;
  toName: string;
  networkName: string;
  href: string;
  summaryText: string;
}) {
  const [pinned, setPinned] = useState(false);
  const [shared, setShared] = useState('');

  function handlePinCommute() {
    const payload: PinnedCommute = {
      mode: 'Metro',
      from: fromName,
      to: toName,
      networkLabel: networkName,
      href,
    };
    try {
      window.localStorage.setItem(COMMUTE_KEY, JSON.stringify(payload));
      setPinned(true);
      setTimeout(() => setPinned(false), 2600);
    } catch {
      // ignore storage errors
    }
  }

  async function handleShare() {
    const fullText = `${fromName} → ${toName} (${networkName})\n${summaryText}\n${
      typeof window !== 'undefined' ? window.location.href : ''
    }`.trim();
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: `${fromName} → ${toName} Metro`, text: fullText });
        setShared('Shared ✓');
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(fullText);
        setShared('Copied ✓');
      }
    } catch {
      setShared('Ready');
    }
    setTimeout(() => setShared(''), 2200);
  }

  return (
    <div className="etn-metro-route-actions">
      <button type="button" className="etn-filter-chip etn-filter-chip--active" onClick={handlePinCommute}>
        {pinned ? 'Pinned to Home ✓' : 'Pin as Daily Commute'}
      </button>
      <button type="button" className="etn-filter-chip" onClick={handleShare}>
        {shared || 'Share Route'}
      </button>
      <button
        type="button"
        className="etn-filter-chip"
        onClick={() => {
          if (typeof window !== 'undefined') window.print();
        }}
      >
        Print
      </button>
    </div>
  );
}
