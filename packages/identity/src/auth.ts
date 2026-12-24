// Passwordless email sign-in core. Codes are single-use, short-lived, attempt-limited and stored only as an HMAC.
// Session tokens are random and stored only as a SHA-256 hash. Email delivery is injected (dev: console).
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { generateTotpSecret, otpauthUri, verifyTotp } from './totp.ts';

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
  const createdAt = new Map<string, number>(); // userId -> ms
  const sessions = new Map<string, { userId: string; expiresAt: number; mfaVerifiedAt: number | null; createdAt: number }>(); // sha256(token) -> session
  const mfa = new Map<string, { secret: string; enabled: boolean; lastUsedStep: number | null; verifiedAt: number | null }>();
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
      if (!userId) { userId = randomUUID(); users.set(email, userId); createdAt.set(userId, now()); }
      emails.set(userId, email);
      const token = randomBytes(32).toString('base64url');
      sessions.set(digest(token), { userId, expiresAt: now() + SESSION_TTL_MS, mfaVerifiedAt: null, createdAt: now() });
      return token;
    },
    authenticate(token: unknown): { userId: string; email: string; mfaVerified: boolean } | null {
      if (typeof token !== 'string') return null;
      const s = sessions.get(digest(token));
      if (!s) return null;
      if (now() > s.expiresAt) { sessions.delete(digest(token)); return null; }
      return { userId: s.userId, email: emails.get(s.userId) ?? '', mfaVerified: s.mfaVerifiedAt !== null };
    },
    signOut(token: string): void { sessions.delete(digest(token)); },
    enrollMfa(userId: string, email: string): { secret: string; otpauthUri: string } {
      const secret = generateTotpSecret();
      mfa.set(userId, { secret, enabled: false, lastUsedStep: null, verifiedAt: null });
      return { secret, otpauthUri: otpauthUri({ email, secret }) };
    },
    verifyMfa(token: string, code: string): boolean {
      const s = sessions.get(digest(token));
      if (!s || now() > s.expiresAt) return false;
      const rec = mfa.get(s.userId);
      if (!rec) return false;
      const check = verifyTotp(rec.secret, code, { nowMs: now(), lastUsedStep: rec.lastUsedStep });
      if (!check.ok) return false;
      rec.enabled = true;
      rec.lastUsedStep = check.step;
      rec.verifiedAt = rec.verifiedAt ?? now();
      s.mfaVerifiedAt = now();
      return true;
    },
    exportUserData(userId: string) {
      const email = emails.get(userId);
      if (!email) throw new Error('not_found');
      const rec = mfa.get(userId);
      const activeSessions = [...sessions.values()]
        .filter((s) => s.userId === userId && now() <= s.expiresAt)
        .map((s) => ({
          createdAt: new Date(s.createdAt).toISOString(),
          expiresAt: new Date(s.expiresAt).toISOString(),
          mfaVerifiedAt: s.mfaVerifiedAt ? new Date(s.mfaVerifiedAt).toISOString() : null,
        }));
      return {
        exportedAt: new Date(now()).toISOString(),
        user: { id: userId, email, createdAt: new Date(createdAt.get(userId) ?? now()).toISOString() },
        mfa: { enabled: rec?.enabled ?? false, verifiedAt: rec?.verifiedAt ? new Date(rec.verifiedAt).toISOString() : null },
        activeSessions,
        organisations: [],
        watchItemsCreated: [],
        auditEvents: [],
      };
    },
    deleteAccount(userId: string): void {
      const email = emails.get(userId);
      if (!email) throw new Error('not_found');
      users.delete(email);
      emails.delete(userId);
      createdAt.delete(userId);
      codes.delete(email);
      issued.delete(email);
      mfa.delete(userId);
      for (const [k, s] of sessions) if (s.userId === userId) sessions.delete(k);
    },
  };
}
