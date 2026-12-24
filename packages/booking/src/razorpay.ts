// Razorpay server-side HMAC-SHA256 verification utilities (no live network calls, no secrets in code).
// Uses constant-time comparison (crypto.timingSafeEqual) to prevent timing side-channel attacks.
import { createHmac, timingSafeEqual } from 'node:crypto';

function safeHexEqual(expectedHex: string, actualHex: string): boolean {
  const a = Buffer.from(expectedHex.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(actualHex.trim().toLowerCase(), 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

export function signRazorpayPayment(orderId: string, paymentId: string, keySecret: string): string {
  if (!keySecret.trim()) throw new Error('razorpay_secret_required');
  return createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`, 'utf8')
    .digest('hex');
}

export function verifyRazorpayPaymentSignature(opts: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!opts.orderId.trim() || !opts.paymentId.trim() || !opts.signature.trim()) return false;
  const expected = signRazorpayPayment(opts.orderId, opts.paymentId, opts.keySecret);
  return safeHexEqual(expected, opts.signature);
}

export function signRazorpayWebhook(rawBody: string, webhookSecret: string): string {
  if (!webhookSecret.trim()) throw new Error('razorpay_webhook_secret_required');
  return createHmac('sha256', webhookSecret).update(rawBody, 'utf8').digest('hex');
}

export function verifyRazorpayWebhookSignature(opts: {
  rawBody: string;
  signature: string;
  webhookSecret: string;
}): boolean {
  if (!opts.signature.trim()) return false;
  const expected = signRazorpayWebhook(opts.rawBody, opts.webhookSecret);
  return safeHexEqual(expected, opts.signature);
}
