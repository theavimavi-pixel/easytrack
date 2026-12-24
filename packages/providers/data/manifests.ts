// Licence records for sources we have researched (Phase 0 register + Step 7 modules).
// These make licence terms and hard monthly caps enforceable in code.
// Unconfirmed permissions are ALWAYS treated as NOT allowed until confirmed in writing.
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

export const FLIGHTAWARE_AEROAPI_STANDARD: ProviderManifest = {
  id: 'flightaware-aeroapi-standard', name: 'FlightAware AeroAPI', plan: 'Standard (hard monthly cap)',
  modes: ['flight'], label: 'OFFICIAL_API', method: 'api',
  defaultConfidence: 0.85, priority: 10,
  limits: { perMinute: 60, monthlyCap: 1_000, costPerCall: 1, unit: 'requests' },
  resilience: { attempts: 2, baseDelayMs: 500, breakerFailures: 4, breakerOpenMs: 60_000 },
  licence: {
    allows: { display_own_app: true, store_history: false, b2b_api: false },
    note: 'Commercial AeroAPI Standard requires an active paid key. Hard monthly cap prevents runaway billing. History storage and B2B redistribution remain disabled until confirmed in writing by FlightAware.',
    evidenceUrl: 'https://www.flightaware.com/commercial/aeroapi/', checkedOn: '2026-12-24',
    needsWrittenAgreementFor: ['store_history', 'b2b_api'],
  },
};

export const DELHI_OTD_BUS_GTFS_RT: ProviderManifest = {
  id: 'delhi-otd-bus-gtfs-rt', name: 'Delhi Open Transit Data (Buses)', plan: 'GTFS-Realtime API',
  modes: ['bus'], label: 'OPERATOR_REPORTED', method: 'operator_feed',
  defaultConfidence: 0.75, priority: 10,
  limits: { perMinute: 60, monthlyCap: 30_000, costPerCall: 1, unit: 'requests' },
  resilience: { attempts: 2, baseDelayMs: 500, breakerFailures: 4, breakerOpenMs: 60_000 },
  licence: {
    allows: { display_own_app: true, store_history: false, b2b_api: false },
    note: 'Delhi Transport Stack / Open Transit Data bus feed (requires registered API key). History storage and B2B redistribution remain disabled until written terms are confirmed.',
    evidenceUrl: 'https://delhi.transportstack.in/', checkedOn: '2026-12-24',
    needsWrittenAgreementFor: ['store_history', 'b2b_api'],
  },
};

export const LOGISTICS_AIS140_OWNER_CONSENT: ProviderManifest = {
  id: 'logistics-ais140', name: 'AIS-140 Telematics (Owner Consent)', plan: 'Customer fleet devices',
  modes: ['logistics'], label: 'VERIFIED_LIVE_GPS', method: 'gps',
  defaultConfidence: 0.9, priority: 10,
  limits: { perMinute: 120, monthlyCap: 10_000, costPerCall: 1, unit: 'requests' },
  resilience: { attempts: 2, baseDelayMs: 300, breakerFailures: 5, breakerOpenMs: 30_000 },
  licence: {
    allows: { display_own_app: true, store_history: false, b2b_api: false },
    note: 'AIS-140 GPS devices may only be polled with explicit, unrevoked owner consent (DPDP Act). No background tracking without consent; history storage and B2B API require separate written consent.',
    evidenceUrl: 'https://parivahan.gov.in/', checkedOn: '2026-12-24',
    needsWrittenAgreementFor: ['store_history', 'b2b_api'],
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

export const MANIFESTS: readonly ProviderManifest[] = [
  RAILRADAR_DEVELOPER,
  OPENSKY_BLOCKED,
  FLIGHTAWARE_AEROAPI_STANDARD,
  DELHI_OTD_BUS_GTFS_RT,
  LOGISTICS_AIS140_OWNER_CONSENT,
  SIMULATOR,
];
