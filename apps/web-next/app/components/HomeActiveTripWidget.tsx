'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface ActiveTrainCard {
  trainNumber: string;
  trainName?: string;
  routeLabel?: string;
  coach?: string;
  berth?: string;
}

export function HomeActiveTripWidget() {
  const [recentTrains, setRecentTrains] = useState<ActiveTrainCard[]>([]);

  useEffect(() => {
    try {
      const collected: ActiveTrainCard[] = [];
      const seen = new Set<string>();

      // 1. Check recent / favorite trains first
      const recentRaw = window.localStorage.getItem('etn_recent_trains_v1');
      if (recentRaw) {
        const parsed = JSON.parse(recentRaw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && typeof item.trainNumber === 'string' && /^\d{5}$/.test(item.trainNumber)) {
              seen.add(item.trainNumber);
              let coach = '';
              let berth = '';
              const cardRaw = window.localStorage.getItem(`etn_train_card_v1_${item.trainNumber}`);
              if (cardRaw) {
                const c = JSON.parse(cardRaw) as { coach?: string; berth?: string };
                coach = c.coach ?? '';
                berth = c.berth ?? '';
              }
              collected.push({
                trainNumber: item.trainNumber,
                trainName: typeof item.trainName === 'string' ? item.trainName : undefined,
                routeLabel: typeof item.routeLabel === 'string' ? item.routeLabel : undefined,
                coach,
                berth,
              });
            }
          }
        }
      }

      // 2. Also pick up any offline saved coach cards not yet in recent list
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (!key || !key.startsWith('etn_train_card_v1_')) continue;
        const num = key.replace('etn_train_card_v1_', '');
        if (!/^\d{5}$/.test(num) || seen.has(num)) continue;
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as { coach?: string; berth?: string };
        if (parsed.coach || parsed.berth) {
          seen.add(num);
          collected.push({
            trainNumber: num,
            coach: parsed.coach,
            berth: parsed.berth,
          });
        }
      }

      setRecentTrains(collected.slice(0, 3));
    } catch {
      // Ignore storage errors
    }
  }, []);

  if (recentTrains.length === 0) return null;

  return (
    <section className="etn-active-trip-strip" aria-label="Resume Your Saved Trips">
      <div className="etn-active-trip-head">
        <span className="etn-trust-badge etn-trust-badge--official">MY ACTIVE TRIPS</span>
        <Link href="/rail" className="etn-active-trip-more">
          Open Rail Hub →
        </Link>
      </div>
      <div className="etn-active-trip-grid">
        {recentTrains.map((t) => (
          <Link key={t.trainNumber} href={`/rail?train=${t.trainNumber}`} className="etn-active-trip-card">
            <strong className="etn-active-trip-title">
              Train {t.trainNumber}
              {t.routeLabel ? ` · ${t.routeLabel}` : ''}
            </strong>
            <span className="etn-active-trip-sub">
              {t.trainName ?? 'Saved Indian Railways Train'}
              {t.coach ? ` · Coach ${t.coach}${t.berth ? ` (${t.berth})` : ''}` : ''}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
