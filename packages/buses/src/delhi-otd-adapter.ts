// Delhi Open Transit Data (OTD) GTFS-Realtime bus adapter (JSON-decoded vehicle positions fixture contract).
// Runs behind packages/providers hub using DELHI_OTD_BUS_GTFS_RT (OPERATOR_REPORTED, display_own_app only).
import type { Adapter, RawObservation } from '../../providers/src/hub.ts';
import { ProviderError } from '../../providers/src/resilience.ts';

export interface GtfsRtVehicleEntity {
  id: string;
  vehicle?: {
    vehicle?: { id?: string };
    position?: { latitude?: number; longitude?: number };
    timestamp?: number; // epoch seconds
  };
}

export interface DelhiOtdBusAdapterOptions {
  apiKey: string;
  feedUrl?: string;
  fetchFn?: typeof fetch;
}

export function createDelhiOtdBusAdapter(opts: DelhiOtdBusAdapterOptions): Adapter {
  const apiKey = opts.apiKey.trim();
  if (!apiKey) throw new Error('delhi_otd_api_key_required');

  const feedUrl = (opts.feedUrl ?? 'https://otd.delhi.gov.in/api/realtime/VehiclePositions.json').trim();
  if (new URL(feedUrl).protocol !== 'https:') throw new Error('delhi_otd_feed_url_must_be_https');

  const fetchImpl = opts.fetchFn ?? fetch;

  return {
    async fetch({ entityId, mode }): Promise<RawObservation[]> {
      if (mode !== 'bus') return [];
      const wantedId = entityId.trim().replace(/^bus:/i, '');

      const res = await fetchImpl(`${feedUrl}?key=${encodeURIComponent(apiKey)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      if (res.status === 404 || res.status === 204) return [];
      if (res.status === 429 || res.status >= 500) {
        throw new ProviderError(`Delhi OTD transient HTTP ${res.status}`, true);
      }
      if (!res.ok) {
        throw new ProviderError(`Delhi OTD permanent HTTP ${res.status}`, false);
      }

      const json = (await res.json()) as { entity?: GtfsRtVehicleEntity[] };
      const match = (json.entity ?? []).find(
        (e) => e.id === wantedId || e.vehicle?.vehicle?.id === wantedId,
      );
      const pos = match?.vehicle?.position;
      const tsSec = match?.vehicle?.timestamp;
      if (
        !pos ||
        typeof pos.latitude !== 'number' ||
        typeof pos.longitude !== 'number' ||
        typeof tsSec !== 'number' ||
        !Number.isFinite(tsSec)
      ) {
        return [];
      }

      return [{
        entityId,
        lat: pos.latitude,
        lon: pos.longitude,
        observedAt: tsSec * 1000,
      }];
    },
  };
}
