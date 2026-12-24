// RFC 6238 TOTP (HMAC-SHA1, 6 digits, 30 s period) + AES-256-GCM secret encryption at rest.
// Zero external dependencies; uses Node's built-in node:crypto only.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_MS = 30_000;
const DIGITS = 6;

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(raw: string): Buffer {
  const clean = raw.toUpperCase().replace(/[\s=-]+/g, '');
  if (!clean || /[^A-Z2-7]/.test(clean)) throw new Error('invalid_base32');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    value = (value << 5) | ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** 160-bit random TOTP secret encoded as Base32 (RFC 4226 recommended minimum). */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function totpStep(nowMs: number = Date.now()): number {
  return Math.floor(nowMs / STEP_MS);
}

export function totpForStep(secretBase32: string, step: number): string {
  const key = base32Decode(secretBase32);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac('sha1', key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 10 ** DIGITS).padStart(DIGITS, '0');
}

export function totpCode(secretBase32: string, nowMs: number = Date.now()): string {
  return totpForStep(secretBase32, totpStep(nowMs));
}

export function verifyTotp(
  secretBase32: string,
  rawCode: unknown,
  opts: { nowMs?: number; windowSteps?: number; lastUsedStep?: number | null } = {},
): { ok: true; step: number } | { ok: false } {
  const code = String(rawCode ?? '').trim();
  if (!/^\d{6}$/.test(code)) return { ok: false };
  const current = totpStep(opts.nowMs ?? Date.now());
  const windowSteps = opts.windowSteps ?? 1;
  const lastUsed = opts.lastUsedStep ?? null;
  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const step = current + delta;
    if (step < 0) continue;
    if (lastUsed !== null && step <= lastUsed) continue; // replay prevention
    const expected = totpForStep(secretBase32, step);
    if (timingSafeEqual(Buffer.from(code), Buffer.from(expected))) {
      return { ok: true, step };
    }
  }
  return { ok: false };
}

export function otpauthUri(opts: { issuer?: string; email: string; secret: string }): string {
  const issuer = opts.issuer ?? 'EasyTrackNow';
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(opts.email)}`;
  return `otpauth://totp/${label}?secret=${encodeURIComponent(opts.secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${DIGITS}&period=30`;
}

function deriveAesKey(secret: string): Buffer {
  if (!secret || secret.length < 16) throw new Error('weak_encryption_secret');
  return createHash('sha256').update(`etn-mfa-v1:${secret}`).digest();
}

export function encryptSecret(plaintext: string, keyMaterial: string): string {
  const key = deriveAesKey(keyMaterial);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${ct.toString('base64url')}`;
}

export function decryptSecret(encoded: string, keyMaterial: string): string {
  const parts = encoded.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') throw new Error('invalid_ciphertext');
  const key = deriveAesKey(keyMaterial);
  const iv = Buffer.from(parts[1], 'base64url');
  const tag = Buffer.from(parts[2], 'base64url');
  const ct = Buffer.from(parts[3], 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
}
