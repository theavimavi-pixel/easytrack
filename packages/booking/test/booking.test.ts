import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBookingService } from '../src/ledger.ts';
import { canBookMetroViaOndc, canBookRailViaIrctc } from '../src/policy.ts';
import { signRazorpayPayment, signRazorpayWebhook } from '../src/razorpay.ts';

const TEST_KEY_SECRET = 'test-secret';
const TEST_WEBHOOK_SECRET = 'test-hook';

test('booking policy: ONDC metro needs registered company; IRCTC is hard-blocked without authorised-partner licence', () => {
  assert.deepEqual(
    canBookMetroViaOndc({ companyRegistered: false, ondcParticipantApproved: true, irctcAuthorisedPartner: false }),
    { allowed: false, reason: 'company_registration_required' },
  );
  assert.deepEqual(
    canBookMetroViaOndc({ companyRegistered: true, ondcParticipantApproved: false, irctcAuthorisedPartner: false }),
    { allowed: false, reason: 'ondc_participant_approval_required' },
  );
  assert.deepEqual(
    canBookMetroViaOndc({ companyRegistered: true, ondcParticipantApproved: true, irctcAuthorisedPartner: false }),
    { allowed: true },
  );
  assert.deepEqual(
    canBookRailViaIrctc({ companyRegistered: true, ondcParticipantApproved: true, irctcAuthorisedPartner: false }),
    { allowed: false, reason: 'irctc_partner_licence_required' },
  );

  const svc = createBookingService({
    policy: { companyRegistered: true, ondcParticipantApproved: true, irctcAuthorisedPartner: false },
    razorpayKeySecret: TEST_KEY_SECRET,
    razorpayWebhookSecret: TEST_WEBHOOK_SECRET,
  });
  assert.throws(
    () => svc.createOrder({ idempotencyKey: 'k-irctc-1', mode: 'rail_irctc', userId: 'u1', routeRef: '12951', verifiedFarePaise: 250000 }),
    /irctc_partner_licence_required/,
  );
});

test('idempotent orders: same key+payload returns existing order; conflicting payload throws', () => {
  const svc = createBookingService({
    policy: { companyRegistered: true, ondcParticipantApproved: true, irctcAuthorisedPartner: false },
    razorpayKeySecret: TEST_KEY_SECRET,
    razorpayWebhookSecret: TEST_WEBHOOK_SECRET,
  });

  const first = svc.createOrder({
    idempotencyKey: 'idem-001',
    mode: 'metro_ondc',
    userId: 'u1',
    routeRef: 'kochi:aluva->mg-road',
    verifiedFarePaise: 4000,
  });
  assert.equal(first.replayed, false);

  const retry = svc.createOrder({
    idempotencyKey: 'idem-001',
    mode: 'metro_ondc',
    userId: 'u1',
    routeRef: 'kochi:aluva->mg-road',
    verifiedFarePaise: 4000,
  });
  assert.equal(retry.replayed, true);
  assert.equal(retry.order.orderId, first.order.orderId);

  assert.throws(
    () => svc.createOrder({
      idempotencyKey: 'idem-001',
      mode: 'metro_ondc',
      userId: 'u1',
      routeRef: 'kochi:aluva->mg-road',
      verifiedFarePaise: 5000,
    }),
    /idempotency_conflict/,
  );
});

test('Razorpay payment signature verification: valid passes, tampered fails', () => {
  const svc = createBookingService({
    policy: { companyRegistered: true, ondcParticipantApproved: true, irctcAuthorisedPartner: false },
    razorpayKeySecret: TEST_KEY_SECRET,
    razorpayWebhookSecret: TEST_WEBHOOK_SECRET,
  });

  const { order } = svc.createOrder({
    idempotencyKey: 'idem-pay-1',
    mode: 'metro_ondc',
    userId: 'u1',
    routeRef: 'kochi:aluva->edapally',
    verifiedFarePaise: 3000,
  });

  const badSig = signRazorpayPayment(order.orderId, 'pay_wrong', TEST_KEY_SECRET);
  assert.throws(
    () => svc.verifyAndCapturePayment({ orderId: order.orderId, paymentId: 'pay_real', signature: badSig }),
    /invalid_payment_signature/,
  );

  const goodSig = signRazorpayPayment(order.orderId, 'pay_real', TEST_KEY_SECRET);
  const paid = svc.verifyAndCapturePayment({ orderId: order.orderId, paymentId: 'pay_real', signature: goodSig });
  assert.equal(paid.status, 'paid');
  assert.equal(paid.paymentId, 'pay_real');
});

test('signed webhooks: rejects bad signature & amount mismatch; deduplicates eventId; balances append-only ledger', () => {
  const svc = createBookingService({
    policy: { companyRegistered: true, ondcParticipantApproved: true, irctcAuthorisedPartner: false },
    razorpayKeySecret: TEST_KEY_SECRET,
    razorpayWebhookSecret: TEST_WEBHOOK_SECRET,
  });

  const { order } = svc.createOrder({
    idempotencyKey: 'idem-wh-1',
    mode: 'metro_ondc',
    userId: 'u1',
    routeRef: 'kochi:aluva->pettah',
    verifiedFarePaise: 6000,
  });

  const badBody = JSON.stringify({ eventId: 'evt_bad', event: 'payment.captured', orderId: order.orderId, paymentId: 'pay_1', amountPaise: 6000 });
  assert.throws(
    () => svc.handleSignedWebhook(badBody, '00'.repeat(32)),
    /invalid_webhook_signature/,
  );

  const mismatchBody = JSON.stringify({ eventId: 'evt_mm', event: 'payment.captured', orderId: order.orderId, paymentId: 'pay_1', amountPaise: 100 });
  const mismatchSig = signRazorpayWebhook(mismatchBody, TEST_WEBHOOK_SECRET);
  assert.throws(
    () => svc.handleSignedWebhook(mismatchBody, mismatchSig),
    /amount_mismatch/,
  );

  const validBody = JSON.stringify({ eventId: 'evt_ok_1', event: 'payment.captured', orderId: order.orderId, paymentId: 'pay_1', amountPaise: 6000 });
  const validSig = signRazorpayWebhook(validBody, TEST_WEBHOOK_SECRET);

  const first = svc.handleSignedWebhook(validBody, validSig);
  assert.equal(first.processed, true);
  assert.equal(first.duplicate, false);
  assert.equal(first.entry?.amountPaise, 6000);

  // Replay of the exact same webhook eventId must NOT double-credit the ledger.
  const replay = svc.handleSignedWebhook(validBody, validSig);
  assert.equal(replay.processed, false);
  assert.equal(replay.duplicate, true);
  assert.equal(svc.ledgerEntries().length, 1);

  assert.equal(svc.balancePaise('platform_clearing'), 6000);
  assert.equal(svc.balancePaise('customer_clearing'), -6000);
  assert.equal(svc.balancePaise('platform_clearing') + svc.balancePaise('customer_clearing'), 0);
});
