// EasyTrackNow Trust Contract (Milestone 1a). Pure TypeScript, zero dependencies.
// Rule: a label is decided by HOW the data was obtained, never by the UI.

export const LABELS = [
  'VERIFIED_LIVE_GPS', 'OFFICIAL_API', 'OPERATOR_REPORTED', 'THIRD_PARTY_CROWDSOURCED',
  'SCHEDULED', 'PREDICTED', 'DATA_UNAVAILABLE',
] as const;
export type Label = (typeof LABELS)[number];

export const METHODS = ['gps', 'api', 'operator_feed', 'crowdsourced', 'timetable', 'model', 'none'] as const;
export type Method = (typeof METHODS)[number];

export const MODES = ['rail', 'metro', 'flight', 'bus', 'logistics'] as const;
export type Mode = (typeof MODES)[number];

/** The ONLY method each label may be paired with. Scheduled/predicted can never be 'gps'. */
export const METHOD_FOR_LABEL: Record<Label, Method> = {
  VERIFIED_LIVE_GPS: 'gps',
  OFFICIAL_API: 'api',
  OPERATOR_REPORTED: 'operator_feed',
  THIRD_PARTY_CROWDSOURCED: 'crowdsourced',
  SCHEDULED: 'timetable',
  PREDICTED: 'model',
  DATA_UNAVAILABLE: 'none',
};

export const LIVE_LABELS: readonly Label[] = [
  'VERIFIED_LIVE_GPS', 'OFFICIAL_API', 'OPERATOR_REPORTED', 'THIRD_PARTY_CROWDSOURCED',
];
export const isLive = (l: Label): boolean => LIVE_LABELS.includes(l);

export interface Observation {
  entityId: string;
  mode: Mode;
  lat: number | null;
  lon: number | null;
  observedAt: number; // epoch ms, source clock
  receivedAt: number; // epoch ms, our clock
  sourceId: string;
  method: Method;
  accuracyM: number | null;
  confidence: number; // 0..1
  label: Label;
}

/** PLACEHOLDER defaults in seconds. Must be validated per provider in Phase 0. */
export const STALE_AFTER_S: Record<Mode, number> = { rail: 600, metro: 120, flight: 120, bus: 120, logistics: 900 };
export const EXPIRE_FACTOR = 6; // beyond 6x the stale limit a position is no longer shown
export const MAX_FUTURE_SKEW_MS = 60_000;

export type Result<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export function validateObservation(o: Observation, nowMs: number): Result<Observation> {
  const e: string[] = [];
  if (!o.entityId) e.push('entityId required');
  if (!o.sourceId) e.push('sourceId required');
  if (!LABELS.includes(o.label)) e.push('unknown label');
  else if (METHOD_FOR_LABEL[o.label] !== o.method) {
    e.push(`label ${o.label} requires method ${METHOD_FOR_LABEL[o.label]}, got ${o.method}`);
  }
  if (!(o.confidence >= 0 && o.confidence <= 1)) e.push('confidence must be within 0..1');
  if ((o.lat === null) !== (o.lon === null)) e.push('lat and lon must both be set or both null');
  const hasPos = o.lat !== null && o.lon !== null;
  if (o.lat !== null && o.lon !== null && (o.lat < -90 || o.lat > 90 || o.lon < -180 || o.lon > 180)) {
    e.push('lat/lon out of range');
  }
  if (o.accuracyM !== null && o.accuracyM < 0) e.push('accuracyM must be >= 0');
  if (o.label === 'VERIFIED_LIVE_GPS' && (!hasPos || o.accuracyM === null)) {
    e.push('VERIFIED_LIVE_GPS requires a position and an accuracy');
  }
  if (o.label === 'DATA_UNAVAILABLE' && hasPos) e.push('DATA_UNAVAILABLE must not carry a position');
  if (!Number.isFinite(o.observedAt)) e.push('observedAt must be a timestamp');
  else if (o.observedAt > nowMs + MAX_FUTURE_SKEW_MS) e.push('observedAt is in the future');
  return e.length ? { ok: false, errors: e } : { ok: true, value: o };
}

export interface View {
  label: Label;
  stale: boolean;
  ageS: number;
  /** True only for a live label whose data is fresh. UI may use the word "live" only then. */
  liveClaimAllowed: boolean;
}

/** What a screen may show right now: stale data loses its "live" claim, very old data becomes UNAVAILABLE. */
export function viewOf(o: Observation, nowMs: number, limits: Record<Mode, number> = STALE_AFTER_S): View {
  const ageS = Math.max(0, Math.round((nowMs - o.observedAt) / 1000));
  if (!isLive(o.label)) return { label: o.label, stale: false, ageS, liveClaimAllowed: false };
  const limit = limits[o.mode];
  if (ageS > limit * EXPIRE_FACTOR) return { label: 'DATA_UNAVAILABLE', stale: true, ageS, liveClaimAllowed: false };
  return { label: o.label, stale: ageS > limit, ageS, liveClaimAllowed: ageS <= limit };
}

export type Outcome = 'accepted' | 'duplicate' | 'out_of_order' | 'rejected' | 'not_live';

/** Latest live state per entity. Scheduled/predicted data is refused here: it belongs in its own tables. */
export function createLatestStore() {
  const latest = new Map<string, Observation>();
  return {
    ingest(o: Observation, nowMs: number): { outcome: Outcome; errors?: string[] } {
      const v = validateObservation(o, nowMs);
      if (!v.ok) return { outcome: 'rejected', errors: v.errors };
      if (!isLive(o.label)) return { outcome: 'not_live' };
      const cur = latest.get(o.entityId);
      if (cur) {
        if (o.observedAt < cur.observedAt) return { outcome: 'out_of_order' };
        if (o.observedAt === cur.observedAt && o.sourceId === cur.sourceId) return { outcome: 'duplicate' };
      }
      latest.set(o.entityId, o);
      return { outcome: 'accepted' };
    },
    get: (entityId: string): Observation | undefined => latest.get(entityId),
    all: (): Observation[] => [...latest.values()],
  };
}
