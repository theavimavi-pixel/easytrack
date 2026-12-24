// Pure helpers for the status page (no DOM), unit-tested in Node.
export const BREAKER_TEXT = { closed: 'Healthy', open: 'Paused after repeated failures', half_open: 'Testing recovery' };

export function ageText(at, now) {
  if (at === null || at === undefined) return 'never';
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return `${Math.floor(s / 3600)} h ago`;
}

export function budgetText(b) {
  const unit = b.unit === 'requests' || !b.unit ? 'calls' : b.unit;
  if (b.cap === 0) return 'Blocked: the monthly cap is 0';
  return b.cap === null ? `${b.used} ${unit} this month, no cap` : `${b.used} of ${b.cap} ${unit} this month`;
}

export const budgetFraction = (b) => (b.cap === null || b.cap === 0 ? null : Math.min(1, b.used / b.cap));

export function overall(providers) {
  if (providers.length === 0) return 'No data sources are configured.';
  const bad = providers.filter((p) => p.breaker !== 'closed').length;
  return bad === 0 ? `All ${providers.length} data sources are healthy.` : `${bad} of ${providers.length} data sources need attention.`;
}

/** Counts of what screens may currently claim. "live" means a fresh live claim; "stale" means last known position only. */
export function summarise(entities) {
  const out = { live: 0, stale: 0, unavailable: 0, notLive: 0 };
  for (const e of entities) {
    if (e.label === 'DATA_UNAVAILABLE') out.unavailable++;
    else if (e.liveClaimAllowed) out.live++;
    else if (e.stale) out.stale++;
    else out.notLive++;
  }
  return out;
}
