// RailRadar adapter behind packages/providers hub.
// Rules (ADR-010, ADR-015, Step 5):
// - Runs behind RAILRADAR_DEVELOPER manifest (THIRD_PARTY_CROWDSOURCED, display_own_app only, 30,000 req/month cap).
// - NEVER sets the Trust Contract label (hub assigns THIRD_PARTY_CROWDSOURCED from manifest).
// - Hard-blocks RailRadar PNR, seat, availability, and fare endpoints in code.
import type { Adapter, RawObservation } from '../../providers/src/hub.ts';
import { ProviderError } from '../../providers/src/resilience.ts';

const FORBIDDEN_ENDPOINT_PATTERNS = [
  /\/pnr(\/|$|\?)/i,
  /\/seat(\/|$|\?)/i,
  /\/seats(\/|$|\?)/i,
  /\/availability(\/|$|\?)/i,
  /\/fare(\/|$|\?)/i,
  /\/fares(\/|$|\?)/i,
] as const;

export function validateRailRadarPath(pathname: string): string {
  const cleaned = pathname.trim();
  if (!cleaned.startsWith('/')) throw new Error('railradar_path_must_start_with_slash');
  for (const re of FORBIDDEN_ENDPOINT_PATTERNS) {
    if (re.test(cleaned)) throw new Error('railradar_forbidden_endpoint');
  }
  return cleaned;
}

export interface RailRadarRunningPayload {
  trainNumber: string;
  lat: number | null;
  lon: number | null;
  observedAt: string | number;
  currentStationCode?: string | null;
  delayMinutes?: number | null;
  confidence?: number;
}

export interface RailRadarMeta {
  currentStationCode: string | null;
  delayMinutes: number | null;
}

export interface RailRadarAdapterOptions {
  apiKey: string;
  baseUrl?: string;
  fetchFn?: typeof fetch;
  onMeta?: (entityId: string, meta: RailRadarMeta) => void;
}

export function extractTrainNumber(entityId: string): string | null {
  const m = /^(?:rail:)?(\d{5})$/.exec(entityId.trim());
  return m ? m[1]! : null;
}

export function parseRailRadarPayload(entityId: string, raw: unknown): { observation: RawObservation | null; meta: RailRadarMeta } {
  if (!raw || typeof raw !== 'object') return { observation: null, meta: { currentStationCode: null, delayMinutes: null } };
  const body = raw as Record<string, unknown>;
  const observedRaw = body['observedAt'];
  const observedAt =
    typeof observedRaw === 'number'
      ? observedRaw
      : typeof observedRaw === 'string'
        ? Date.parse(observedRaw)
        : Number.NaN;

  const lat = typeof body['lat'] === 'number' && Number.isFinite(body['lat']) ? body['lat'] : null;
  const lon = typeof body['lon'] === 'number' && Number.isFinite(body['lon']) ? body['lon'] : null;
  const confidence = typeof body['confidence'] === 'number' && Number.isFinite(body['confidence']) ? body['confidence'] : undefined;
  const currentStationCode = typeof body['currentStationCode'] === 'string' && body['currentStationCode'].trim() ? body['currentStationCode'].trim().toUpperCase() : null;
  const delayMinutes = typeof body['delayMinutes'] === 'number' && Number.isFinite(body['delayMinutes']) ? Math.round(body['delayMinutes']) : null;

  if (!Number.isFinite(observedAt)) {
    return { observation: null, meta: { currentStationCode, delayMinutes } };
  }

  return {
    observation: {
      entityId,
      lat,
      lon,
      observedAt,
      ...(confidence !== undefined ? { confidence } : {}),
    },
    meta: { currentStationCode, delayMinutes },
  };
}

export function createRailRadarAdapter(opts: RailRadarAdapterOptions): Adapter {
  const apiKey = opts.apiKey.trim();
  if (!apiKey) throw new Error('railradar_api_key_required');

  const baseUrl = (opts.baseUrl ?? 'https://api.railradar.in').replace(/\/+$/, '');
  const parsedBase = new URL(baseUrl);
  if (parsedBase.protocol !== 'https:') throw new Error('railradar_base_url_must_be_https');

  const fetchImpl = opts.fetchFn ?? fetch;

  return {
    async fetch({ entityId, mode }): Promise<RawObservation[]> {
      if (mode !== 'rail') return [];
      const trainNumber = extractTrainNumber(entityId);
      if (!trainNumber) return [];

      const path = validateRailRadarPath(`/v1/trains/${trainNumber}/live`);
      const url = `${baseUrl}${path}`;

      const res = await fetchImpl(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-API-Key': apiKey,
        },
      });

      if (res.status === 404 || res.status === 204) return [];
      if (res.status === 429 || res.status >= 500) {
        throw new ProviderError(`RailRadar transient HTTP ${res.status}`, true);
      }
      if (!res.ok) {
        throw new ProviderError(`RailRadar permanent HTTP ${res.status}`, false);
      }

      const json = (await res.json()) as unknown;
      const { observation, meta } = parseRailRadarPayload(entityId, json);
      opts.onMeta?.(entityId, meta);
      return observation ? [observation] : [];
    },
  };
}
