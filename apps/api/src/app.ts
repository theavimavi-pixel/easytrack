// Thin HTTP adapter (node:http, zero dependencies). Logic lives in the contracts package, so the
// planned NestJS/Fastify controllers can call the same functions later.
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { createLatestStore, viewOf } from '../../../packages/contracts/src/trust.ts';
import type { Mode, Observation } from '../../../packages/contracts/src/trust.ts';
import { handleMetro } from './metro-api.ts';
import type { MetroCatalogue } from './metro-api.ts';
import { KOCHI, KOCHI_FARES } from '../../../packages/metro/data/kochi.ts';
import { handleRail } from './rail-api.ts';
import type { RailApiDeps } from './rail-api.ts';
import { FIXTURE_RAIL_CATALOGUE } from '../../../packages/rail/data/fixture-timetable.ts';
import type { Hub } from '../../../packages/providers/src/hub.ts';
import type { Accounts } from './accounts.ts';
import type { BookingApiHandler } from './booking-api.ts';

export interface AppOptions {
  now?: () => number;
  limits?: Record<Mode, number>;
  streamEveryMs?: number;
  metro?: MetroCatalogue;
  rail?: RailApiDeps;
  hub?: Hub;
  accounts?: Accounts;
  booking?: BookingApiHandler;
  allowedOrigins?: string[];
}

const HTML = 'text/html; charset=utf-8', JS = 'text/javascript; charset=utf-8', CSS = 'text/css; charset=utf-8';
// Fixed whitelist (paths relative to this file). No user-controlled file path is ever read.
const FILES: Record<string, [string, string]> = {
  '/': ['../../web/index.html', HTML],
  '/app.js': ['../../web/app.js', JS],
  '/app.css': ['../../web/app.css', CSS],
  '/live': ['../../web/live.html', HTML],
  '/home.js': ['../../web/home.js', JS],
  '/metro-device.js': ['../../web/metro-device.js', JS],
  '/metro': ['../../web/metro.html', HTML],
  '/metro.js': ['../../web/metro.js', JS],
  '/metro-view.js': ['../../web/metro-view.js', JS],
  '/account': ['../../web/account.html', HTML],
  '/account.js': ['../../web/account.js', JS],
  '/status': ['../../web/status.html', HTML],
  '/status.js': ['../../web/status.js', JS],
  '/status-view.js': ['../../web/status-view.js', JS],
  '/styleguide': ['../../web/styleguide.html', HTML],
  '/styleguide.js': ['../../web/styleguide.js', JS],
  '/ui/tokens.css': ['../../../packages/ui/src/tokens.css', CSS],
  '/ui/components.css': ['../../../packages/ui/src/components.css', CSS],
  '/ui/ui.js': ['../../../packages/ui/src/ui.js', JS],
};
// The page may ask for the location only for itself (and only when the user taps a button); nothing else is allowed.
const PERMISSIONS = 'geolocation=(self), camera=(), microphone=(), payment=()';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'";

export function createApp(opts: AppOptions = {}) {
  const now = opts.now ?? Date.now;
  const store = createLatestStore();
  const metro: MetroCatalogue = opts.metro ?? { networks: [KOCHI], fareTables: [KOCHI_FARES] };
  const rail: RailApiDeps = opts.rail ?? { catalogue: FIXTURE_RAIL_CATALOGUE };

  const entities = () => store.all().map((o) => {
    const v = viewOf(o, now(), opts.limits);
    const gone = v.label === 'DATA_UNAVAILABLE'; // contract: UNAVAILABLE carries no position
    return {
      entityId: o.entityId, mode: o.mode, lat: gone ? null : o.lat, lon: gone ? null : o.lon,
      label: v.label, stale: v.stale, ageS: v.ageS, liveClaimAllowed: v.liveClaimAllowed,
      confidence: o.confidence, sourceId: o.sourceId, simulated: o.sourceId.startsWith('sim:') || (opts.hub?.isSimulated(o.sourceId) ?? false),
    };
  });

  const json = (res: ServerResponse, code: number, body: unknown) => {
    res.writeHead(code, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    });
    res.end(JSON.stringify(body));
  };

  const route = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    if (reqOrigin && opts.allowedOrigins?.includes(reqOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key');
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }
    }
    const parsedUrl = new URL(req.url ?? '/', 'http://localhost');
    const path = parsedUrl.pathname;
    if (opts.accounts && (await opts.accounts.handle(req, res, path))) return;
    if (opts.booking && (await opts.booking.handle(req, res, path))) return;
    if (req.method !== 'GET') return json(res, 405, { error: 'method_not_allowed' });
    if (path === '/v1/auth/status') {
      return json(res, 200, { ok: true, cloudAuthConfigured: false, emailProvider: null });
    }
    if (path === '/v1/health') {
      const providers = opts.hub?.health() ?? [];
      const degraded = providers.filter((p) => p.breaker !== 'closed').length;
      return json(res, 200, { status: degraded > 0 ? 'degraded' : 'ok', providers: { total: providers.length, degraded } });
    }
    // Operator detail (vendor names, plans, usage): administrators only. Without sign-in configured it does not exist.
    if (path === '/v1/health/providers') {
      if (!opts.accounts) return json(res, 404, { error: 'not_found' });
      if (!opts.accounts.requireAdmin(req, res)) return;
      return json(res, 200, { providers: opts.hub?.health() ?? [] });
    }
    if (path === '/v1/entities') return json(res, 200, { asOf: now(), entities: entities() });
    if (path.startsWith('/v1/metro/')) {
      const r = handleMetro(path, parsedUrl.searchParams, metro, new Date(now()).toISOString().slice(0, 10));
      if (r) return json(res, r.status, r.body);
    }
    if (path.startsWith('/v1/rail/')) {
      const r = await handleRail(path, parsedUrl.searchParams, rail);
      if (r) return json(res, r.status, r.body);
    }
    if (path === '/v1/stream') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      const send = () => res.write(`event: snapshot\ndata: ${JSON.stringify({ asOf: now(), entities: entities() })}\n\n`);
      send();
      const timer = setInterval(send, opts.streamEveryMs ?? 1000);
      req.on('close', () => clearInterval(timer));
      return;
    }
    const f = FILES[path]; // fixed whitelist: no user-controlled file paths
    if (f) {
      res.writeHead(200, { 'Content-Type': f[1], 'Content-Security-Policy': CSP, 'Permissions-Policy': PERMISSIONS, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
      return void res.end(readFileSync(new URL(f[0], import.meta.url)));
    }
    json(res, 404, { error: 'not_found' });
  };
  const server = createServer((req, res) => {
    route(req, res).catch(() => { if (!res.headersSent) json(res, 500, { error: 'internal_error' }); else res.end(); });
  });
  server.requestTimeout = 15_000; // a request must arrive completely within 15 s (long-lived SSE responses are not affected)

  return { server, entities, ingest: (o: Observation) => store.ingest(o, now()) };
}
