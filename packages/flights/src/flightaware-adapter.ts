// FlightAware AeroAPI Standard adapter (runs behind packages/providers hub).
// Enforces HTTPS, API key header, and hard monthly cap via FLIGHTAWARE_AEROAPI_STANDARD manifest.
// Never sets the Trust Contract label itself; the hub assigns OFFICIAL_API from the manifest.
import type { Adapter, RawObservation } from '../../providers/src/hub.ts';
import { ProviderError } from '../../providers/src/resilience.ts';

export interface FlightAwareAdapterOptions {
  apiKey: string;
  baseUrl?: string;
  fetchFn?: typeof fetch;
}

export function extractFlightIdent(entityId: string): string | null {
  const m = /^(?:flight:)?([A-Za-z0-9]{2,8})$/.exec(entityId.trim());
  return m ? m[1]!.toUpperCase() : null;
}

export function createFlightAwareAdapter(opts: FlightAwareAdapterOptions): Adapter {
  const apiKey = opts.apiKey.trim();
  if (!apiKey) throw new Error('flightaware_api_key_required');

  const baseUrl = (opts.baseUrl ?? 'https://aeroapi.flightaware.com/aeroapi').replace(/\/+$/, '');
  if (new URL(baseUrl).protocol !== 'https:') throw new Error('flightaware_base_url_must_be_https');

  const fetchImpl = opts.fetchFn ?? fetch;

  return {
    async fetch({ entityId, mode }): Promise<RawObservation[]> {
      if (mode !== 'flight') return [];
      const ident = extractFlightIdent(entityId);
      if (!ident) return [];

      const res = await fetchImpl(`${baseUrl}/flights/${encodeURIComponent(ident)}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'x-apikey': apiKey,
        },
      });

      if (res.status === 404 || res.status === 204) return [];
      if (res.status === 429 || res.status >= 500) {
        throw new ProviderError(`FlightAware transient HTTP ${res.status}`, true);
      }
      if (!res.ok) {
        throw new ProviderError(`FlightAware permanent HTTP ${res.status}`, false);
      }

      const json = (await res.json()) as { flights?: Array<{ last_position?: { latitude?: number; longitude?: number; timestamp?: string } }> };
      const pos = json.flights?.[0]?.last_position;
      if (!pos || typeof pos.latitude !== 'number' || typeof pos.longitude !== 'number' || !pos.timestamp) {
        return [];
      }
      const observedAt = Date.parse(pos.timestamp);
      if (!Number.isFinite(observedAt)) return [];

      return [{ entityId, lat: pos.latitude, lon: pos.longitude, observedAt }];
    },
  };
}
