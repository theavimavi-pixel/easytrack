import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.ts';
import { createBookingApi } from '../src/booking-api.ts';
import { signRazorpayPayment, signRazorpayWebhook } from '../../../packages/booking/src/razorpay.ts';

async function withServer(
  bookingOpts: Parameters<typeof createBookingApi>[0],
  fn: (baseUrl: string) => Promise<void>,
) {
  const booking = createBookingApi(bookingOpts);
  const { server } = createApp({ booking });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('HTTP /v1/booking/* fails closed when company/ONDC/IRCTC approvals are missing', async () => {
  await withServer(
    {
      policy: {
        companyRegistered: false,
        ondcParticipantApproved: false,
        irctcAuthorisedPartner: false,
      },
      razorpayKeySecret: 'test_key_secret',
      razorpayWebhookSecret: 'test_hook_secret',
    },
    async (baseUrl) => {
      const readiness = await fetch(`${baseUrl}/v1/booking/readiness`);
      assert.equal(readiness.status, 200);
      const rJson = (await readiness.json()) as {
        livePaymentsEnabled: boolean;
        metroOndc: { allowed: boolean; reason?: string };
        railIrctc: { allowed: boolean; reason?: string };
      };
      assert.equal(rJson.livePaymentsEnabled, false);
      assert.equal(rJson.metroOndc.allowed, false);
      assert.equal(rJson.metroOndc.reason, 'company_registration_required');
      assert.equal(rJson.railIrctc.allowed, false);
      assert.equal(rJson.railIrctc.reason, 'irctc_partner_licence_required');

      const blocked = await fetch(`${baseUrl}/v1/booking/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: 'idem-blocked-1',
          mode: 'metro_ondc',
          userId: 'usr_1',
          routeRef: 'kochi:aluva->mg-road',
          verifiedFarePaise: 4000,
        }),
      });
      assert.equal(blocked.status, 403);
      const bJson = (await blocked.json()) as { error: string };
      assert.equal(bJson.error, 'company_registration_required');
    },
  );
});

test('HTTP /v1/booking/* end-to-end: idempotent order -> HMAC verify -> signed webhook replay guard', async () => {
  const keySecret = 'sandbox_key_secret';
  const hookSecret = 'sandbox_hook_secret';

  await withServer(
    {
      policy: {
        companyRegistered: true,
        ondcParticipantApproved: true,
        irctcAuthorisedPartner: false,
      },
      razorpayKeySecret: keySecret,
      razorpayWebhookSecret: hookSecret,
    },
    async (baseUrl) => {
      // 1. Create order (201)
      const orderPayload = {
        idempotencyKey: 'idem-http-01',
        mode: 'metro_ondc',
        userId: 'usr_42',
        routeRef: 'kochi:aluva->mg-road',
        verifiedFarePaise: 4000,
      };
      const res1 = await fetch(`${baseUrl}/v1/booking/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });
      assert.equal(res1.status, 201);
      const created = (await res1.json()) as {
        replayed: boolean;
        order: { orderId: string; status: string };
      };
      assert.equal(created.replayed, false);
      assert.equal(created.order.status, 'created');

      // 2. Idempotent retry returns 200 with same orderId
      const res2 = await fetch(`${baseUrl}/v1/booking/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });
      assert.equal(res2.status, 200);
      const replayed = (await res2.json()) as {
        replayed: boolean;
        order: { orderId: string };
      };
      assert.equal(replayed.replayed, true);
      assert.equal(replayed.order.orderId, created.order.orderId);

      // 3. Tampered signature rejected (400)
      const badVerify = await fetch(`${baseUrl}/v1/booking/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: created.order.orderId,
          paymentId: 'pay_http_1',
          signature: 'tampered',
        }),
      });
      assert.equal(badVerify.status, 400);

      // 4. Valid HMAC signature captures payment (200)
      const validSig = signRazorpayPayment(created.order.orderId, 'pay_http_1', keySecret);
      const goodVerify = await fetch(`${baseUrl}/v1/booking/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: created.order.orderId,
          paymentId: 'pay_http_1',
          signature: validSig,
        }),
      });
      assert.equal(goodVerify.status, 200);
      const verifiedJson = (await goodVerify.json()) as {
        verified: boolean;
        order: { status: string };
        ledgerEntries: number;
      };
      assert.equal(verifiedJson.verified, true);
      assert.equal(verifiedJson.order.status, 'paid');

      // 5. Signed webhook succeeds, writes ledger entry, and duplicate replay is deduplicated
      const hookBody = JSON.stringify({
        eventId: 'evt_http_01',
        event: 'payment.captured',
        orderId: created.order.orderId,
        paymentId: 'pay_http_1',
        amountPaise: 4000,
      });
      const hookSig = signRazorpayWebhook(hookBody, hookSecret);

      const wh1 = await fetch(`${baseUrl}/v1/booking/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': hookSig },
        body: hookBody,
      });
      assert.equal(wh1.status, 200);
      const wh1Json = (await wh1.json()) as {
        accepted: boolean;
        duplicate: boolean;
        ledgerEntries: number;
      };
      assert.equal(wh1Json.accepted, true);
      assert.equal(wh1Json.duplicate, false);
      assert.equal(wh1Json.ledgerEntries, 1);

      const wh2 = await fetch(`${baseUrl}/v1/booking/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': hookSig },
        body: hookBody,
      });
      assert.equal(wh2.status, 200);
      const wh2Json = (await wh2.json()) as {
        accepted: boolean;
        duplicate: boolean;
        ledgerEntries: number;
      };
      assert.equal(wh2Json.duplicate, true);
      assert.equal(wh2Json.ledgerEntries, 1);
    },
  );
});
