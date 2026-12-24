// Observability helpers: OpenTelemetry-compatible span/metric records and Sentry-compatible error events.
// Enforces PII & secret scrubbing so emails, cookies, API keys, and tokens never leave the process in telemetry.
import { randomBytes } from 'node:crypto';

const REDACTED_KEYS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'email',
  'useremail',
  'apikey',
  'api_key',
  'x-api-key',
  'secret',
  'token',
  'password',
  'code',
  'totp',
]);

export interface TelemetrySpan {
  traceId: string;
  spanId: string;
  name: string;
  startMs: number;
  endMs: number;
  durationMs: number;
  status: 'ok' | 'error';
  attributes: Record<string, string | number | boolean>;
}

export interface ErrorEvent {
  timestamp: string;
  service: string;
  environment: string;
  errorName: string;
  message: string;
  traceId: string;
  context: Record<string, unknown>;
}

export function newTraceId(): string {
  return randomBytes(16).toString('hex');
}

export function newSpanId(): string {
  return randomBytes(8).toString('hex');
}

/**
 * Recursively scrubs sensitive fields and email-like strings before sending telemetry to OpenTelemetry or Sentry.
 */
export function scrubSensitive(input: unknown): unknown {
  if (typeof input === 'string') {
    return input.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]');
  }
  if (Array.isArray(input)) {
    return input.map((v) => scrubSensitive(v));
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k.trim().toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = scrubSensitive(v);
      }
    }
    return out;
  }
  return input;
}

export function createSpan(
  name: string,
  startMs: number,
  endMs: number,
  status: 'ok' | 'error',
  attributes: Record<string, string | number | boolean> = {},
  traceId: string = newTraceId(),
): TelemetrySpan {
  const scrubbed = scrubSensitive(attributes) as Record<string, string | number | boolean>;
  return {
    traceId,
    spanId: newSpanId(),
    name,
    startMs,
    endMs,
    durationMs: Math.max(0, endMs - startMs),
    status,
    attributes: scrubbed,
  };
}

export function formatErrorEvent(opts: {
  error: unknown;
  service: string;
  environment: string;
  traceId?: string;
  context?: Record<string, unknown>;
  now?: () => number;
}): ErrorEvent {
  const err = opts.error instanceof Error ? opts.error : new Error(String(opts.error));
  const t = (opts.now ?? Date.now)();
  return {
    timestamp: new Date(t).toISOString(),
    service: opts.service,
    environment: opts.environment,
    errorName: err.name,
    message: String(scrubSensitive(err.message)),
    traceId: opts.traceId ?? newTraceId(),
    context: (scrubSensitive(opts.context ?? {}) as Record<string, unknown>) ?? {},
  };
}

export interface SloTargets {
  availabilityPct: number;
  apiP95Ms: number;
  errorRatePctMax: number;
}

export const PRODUCTION_SLO_TARGETS: SloTargets = {
  availabilityPct: 99.5,
  apiP95Ms: 400,
  errorRatePctMax: 0.5,
};
