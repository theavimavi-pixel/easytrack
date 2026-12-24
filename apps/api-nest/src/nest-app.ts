// NestJS on Fastify HTTP adapter wrapping the exact pure functions from packages/* and apps/api/src/*.
// Preserves all security headers, strict CSP, Permissions-Policy, 2 KB body limit, and Trust Contract semantics.
import 'reflect-metadata';
import { All, Controller, Get, Inject, Module, Req, Res } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { createLatestStore, viewOf } from '../../../packages/contracts/src/trust.ts';
import type { Mode, Observation } from '../../../packages/contracts/src/trust.ts';
import { KOCHI, KOCHI_FARES } from '../../../packages/metro/data/kochi.ts';
import { FIXTURE_RAIL_CATALOGUE } from '../../../packages/rail/data/fixture-timetable.ts';
import type { Hub } from '../../../packages/providers/src/hub.ts';
import { handleMetro } from '../../api/src/metro-api.ts';
import type { MetroCatalogue } from '../../api/src/metro-api.ts';
import { handleRail } from '../../api/src/rail-api.ts';
import type { RailApiDeps } from '../../api/src/rail-api.ts';
import type { Accounts } from '../../api/src/accounts.ts';

export const ETN_DEPS = Symbol('ETN_DEPS');

export const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'",
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=()',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
} as const;

export interface NestApiOptions {
  now?: () => number;
  limits?: Record<Mode, number>;
  streamEveryMs?: number;
  metro?: MetroCatalogue;
  rail?: RailApiDeps;
  hub?: Hub;
  accounts?: Accounts;
}

interface InternalDeps {
  now: () => number;
  metro: MetroCatalogue;
  rail: RailApiDeps;
  hub?: Hub;
  accounts?: Accounts;
  streamEveryMs: number;
  entities: () => Array<{
    entityId: string;
    mode: Mode;
    lat: number | null;
    lon: number | null;
    label: string;
    stale: boolean;
    ageS: number;
    liveClaimAllowed: boolean;
    confidence: number;
    sourceId: string;
    simulated: boolean;
  }>;
}

function sendJson(reply: FastifyReply, status: number, body: unknown): void {
  reply
    .code(status)
    .header('Content-Type', 'application/json')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(body);
}

@Controller('v1')
class ApiController {
  private readonly deps: InternalDeps;

  constructor(@Inject(ETN_DEPS) deps: InternalDeps) {
    this.deps = deps;
  }

  @Get('health')
  health(@Res() reply: FastifyReply): void {
    const providers = this.deps.hub?.health() ?? [];
    const degraded = providers.filter((p) => p.breaker !== 'closed').length;
    sendJson(reply, 200, { status: degraded > 0 ? 'degraded' : 'ok', providers: { total: providers.length, degraded } });
  }

  @Get('health/providers')
  providerHealth(@Req() req: FastifyRequest, @Res() reply: FastifyReply): void {
    if (!this.deps.accounts) return sendJson(reply, 404, { error: 'not_found' });
    reply.hijack();
    if (!this.deps.accounts.requireAdmin(req.raw, reply.raw)) return;
    reply.raw.writeHead(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    reply.raw.end(JSON.stringify({ providers: this.deps.hub?.health() ?? [] }));
  }

  @Get('entities')
  listEntities(@Res() reply: FastifyReply): void {
    sendJson(reply, 200, { asOf: this.deps.now(), entities: this.deps.entities() });
  }

  @Get('stream')
  stream(@Req() req: FastifyRequest, @Res() reply: FastifyReply): void {
    reply.hijack();
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Connection: 'keep-alive',
    });
    const send = () => {
      reply.raw.write(`event: snapshot\ndata: ${JSON.stringify({ asOf: this.deps.now(), entities: this.deps.entities() })}\n\n`);
    };
    send();
    const timer = setInterval(send, this.deps.streamEveryMs);
    req.raw.on('close', () => clearInterval(timer));
  }

  @Get('metro/*')
  metro(@Req() req: FastifyRequest, @Res() reply: FastifyReply): void {
    const parsed = new URL(req.url, 'http://localhost');
    const today = new Date(this.deps.now()).toISOString().slice(0, 10);
    const result = handleMetro(parsed.pathname, parsed.searchParams, this.deps.metro, today);
    if (!result) return sendJson(reply, 404, { error: 'not_found' });
    sendJson(reply, result.status, result.body);
  }

  @Get('rail/*')
  async rail(@Req() req: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const parsed = new URL(req.url, 'http://localhost');
    const result = await handleRail(parsed.pathname, parsed.searchParams, this.deps.rail);
    if (!result) return sendJson(reply, 404, { error: 'not_found' });
    sendJson(reply, result.status, result.body);
  }

  @All('auth/*')
  async auth(@Req() req: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    if (!this.deps.accounts) return sendJson(reply, 404, { error: 'not_found' });
    const parsed = new URL(req.url, 'http://localhost');
    reply.hijack();
    await this.deps.accounts.handle(req.raw, reply.raw, parsed.pathname);
  }
}

