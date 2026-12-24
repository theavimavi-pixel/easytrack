// Idempotent order manager + append-only INR double-entry ledger (Step 8).
// Rules:
// - Server determines amountPaise from verified fare data (never trust client-sent totals).
// - Orders require an idempotencyKey: identical retries return the existing order; conflicting payloads throw.
// - Webhooks MUST pass HMAC-SHA256 verification before touching orders or ledger, and duplicate eventIds are ignored.
// - Ledger entries are strictly append-only (frozen objects) and INR integers (paise) > 0.
import { randomUUID } from 'node:crypto';
import type { BookingEnablementConfig } from './policy.ts';
import { assertBookingAllowed } from './policy.ts';
import { verifyRazorpayPaymentSignature, verifyRazorpayWebhookSignature } from './razorpay.ts';

export type OrderStatus = 'created' | 'paid' | 'failed';

export interface BookingOrder {
  readonly orderId: string;
  readonly idempotencyKey: string;
  readonly mode: 'metro_ondc' | 'rail_irctc';
  readonly userId: string;
  readonly routeRef: string;
  readonly amountPaise: number;
  readonly currency: 'INR';
  readonly status: OrderStatus;
  readonly paymentId: string | null;
  readonly createdAt: string;
}

export interface LedgerEntry {
  readonly entryId: string;
  readonly orderId: string;
  readonly eventId: string;
  readonly debitAccount: 'customer_clearing' | 'provider_payable';
  readonly creditAccount: 'platform_clearing' | 'provider_payable' | 'customer_refund';
  readonly amountPaise: number;
  readonly currency: 'INR';
  readonly createdAt: string;
}

export interface CreateOrderInput {
  idempotencyKey: string;
  mode: 'metro_ondc' | 'rail_irctc';
  userId: string;
  routeRef: string;
  verifiedFarePaise: number;
}

export function createBookingService(opts: {
  policy: BookingEnablementConfig;
  razorpayKeySecret: string;
  razorpayWebhookSecret: string;
  now?: () => number;
}) {
  const now = opts.now ?? Date.now;
  const ordersById = new Map<string, BookingOrder>();
  const orderIdByIdempotency = new Map<string, string>();
  const processedWebhookEvents = new Set<string>();
  const ledger: LedgerEntry[] = [];

  const appendEntry = (entry: Omit<LedgerEntry, 'entryId' | 'createdAt'>): LedgerEntry => {
    if (entry.currency !== 'INR') throw new Error('only_inr_supported');
    if (!Number.isInteger(entry.amountPaise) || entry.amountPaise <= 0) {
      throw new Error('invalid_amount_paise');
    }
    const frozen: LedgerEntry = Object.freeze({
      ...entry,
      entryId: `led_${randomUUID()}`,
      createdAt: new Date(now()).toISOString(),
    });
    ledger.push(frozen);
    return frozen;
  };

  return {
    createOrder(input: CreateOrderInput): { order: BookingOrder; replayed: boolean } {
      assertBookingAllowed(input.mode, opts.policy);
      const key = input.idempotencyKey.trim();
      if (!key) throw new Error('idempotency_key_required');
      if (!Number.isInteger(input.verifiedFarePaise) || input.verifiedFarePaise <= 0) {
        throw new Error('invalid_fare_paise');
      }

      const existingId = orderIdByIdempotency.get(key);
      if (existingId) {
        const existing = ordersById.get(existingId)!;
        const matches =
          existing.mode === input.mode &&
          existing.userId === input.userId &&
          existing.routeRef === input.routeRef &&
          existing.amountPaise === input.verifiedFarePaise;
        if (!matches) throw new Error('idempotency_conflict');
        return { order: existing, replayed: true };
      }

      const order: BookingOrder = Object.freeze({
        orderId: `ord_${randomUUID()}`,
        idempotencyKey: key,
        mode: input.mode,
        userId: input.userId,
        routeRef: input.routeRef,
        amountPaise: input.verifiedFarePaise,
        currency: 'INR',
        status: 'created',
        paymentId: null,
        createdAt: new Date(now()).toISOString(),
      });
      ordersById.set(order.orderId, order);
      orderIdByIdempotency.set(key, order.orderId);
      return { order, replayed: false };
    },

    verifyAndCapturePayment(params: { orderId: string; paymentId: string; signature: string }): BookingOrder {
      const current = ordersById.get(params.orderId);
      if (!current) throw new Error('order_not_found');
      const ok = verifyRazorpayPaymentSignature({
        orderId: params.orderId,
        paymentId: params.paymentId,
        signature: params.signature,
        keySecret: opts.razorpayKeySecret,
      });
      if (!ok) throw new Error('invalid_payment_signature');
      if (current.status === 'paid') return current;

      const updated: BookingOrder = Object.freeze({
        ...current,
        status: 'paid',
        paymentId: params.paymentId,
      });
      ordersById.set(updated.orderId, updated);
      return updated;
    },

    handleSignedWebhook(rawBody: string, signature: string): { processed: boolean; duplicate: boolean; entry?: LedgerEntry } {
      const verified = verifyRazorpayWebhookSignature({
        rawBody,
        signature,
        webhookSecret: opts.razorpayWebhookSecret,
      });
      if (!verified) throw new Error('invalid_webhook_signature');

      const parsed = JSON.parse(rawBody) as {
        eventId?: string;
        event?: string;
        orderId?: string;
        paymentId?: string;
        amountPaise?: number;
      };
      const eventId = (parsed.eventId ?? '').trim();
      if (!eventId) throw new Error('missing_event_id');
      if (processedWebhookEvents.has(eventId)) {
        return { processed: false, duplicate: true };
      }

      const order = parsed.orderId ? ordersById.get(parsed.orderId) : undefined;
      if (!order) throw new Error('order_not_found');
      if (parsed.event === 'payment.captured') {
        if (parsed.amountPaise !== order.amountPaise) {
          throw new Error('amount_mismatch');
        }
        processedWebhookEvents.add(eventId);
        const updated: BookingOrder = Object.freeze({
          ...order,
          status: 'paid',
          paymentId: parsed.paymentId ?? order.paymentId,
        });
        ordersById.set(updated.orderId, updated);
        const entry = appendEntry({
          orderId: updated.orderId,
          eventId,
          debitAccount: 'customer_clearing',
          creditAccount: 'platform_clearing',
          amountPaise: updated.amountPaise,
          currency: 'INR',
        });
        return { processed: true, duplicate: false, entry };
      }

      processedWebhookEvents.add(eventId);
      return { processed: true, duplicate: false };
    },

    getOrder(orderId: string): BookingOrder | undefined {
      return ordersById.get(orderId);
    },

    ledgerEntries(): readonly LedgerEntry[] {
      return Object.freeze([...ledger]);
    },

    balancePaise(account: LedgerEntry['debitAccount'] | LedgerEntry['creditAccount']): number {
      let total = 0;
      for (const e of ledger) {
        if (e.creditAccount === account) total += e.amountPaise;
        if (e.debitAccount === account) total -= e.amountPaise;
      }
      return total;
    },
  };
}
