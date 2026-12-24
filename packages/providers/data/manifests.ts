// Licence records for sources we have researched (Phase 0 register, 13 Dec 2026). These are NOT adapters: they make the
// terms enforceable in code. Unconfirmed permissions are treated as NOT allowed until confirmed in writing.
import type { ProviderManifest } from '../src/manifest.ts';

export const RAILRADAR_DEVELOPER: ProviderManifest = {
  id: 'railradar-developer', name: 'RailRadar', plan: 'Developer (₹999 + GST a month)',
  modes: ['rail'], label: 'THIRD_PARTY_CROWDSOURCED', method: 'crowdsourced',
  defaultConfidence: 0.6, priority: 10,
  limits: { perMinute: 120, monthlyCap: 30_000, costPerCall: 1, unit: 'requests' },
  resilience: { attempts: 3, baseDelayMs: 500, breakerFailures: 5, breakerOpenMs: 60_000 },
  licence: {
    allows: { display_own_app: true, store_history: false, b2b_api: false },
    note: 'Own apps and websites only. No resale, bulk redistribution or competing data service without written agreement. The terms I read do not address storing history, so that is treated as not allowed until RailRadar confirms in writing. Do not use its PNR, seat and fare endpoints.',
    evidenceUrl: 'https://railradar.in/terms', checkedOn: '2026-12-13',
    needsWrittenAgreementFor: ['b2b_api', 'store_history'],
  },
};

export const OPENSKY_BLOCKED: ProviderManifest = {
  id: 'opensky', name: 'OpenSky Network', plan: 'free API',
  modes: ['flight'], label: 'THIRD_PARTY_CROWDSOURCED', method: 'crowdsourced',
  defaultConfidence: 0.5, priority: 90,
  limits: { perMinute: null, monthlyCap: 0, costPerCall: 1, unit: 'requests' }, // cap 0: nothing can be spent even if flags are flipped by mistake
  resilience: { attempts: 1, baseDelayMs: 0, breakerFailures: 1, breakerOpenMs: 60_000 },
  licence: {
    allows: { display_own_app: false, store_history: false, b2b_api: false },
    note: 'Research and non-commercial use only; commercial use needs a licence from OpenSky. Recorded here so nobody wires it in by accident.',
    evidenceUrl: 'https://openskynetwork.github.io/opensky-api/', checkedOn: '2026-12-13',
    needsWrittenAgreementFor: ['display_own_app', 'store_history', 'b2b_api'],
  },
};

export const SIMULATOR: ProviderManifest = {
  id: 'simulator', name: 'Simulator', plan: 'development only', simulated: true,
  modes: ['rail', 'metro', 'flight', 'bus', 'logistics'], label: 'VERIFIED_LIVE_GPS', method: 'gps',
  defaultConfidence: 0.95, priority: 0,
  limits: { perMinute: null, monthlyCap: null, costPerCall: 0, unit: 'requests' },
  resilience: { attempts: 1, baseDelayMs: 0, breakerFailures: 3, breakerOpenMs: 10_000 },
  licence: {
    allows: { display_own_app: true, store_history: false, b2b_api: false },
    note: 'Fake data for development. The hub refuses it unless allowSimulated is set, and it may never be stored or served to customers.',
    evidenceUrl: 'https://example.invalid/simulator', checkedOn: '2026-12-14',
  },
};

export const MANIFESTS: readonly ProviderManifest[] = [RAILRADAR_DEVELOPER, OPENSKY_BLOCKED, SIMULATOR];
