// Watched-train shared-cache service.
// Polls ONLY explicitly watched trains and shares fresh results across callers within cacheTtlMs
// so the 30,000 requests/month RailRadar Developer plan budget is protected.
// Every request states its use ('display_own_app' | 'store_history' | 'b2b_api') and passes through the Hub licence gate.
import { viewOf } from '../../contracts/src/trust.ts';
import type { Observation } from '../../contracts/src/trust.ts';
import type { Hub } from '../../providers/src/hub.ts';
import type { Use } from '../../providers/src/manifest.ts';
import type { RailTimetableCatalogue, RunningStatusView } from './model.ts';
import type { RailRadarMeta } from './railradar-adapter.ts';
import { findTrain } from './search.ts';

interface CachedEntry {
  observation: Observation;
  fetchedAt: number;
  meta: RailRadarMeta;
}

export interface WatchedRailServiceOptions {
  hub: Hub;
  catalogue: RailTimetableCatalogue;
  now?: () => number;
  cacheTtlMs?: number;
  metaLookup?: (entityId: string) => RailRadarMeta | undefined;
}

export function createWatchedRailService(opts: WatchedRailServiceOptions) {
  const now = opts.now ?? Date.now;
  const cacheTtlMs = opts.cacheTtlMs ?? 60_000;
  const watched = new Set<string>();
  const cache = new Map<string, CachedEntry>();

  const toEntityId = (trainNumber: string) => `rail:${trainNumber.trim().replace(/^rail:/i, '')}`;

  return {
    watch(trainNumber: string): void {
      watched.add(toEntityId(trainNumber));
    },

    unwatch(trainNumber: string): void {
      const id = toEntityId(trainNumber);
      watched.delete(id);
      cache.delete(id);
    },

    watchedTrains(): string[] {
      return [...watched].sort();
    },

    async getRunningStatus(trainNumber: string, use: Use = 'display_own_app'): Promise<RunningStatusView> {
      const cleaned = trainNumber.trim().replace(/^rail:/i, '');
      const entityId = toEntityId(cleaned);
      const train = findTrain(opts.catalogue, cleaned);
      const tNow = now();

      if (!watched.has(entityId)) {
        return {
          trainNumber: cleaned,
          trainName: train?.name ?? null,
          asOf: tNow,
          label: 'DATA_UNAVAILABLE',
          stale: false,
          ageS: null,
          liveClaimAllowed: false,
          confidence: 0,
          sourceId: null,
          lat: null,
          lon: null,
          currentStationCode: null,
          delayMinutes: null,
          cached: false,
          watched: false,
          notice: 'Train is not in the watched list; live provider polling is skipped to protect the monthly request budget.',
          bookingAvailable: false,
        };
      }

      // Only reuse display cache for display_own_app; non-display uses MUST always hit the licence gate.
      const existing = cache.get(entityId);
      if (use === 'display_own_app' && existing && tNow - existing.fetchedAt < cacheTtlMs) {
        return buildView(cleaned, train?.name ?? null, existing.observation, existing.meta, tNow, true);
      }

      const res = await opts.hub.query({ entityId, mode: 'rail', use });
      const obs = res.observations[0];

      if (!obs) {
        const licenceBlocked = res.attempts.some((a) => a.reason === 'licence');
        return {
          trainNumber: cleaned,
          trainName: train?.name ?? null,
          asOf: tNow,
          label: 'DATA_UNAVAILABLE',
          stale: false,
          ageS: null,
          liveClaimAllowed: false,
          confidence: 0,
          sourceId: null,
          lat: null,
          lon: null,
          currentStationCode: null,
          delayMinutes: null,
          cached: false,
          watched: true,
          notice: licenceBlocked
            ? `No live provider is licensed for use '${use}'.`
            : 'No fresh running-status observation is currently available.',
          bookingAvailable: false,
        };
      }

      const meta = opts.metaLookup?.(entityId) ?? { currentStationCode: null, delayMinutes: null };
      if (use === 'display_own_app') {
        cache.set(entityId, { observation: obs, fetchedAt: tNow, meta });
      }
      return buildView(cleaned, train?.name ?? null, obs, meta, tNow, false);
    },
  };
}

function buildView(
  trainNumber: string,
  trainName: string | null,
  obs: Observation,
  meta: RailRadarMeta,
  tNow: number,
  cached: boolean,
): RunningStatusView {
  const v = viewOf(obs, tNow);
  const gone = v.label === 'DATA_UNAVAILABLE';
  return {
    trainNumber,
    trainName,
    asOf: tNow,
    label: v.label,
    stale: v.stale,
    ageS: v.ageS,
    liveClaimAllowed: v.liveClaimAllowed,
    confidence: obs.confidence,
    sourceId: obs.sourceId,
    lat: gone ? null : obs.lat,
    lon: gone ? null : obs.lon,
    currentStationCode: gone ? null : meta.currentStationCode,
    delayMinutes: gone ? null : meta.delayMinutes,
    cached,
    watched: true,
    notice: gone
      ? 'Observation is too old and has been downgraded to DATA_UNAVAILABLE with position removed.'
      : v.stale
        ? 'Observation is stale; live claim is withdrawn.'
        : 'Third-party crowdsourced running status (display only; no booking).',
    bookingAvailable: false,
  };
}

export type WatchedRailService = ReturnType<typeof createWatchedRailService>;
