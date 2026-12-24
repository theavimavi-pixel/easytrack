// DEV ONLY: the whole live pipeline with simulated providers. Simulated providers are refused by the hub unless
// allowSimulated is set, and only this file sets it. Production wiring must never import this file.
import type { Label, Method, Mode } from '../../../packages/contracts/src/trust.ts';
import { createHub } from '../../../packages/providers/src/hub.ts';
import type { Adapter } from '../../../packages/providers/src/hub.ts';
import type { ProviderManifest } from '../../../packages/providers/src/manifest.ts';
import { SIMULATOR } from '../../../packages/providers/data/manifests.ts';
import { randomBytes } from 'node:crypto';
import { createAuth } from '../../../packages/identity/src/auth.ts';
import { createAccounts } from './accounts.ts';
import type { AccountsOptions } from './accounts.ts';
import { createApp } from './app.ts';
import { createBookingApi } from './booking-api.ts';
import { createPoller } from './live.ts';
import type { Target } from './live.ts';
import { simulateTick } from './simulator.ts';

// Very short stale limits (10 s) so the downgrade from live to stale to unavailable is visible within a minute.
export const DEMO_LIMITS: Record<Mode, number> = { rail: 10, metro: 10, flight: 10, bus: 10, logistics: 10 };
export const TARGETS: Target[] = [
  { entityId: 'SIM-TRAIN-1', mode: 'metro' },
  { entityId: 'SIM-TRAIN-2', mode: 'rail' },
  { entityId: 'SIM-TRAIN-3', mode: 'bus' },
];

const manifest = (id: string, mode: Mode, label: Label, method: Method, confidence: number): ProviderManifest => ({
  ...SIMULATOR, id, name: `Simulator (${mode})`, plan: 'development only', modes: [mode], label, method, defaultConfidence: confidence,
});

function adapterFor(entityId: string, start: number, now: () => number): Adapter {
  return {
    async fetch(q) {
      if (q.entityId !== entityId) return [];
      const o = simulateTick(now() - start, now()).find((x) => x.entityId === entityId);
      return o ? [{ entityId: o.entityId, lat: o.lat, lon: o.lon, observedAt: o.observedAt, accuracyM: o.accuracyM }] : [];
    },
  };
}

export function devProviders(now: () => number) {
  const start = now();
  return [
    { manifest: manifest('sim-gps', 'metro', 'VERIFIED_LIVE_GPS', 'gps', 0.95), adapter: adapterFor('SIM-TRAIN-1', start, now) },
    { manifest: manifest('sim-crowd', 'rail', 'THIRD_PARTY_CROWDSOURCED', 'crowdsourced', 0.6), adapter: adapterFor('SIM-TRAIN-2', start, now) },
    { manifest: manifest('sim-api', 'bus', 'OFFICIAL_API', 'api', 0.8), adapter: adapterFor('SIM-TRAIN-3', start, now) },
  ];
}

export function createDevStack(opts: { now?: () => number; sendCode?: (email: string, code: string) => void; adminEmails?: readonly string[]; ipLimit?: AccountsOptions['ipLimit']; clientIp?: AccountsOptions['clientIp'] } = {}) {
  const now = opts.now ?? Date.now;
  const hub = createHub({ providers: devProviders(now), now, allowSimulated: true });
  // DEV ONLY: there is no email provider yet, so sign-in codes are printed on the server console. The secret is random per process.
  const sendCode = opts.sendCode ?? ((email: string, code: string) => console.log(`[DEV ONLY] sign-in code for ${email}: ${code}`));
  const auth = createAuth({ secret: randomBytes(32).toString('hex'), sendCode, now });
  const adminEmails = opts.adminEmails ?? (process.env.ETN_ADMIN_EMAILS ?? 'admin@example.test').split(',');
  const accounts = createAccounts({ auth, adminEmails, dev: true, now, ipLimit: opts.ipLimit, clientIp: opts.clientIp });
  const booking = createBookingApi({
    policy: {
      companyRegistered: process.env.ETN_COMPANY_REGISTERED === 'true',
      ondcParticipantApproved: process.env.ETN_ONDC_PARTICIPANT_APPROVED === 'true',
      irctcAuthorisedPartner: process.env.ETN_IRCTC_AUTHORISED_PARTNER === 'true',
    },
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET ?? '',
    razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? '',
    now,
  });
  const app = createApp({ now, limits: DEMO_LIMITS, hub, accounts, booking });
  const poller = createPoller({ hub, ingest: app.ingest, targets: () => TARGETS, use: 'display_own_app' });
  return { app, hub, poller };
}