@Controller()
class FallbackController {
  @All('*')
  notFound(@Req() req: FastifyRequest, @Res() reply: FastifyReply): void {
    if (req.method !== 'GET' && !req.url.startsWith('/v1/auth/')) {
      return sendJson(reply, 405, { error: 'method_not_allowed' });
    }
    return sendJson(reply, 404, { error: 'not_found' });
  }
}

export async function createNestApi(opts: NestApiOptions = {}) {
  const now = opts.now ?? Date.now;
  const store = createLatestStore();
  const metro: MetroCatalogue = opts.metro ?? { networks: [KOCHI], fareTables: [KOCHI_FARES] };
  const rail: RailApiDeps = opts.rail ?? { catalogue: FIXTURE_RAIL_CATALOGUE };

  const entities = () =>
    store.all().map((o) => {
      const v = viewOf(o, now(), opts.limits);
      const gone = v.label === 'DATA_UNAVAILABLE';
      return {
        entityId: o.entityId,
        mode: o.mode,
        lat: gone ? null : o.lat,
        lon: gone ? null : o.lon,
        label: v.label,
        stale: v.stale,
        ageS: v.ageS,
        liveClaimAllowed: v.liveClaimAllowed,
        confidence: o.confidence,
        sourceId: o.sourceId,
        simulated: o.sourceId.startsWith('sim:') || (opts.hub?.isSimulated(o.sourceId) ?? false),
      };
    });

  const deps: InternalDeps = {
    now,
    metro,
    rail,
    hub: opts.hub,
    accounts: opts.accounts,
    streamEveryMs: opts.streamEveryMs ?? 1000,
    entities,
  };

  @Module({
    controllers: [ApiController, FallbackController],
    providers: [{ provide: ETN_DEPS, useValue: deps }],
  })
  class EasyTrackNowApiModule {}

  const adapter = new FastifyAdapter({ bodyLimit: 2048, requestTimeout: 15_000 });
  const fastify = adapter.getInstance();

  fastify.addHook('onRequest', async (req, reply) => {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
      reply.header(k, v);
    }
    if (req.url.startsWith('/v1/auth/') && deps.accounts) {
      const parsed = new URL(req.url, 'http://localhost');
      reply.hijack();
      await deps.accounts.handle(req.raw, reply.raw, parsed.pathname);
      return;
    }
    if (req.method !== 'GET' && !req.url.startsWith('/v1/auth/')) {
      sendJson(reply, 405, { error: 'method_not_allowed' });
      return reply;
    }
  });

  const app: NestFastifyApplication = await NestFactory.create<NestFastifyApplication>(
    EasyTrackNowApiModule,
    adapter,
    { logger: false, bodyParser: false },
  );

  return {
    app,
    entities,
    ingest: (o: Observation) => store.ingest(o, now()),
  };
}
