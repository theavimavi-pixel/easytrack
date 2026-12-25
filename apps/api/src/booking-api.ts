// Track 2 Step 5: Direct In-App Booking & Payments HTTP Handler (node:http, zero dependencies).
// Wraps packages/booking (ONDC/IRCTC policy guards, Razorpay timing-safe HMAC-SHA256,
// idempotent orders, and append-only INR double-entry ledger).
// Fail-closed by default: live checkout stays blocked unless policy flags AND secrets are supplied.

import type { IncomingMessage, ServerResponse } from 'node:http';
import { createBookingService } from '../../../packages/booking/src/ledger.ts';
import {
  canBookMetroViaOndc,
  canBookRailViaIrctc,
  type BookingEnablementConfig,
} from '../../../packages/booking/src/policy.ts';

const MAX_BODY_BYTES = 64 * 1024;

export interface BookingApiOptions {
  policy: BookingEnablementConfig;
  razorpayKeySecret: string;
  razorpayWebhookSecret: string;
  now?: () => number;
}

export interface BookingApiHandler {
  handle(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean>;
}

function sendJson(res: ServerResponse, code: number, body: unknown): void {
  res.writeHead(code, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  });
  res.end(JSON.stringify(body));
}

async function readRawBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;
    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        settled = true;
        reject(new Error('payload_too_large'));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!settled) {
        settled = true;
        resolve(Buffer.concat(chunks).toString('utf8'));
      }
    });
    req.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

export function createBookingApi(opts: BookingApiOptions): BookingApiHandler {
  const razorpayConfigured =
    opts.razorpayKeySecret.trim().length > 0 && opts.razorpayWebhookSecret.trim().length > 0;
  const metroDecision = canBookMetroViaOndc(opts.policy);
  const railDecision = canBookRailViaIrctc(opts.policy);
  const livePaymentsEnabled = razorpayConfigured && (metroDecision.allowed || railDecision.allowed);

  const svc = createBookingService({
    policy: opts.policy,
    razorpayKeySecret: opts.razorpayKeySecret,
    razorpayWebhookSecret: opts.razorpayWebhookSecret,
    now: opts.now,
  });

  return {
    async handle(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
      if (!path.startsWith('/v1/booking/')) return false;

      if (path === '/v1/booking/readiness') {
        if (req.method !== 'GET') {
          sendJson(res, 405, { error: 'method_not_allowed' });
          return true;
        }
        sendJson(res, 200, {
          livePaymentsEnabled,
          razorpayConfigured,
          metroOndc: metroDecision,
          railIrctc: railDecision,
        });
        return true;
      }

      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'method_not_allowed' });
        return true;
      }

      let raw = '';
      try {
        raw = await readRawBody(req);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'invalid_body';
        sendJson(res, msg === 'payload_too_large' ? 413 : 400, { error: msg });
        return true;
      }

      if (path === '/v1/booking/webhook') {
        if (!razorpayConfigured) {
          sendJson(res, 503, { error: 'payments_not_configured' });
          return true;
        }
        const sigHeader = req.headers['x-razorpay-signature'];
        const sig = Array.isArray(sigHeader) ? sigHeader[0] ?? '' : sigHeader ?? '';
        try {
          const result = svc.handleSignedWebhook(raw, sig);
          sendJson(res, 200, {
            accepted: true,
            processed: result.processed,
            duplicate: result.duplicate,
            ledgerEntries: svc.ledgerEntries().length,
          });
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'webhook_rejected';
          sendJson(res, 400, { error: reason });
        }
        return true;
      }

      let body: Record<string, unknown>;
      try {
        body = JSON.parse(raw || '{}') as Record<string, unknown>;
      } catch {
        sendJson(res, 400, { error: 'invalid_json' });
        return true;
      }

      if (path === '/v1/booking/order') {
        if (!razorpayConfigured) {
          sendJson(res, 503, { error: 'payments_not_configured' });
          return true;
        }
        const idempotencyKey = typeof body.idempotencyKey === 'string' ? body.idempotencyKey : '';
        const mode = body.mode === 'metro_ondc' || body.mode === 'rail_irctc' ? body.mode : null;
        const userId = typeof body.userId === 'string' ? body.userId : '';
        const routeRef = typeof body.routeRef === 'string' ? body.routeRef : '';
        const verifiedFarePaise =
          typeof body.verifiedFarePaise === 'number' ? body.verifiedFarePaise : NaN;

        if (!idempotencyKey || !mode || !userId || !routeRef || !Number.isFinite(verifiedFarePaise)) {
          sendJson(res, 400, { error: 'missing_or_invalid_fields' });
          return true;
        }

        try {
          const created = svc.createOrder({
            idempotencyKey,
            mode,
            userId,
            routeRef,
            verifiedFarePaise,
          });
          sendJson(res, created.replayed ? 200 : 201, {
            replayed: created.replayed,
            order: created.order,
          });
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'order_failed';
          const status =
            reason.includes('required') || reason.includes('not_allowed')
              ? 403
              : reason.includes('idempotency')
                ? 409
                : 400;
          sendJson(res, status, { error: reason });
        }
        return true;
      }

      if (path === '/v1/booking/verify') {
        if (!razorpayConfigured) {
          sendJson(res, 503, { error: 'payments_not_configured' });
          return true;
        }
        const orderId = typeof body.orderId === 'string' ? body.orderId : '';
        const paymentId = typeof body.paymentId === 'string' ? body.paymentId : '';
        const signature = typeof body.signature === 'string' ? body.signature : '';
        if (!orderId || !paymentId || !signature) {
          sendJson(res, 400, { error: 'missing_verification_fields' });
          return true;
        }

        try {
          const captured = svc.verifyAndCapturePayment({ orderId, paymentId, signature });
          sendJson(res, 200, {
            verified: true,
            order: captured,
            ledgerEntries: svc.ledgerEntries().length,
          });
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'verification_failed';
          sendJson(res, 400, { error: reason });
        }
        return true;
      }

      sendJson(res, 404, { error: 'not_found' });
      return true;
    },
  };
}
