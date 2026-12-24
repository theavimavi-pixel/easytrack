import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTION_SLO_TARGETS,
  createSpan,
  formatErrorEvent,
  scrubSensitive,
} from '../src/telemetry.ts';

test('scrubSensitive redacts credentials, cookies, tokens, and email addresses recursively', () => {
  const cleaned = scrubSensitive({
    route: '/v1/auth/request-code',
    email: 'founder@example.com',
    headers: {
      Authorization: 'Bearer secret-value',
      Cookie: '__Host-etn_session=abc',
      'X-API-Key': 'dummy-key',
      'User-Agent': 'test',
    },
    note: 'Failed sending to admin@easytracknow.in',
  }) as Record<string, unknown>;

  assert.equal(cleaned['email'], '[REDACTED]');
  const headers = cleaned['headers'] as Record<string, unknown>;
  assert.equal(headers['Authorization'], '[REDACTED]');
  assert.equal(headers['Cookie'], '[REDACTED]');
  assert.equal(headers['X-API-Key'], '[REDACTED]');
  assert.equal(headers['User-Agent'], 'test');
  assert.equal(cleaned['note'], 'Failed sending to [REDACTED_EMAIL]');
});

test('createSpan builds valid OpenTelemetry-compatible span with non-negative duration', () => {
  const span = createSpan('GET /v1/metro/kochi/route', 1000, 1125, 'ok', { statusCode: 200, email: 'a@b.in' });
  assert.equal(span.traceId.length, 32);
  assert.equal(span.spanId.length, 16);
  assert.equal(span.durationMs, 125);
  assert.equal(span.attributes['statusCode'], 200);
  assert.equal(span.attributes['email'], '[REDACTED]');
});

test('formatErrorEvent scrubs message/context and never leaks secrets to Sentry/OTel', () => {
  const ev = formatErrorEvent({
    error: new Error('Invalid token for user@example.org'),
    service: 'etn-api',
    environment: 'prod',
    context: { apiKey: 'dummy-test-key', path: '/v1/rail/status' },
    now: () => Date.parse('2026-12-24T12:00:00Z'),
  });
  assert.equal(ev.timestamp, '2026-12-24T12:00:00.000Z');
  assert.equal(ev.message, 'Invalid token for [REDACTED_EMAIL]');
  assert.equal(ev.context['apiKey'], '[REDACTED]');
  assert.equal(ev.context['path'], '/v1/rail/status');
});

test('SLO targets are explicitly bounded', () => {
  assert.equal(PRODUCTION_SLO_TARGETS.availabilityPct, 99.5);
  assert.equal(PRODUCTION_SLO_TARGETS.apiP95Ms, 400);
  assert.equal(PRODUCTION_SLO_TARGETS.errorRatePctMax, 0.5);
});
