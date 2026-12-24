// Passwordless email sign-in core. Codes are single-use, short-lived, attempt-limited and stored only as an HMAC.
// Session tokens are random and stored only as a SHA-256 hash. Email delivery is injected (dev: console).
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';

export interface AuthOptions { secret: string; sendCode: (email: string, code: string) => void; now?: () => number }

const CODE_TTL_MS = 10 * 60_000;
const SESSION_TTL_MS = 12 * 3_600_000;
const MAX_ATTEMPTS = 5;
const MAX_CODES = 3;
const WINDOW_MS = 15 * 60_000;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}$/;
export const normaliseEmail = (e: string): string => String(e).trim().toLowerCase();

export function createAuth(opts: AuthOptions) {
  const now = opts.now ?? Date.now;
  const codes = new Map<string, { hash: string; expiresAt: number; attempts: number }>();
  const issued = new Map<string, number[]>();
  const users = new Map<string, string>(); // email -> userId
  const emails = new Map<string, string>(); // userId -> email
  const sessions = new Map<string, { userId: string; expiresAt: number }>(); // sha256(token) -> session
  const mac = (email: string, code: string) => createHmac('sha256', opts.secret).update(`${email}:${code}`).digest('hex');
  const digest = (token: string) => createHash('sha256').update(token).digest('hex');

  return {
    requestCode(rawEmail: string): void {
      const email = normaliseEmail(rawEmail);
      if (!EMAIL.test(email)) throw new Error('invalid_email');
      const recent = (issued.get(email) ?? []).filter((t) => now() - t < WINDOW_MS);
      if (recent.length >= MAX_CODES) throw new Error('rate_limited');
      issued.set(email, [...recent, now()]);
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      codes.set(email, { hash: mac(email, code), expiresAt: now() + CODE_TTL_MS, attempts: 0 });
      opts.sendCode(email, code);
    },
    /** Returns a session token. Every failure is the same generic error (no account or code hints). */
    verifyCode(rawEmail: string, code: string): string {
      const email = normaliseEmail(rawEmail);
      const c = codes.get(email);
      if (!c || now() > c.expiresAt) { codes.delete(email); throw new Error('invalid_code'); }
      if (++c.attempts > MAX_ATTEMPTS) { codes.delete(email); throw new Error('invalid_code'); }
      if (!timingSafeEqual(Buffer.from(mac(email, String(code))), Buffer.from(c.hash))) throw new Error('invalid_code');
      codes.delete(email);
      let userId = users.get(email);
      if (!userId) { userId = randomUUID(); users.set(email, userId); }
      emails.set(userId, email);
      const token = randomBytes(32).toString('base64url');
      sessions.set(digest(token), { userId, expiresAt: now() + SESSION_TTL_MS });
      return token;
    },
    authenticate(token: unknown): { userId: string; email: string } | null {
      if (typeof token !== 'string') return null;
      const s = sessions.get(digest(token));
      if (!s) return null;
      if (now() > s.expiresAt) { sessions.delete(digest(token)); return null; }
      return { userId: s.userId, email: emails.get(s.userId) ?? '' };
    },
    signOut(token: string): void { sessions.delete(digest(token)); },
  };
}
