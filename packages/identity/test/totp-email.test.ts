import { test } from 'node:test';
import assert from 'node:assert/strict';
import { base32Decode, base32Encode, decryptSecret, encryptSecret, generateTotpSecret, otpauthUri, totpCode, totpForStep, verifyTotp } from '../src/totp.ts';
import { createHttpEmailSender, resolveSendCode } from '../src/email-provider.ts';

test('TOTP: RFC 6238 test vector (SHA1, 20-byte ASCII secret 12345678901234567890 at t=59s)', () => {
  // RFC 6238 Appendix B test vector for SHA-1 at T = 59s (step 1) -> 287082 (6 digits of 94287082)
  const secret = base32Encode(Buffer.from('12345678901234567890', 'ascii'));
  assert.equal(base32Decode(secret).toString('ascii'), '12345678901234567890');
  assert.equal(totpForStep(secret, 1), '287082');
});

test('TOTP: generates valid 6-digit code, allows +/-1 step drift, and blocks replay of same step', () => {
  const secret = generateTotpSecret();
  const now = 1_760_000_000_000;
  const code = totpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  const ok = verifyTotp(secret, code, { nowMs: now });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    // Replaying the exact same step is refused
    assert.equal(verifyTotp(secret, code, { nowMs: now, lastUsedStep: ok.step }).ok, false);
    // Next 30 s step succeeds
    const nextCode = totpCode(secret, now + 30_000);
    assert.equal(verifyTotp(secret, nextCode, { nowMs: now + 30_000, lastUsedStep: ok.step }).ok, true);
  }
  // Previous step within +/-1 window succeeds when not replayed
  const prevCode = totpCode(secret, now - 30_000);
  assert.equal(verifyTotp(secret, prevCode, { nowMs: now }).ok, true);
  // 2 steps away is refused
  const oldCode = totpCode(secret, now - 60_000);
  assert.equal(verifyTotp(secret, oldCode, { nowMs: now }).ok, false);
  // otpauth URI contains issuer and secret
  const uri = otpauthUri({ email: 'admin@example.test', secret });
  assert.ok(uri.startsWith('otpauth://totp/EasyTrackNow:admin%40example.test?secret='));
});

test('TOTP secret encryption: AES-256-GCM round-trips and rejects tampered ciphertext or wrong key', () => {
  const secret = generateTotpSecret();
  const key = 'test-key-'.repeat(4);
  const enc = encryptSecret(secret, key);
  assert.ok(!enc.includes(secret));
  assert.equal(decryptSecret(enc, key), secret);
  assert.throws(() => decryptSecret(enc, 'ffffffffffffffffffffffffffffffff'));
  const tampered = enc.slice(0, -2) + (enc.endsWith('AA') ? 'BB' : 'AA');
  assert.throws(() => decryptSecret(tampered, key));
});

test('Email provider: sends via Resend HTTPS API with Bearer token and refuses insecure HTTP or missing key', async () => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 });
  }) as typeof fetch;

  const send = createHttpEmailSender({
    provider: 'resend',
    apiKey: 'dummy-test-token',
    from: 'no-reply@easytracknow.in',
    fetchImpl: fakeFetch,
  });
  const res = await send('rider@example.test', '482910');
  assert.equal(res.ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, 'Bearer dummy-test-token');
  assert.match(String(calls[0].init.body), /482910/);

  assert.throws(() => createHttpEmailSender({ provider: 'webhook', apiKey: 'secret_key_1234', from: 'a@b.in', endpoint: 'http://insecure.example/send' }), /email_https_endpoint_required/);
  assert.throws(() => createHttpEmailSender({ provider: 'resend', apiKey: 'short', from: 'a@b.in' }), /email_api_key_required/);
});

test('resolveSendCode: refuses console logging in production and allows dev-only console logger in development', () => {
  assert.throws(() => resolveSendCode({ dev: false, env: {} }), /email_provider_required_in_production/);
  assert.throws(() => resolveSendCode({ dev: true, env: { NODE_ENV: 'production' } }), /email_provider_required_in_production/);

  const lines: string[] = [];
  const devSend = resolveSendCode({ dev: true, env: { NODE_ENV: 'development' }, devLogger: (l) => lines.push(l) });
  devSend('dev@example.test', '123456');
  assert.equal(lines.length, 1);
  assert.match(lines[0], /DEV ONLY.*123456/);
});
