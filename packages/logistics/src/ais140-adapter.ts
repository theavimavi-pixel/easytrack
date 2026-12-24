// Logistics AIS-140 device adapter with mandatory DPDP owner-consent enforcement.
// A device may NEVER be polled unless explicit, unrevoked owner consent is recorded.
import type { Adapter, RawObservation } from '../../providers/src/hub.ts';
import { ProviderError } from '../../providers/src/resilience.ts';

export interface OwnerConsentRecord {
  deviceId: string;
  ownerId: string;
  granted: boolean;
  grantedAt: string;
  revokedAt: string | null;
}

export function hasActiveOwnerConsent(consent: OwnerConsentRecord | undefined): boolean {
  if (!consent) return false;
  if (!consent.granted) return false;
  if (!consent.ownerId.trim()) return false;
  if (consent.revokedAt !== null) return false;
  return true;
}

export interface Ais140AdapterOptions {
  apiKey: string;
  baseUrl: string;
  getConsent: (deviceId: string) => OwnerConsentRecord | undefined;
  fetchFn?: typeof fetch;
}

export function createAis140Adapter(opts: Ais140AdapterOptions): Adapter {
  const apiKey = opts.apiKey.trim();
  if (!apiKey) throw new Error('ais140_api_key_required');

  const baseUrl = opts.baseUrl.replace(/\/+$/, '');
  if (new URL(baseUrl).protocol !== 'https:') throw new Error('ais140_base_url_must_be_https');

  const fetchImpl = opts.fetchFn ?? fetch;

  return {
    async fetch({ entityId, mode }): Promise<RawObservation[]> {
      if (mode !== 'logistics') return [];
      const deviceId = entityId.trim().replace(/^logistics:/i, '');
      if (!deviceId) return [];

      // Mandatory DPDP owner-consent gate before any outbound call.
      const consent = opts.getConsent(deviceId);
      if (!hasActiveOwnerConsent(consent)) {
        throw new ProviderError('owner_consent_required', false);
      }

      const res = await fetchImpl(`${baseUrl}/devices/${encodeURIComponent(deviceId)}/latest`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-API-Key': apiKey,
        },
      });

      if (res.status === 404 || res.status === 204) return [];
      if (res.status === 429 || res.status >= 500) {
        throw new ProviderError(`AIS-140 transient HTTP ${res.status}`, true);
      }
      if (!res.ok) {
        throw new ProviderError(`AIS-140 permanent HTTP ${res.status}`, false);
      }

      const json = (await res.json()) as { lat?: number; lon?: number; accuracyM?: number; observedAt?: string | number };
      const observedAt =
        typeof json.observedAt === 'number'
          ? json.observedAt
          : typeof json.observedAt === 'string'
            ? Date.parse(json.observedAt)
            : Number.NaN;

      if (
        typeof json.lat !== 'number' ||
        typeof json.lon !== 'number' ||
        typeof json.accuracyM !== 'number' ||
        !Number.isFinite(observedAt)
      ) {
        return [];
      }

      return [{
        entityId,
        lat: json.lat,
        lon: json.lon,
        accuracyM: json.accuracyM,
        observedAt,
      }];
    },
  };
}
