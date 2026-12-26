// Sign-in over HTTP. The session lives in an HttpOnly, SameSite=Strict cookie that page scripts cannot read.
// Defences, in order: per-IP request limit, cross-site refusal (Origin / Sec-Fetch-Site), JSON-only bodies of at most 2 KB,
// generic errors, and the per-email code limits in packages/identity. Admin pages and endpoints ask for requireAdmin().
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface AuthService {
  requestCode(email: string): void;
  verifyCode(email: string, code: string): string;
  authenticate(token: unknown): { userId: string; email: string; mfaVerified?: boolean } | null;
  signOut(token: string): void;
  enrollMfa?(userId: string, email: string): { secret: string; otpauthUri: string };
  verifyMfa?(token: string, code: string): boolean;
  exportUserData?(userId: string): unknown;
  deleteAccount?(userId: string): void;
}
export interface AccountsOptions {
  auth: AuthService;
  adminEmails?: readonly string[];
  requireAdminMfa?: boolean; // production: true (administrators must complete TOTP MFA before admin endpoints work)
  secureCookies?: boolean; // production: true (HTTPS only; also switches to the __Host- cookie prefix)
  dev?: boolean; // development build: the account page explains that codes are printed on the server console
  emailProvider?: string;
  now?: () => number;
  ipLimit?: { perWindow: number; windowMs: number };
  clientIp?: (req: IncomingMessage) => string; // behind a proxy, read the proxy's trusted header here
}
export interface Session { userId: string; email: string; admin: boolean; mfaVerified: boolean }
export interface Accounts {
  handle(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean>;
  sessionOf(req: IncomingMessage): Session | null;
  requireAdmin(req: IncomingMessage, res: ServerResponse): boolean;
}

const SESSION_S = 12 * 3600; // keep equal to the session lifetime in packages/identity
const TOKEN = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url
const MAX_BODY = 2048;
const MAX_SYNC_BODY = 16_384;
type Extra = Record<string, string | number>;
type Body = { ok: true; value: unknown } | { ok: false; status: number; error: string };

function readJson(req: IncomingMessage, maxBytes = MAX_BODY): Promise<Body> {
  return new Promise((resolve) => {
    const type = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (type !== 'application/json') { req.resume(); resolve({ ok: false, status: 415, error: 'json_required' }); return; }
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;
    const finish = (b: Body) => { if (!settled) { settled = true; resolve(b); } };
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > maxBytes) { finish({ ok: false, status: 413, error: 'too_large' }); return; }
      if (!settled) chunks.push(c);
    });
    req.on('end', () => {
      try { finish({ ok: true, value: JSON.parse(Buffer.concat(chunks).toString('utf8')) }); } catch { finish({ ok: false, status: 400, error: 'invalid_json' }); }
    });
    req.on('error', () => finish({ ok: false, status: 400, error: 'invalid_request' }));
  });
}

function createIpLimiter(limit: number, windowMs: number, now: () => number) {
  const hits = new Map<string, number[]>();
  return {
    check(ip: string): { ok: true } | { ok: false; retryAfterS: number } {
      const t = now();
      const list = (hits.get(ip) ?? []).filter((x) => t - x < windowMs);
      if (list.length >= limit) { hits.set(ip, list); return { ok: false, retryAfterS: Math.max(1, Math.ceil((windowMs - (t - list[0])) / 1000)) }; }
      list.push(t);
      hits.set(ip, list);
      if (hits.size > 10_000) { // memory guard: forget idle clients, then the oldest ones
        for (const [k, v] of hits) if (v.every((x) => t - x >= windowMs)) hits.delete(k);
        for (const k of hits.keys()) { if (hits.size <= 5_000) break; hits.delete(k); }
      }
      return { ok: true };
    },
  };
}

export function createAccounts(opts: AccountsOptions): Accounts {
  const now = opts.now ?? Date.now;
  const secure = opts.secureCookies === true;
  const requireAdminMfa = opts.requireAdminMfa === true;
  const cookieName = secure ? '__Host-etn_session' : 'etn_session';
  const admins = new Set((opts.adminEmails ?? []).map((e) => e.trim().toLowerCase()));
  const vaults = new Map<string, Record<string, unknown>>();
  const limiter = createIpLimiter(opts.ipLimit?.perWindow ?? 10, opts.ipLimit?.windowMs ?? 60_000, now);
  const clientIp = opts.clientIp ?? ((req: IncomingMessage) => req.socket.remoteAddress ?? 'unknown');

  const send = (res: ServerResponse, status: number, body: unknown, extra: Extra = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra });
    res.end(JSON.stringify(body));
  };
  const cookieHeader = (value: string, maxAgeS: number) => `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeS}${secure ? '; Secure' : ''}`;
  const publicUser = (s: Session | null) =>
    s ? (requireAdminMfa ? { email: s.email, admin: s.admin, mfaVerified: s.mfaVerified } : { email: s.email, admin: s.admin }) : null;

  function tokenOf(req: IncomingMessage): string | null {
    for (const part of (req.headers.cookie ?? '').split(';')) {
      const i = part.indexOf('=');
      if (i > 0 && part.slice(0, i).trim() === cookieName) { const v = part.slice(i + 1).trim(); return TOKEN.test(v) ? v : null; }
    }
    return null;
  }
  function sessionOf(req: IncomingMessage): Session | null {
    const token = tokenOf(req);
    const s = token ? opts.auth.authenticate(token) : null;
    return s ? { userId: s.userId, email: s.email, admin: admins.has(s.email), mfaVerified: s.mfaVerified === true } : null;
  }
  // A browser always sends Origin on a cross-site POST, so a foreign or missing Origin on a request that carries a session is refused.
  function originAllowed(req: IncomingMessage): boolean {
    const site = req.headers['sec-fetch-site'];
    if (site !== undefined && site !== 'same-origin' && site !== 'none') return false;
    const origin = req.headers.origin;
    if (origin !== undefined) { try { return new URL(origin).host === req.headers.host; } catch { return false; } }
    return tokenOf(req) === null; // no Origin: fine only for non-browser clients that carry no session
  }

  const methods: Record<string, string> = {
    status: 'GET',
    me: 'GET',
    'request-code': 'POST',
    'verify-code': 'POST',
    'sign-out': 'POST',
    'mfa/setup': 'POST',
    'mfa/verify': 'POST',
    export: 'GET',
    'delete-account': 'POST',
  };

  return {
    sessionOf,
    requireAdmin(req, res) {
      const s = sessionOf(req);
      if (!s) { send(res, 401, { error: 'sign_in_required' }); return false; }
      if (!s.admin) { send(res, 403, { error: 'admin_only' }); return false; }
      if (requireAdminMfa && !s.mfaVerified) { send(res, 403, { error: 'mfa_required' }); return false; }
      return true;
    },
    async handle(req, res, path) {
      if (path === '/v1/account/sync') {
        if (req.method !== 'GET' && req.method !== 'PUT') {
          req.resume();
          send(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET, PUT' });
          return true;
        }
        const s = sessionOf(req);
        if (!s) { req.resume(); send(res, 401, { error: 'sign_in_required' }); return true; }
        if (req.method === 'GET') {
          send(res, 200, { ok: true, vault: vaults.get(s.userId) ?? null });
          return true;
        }
        const lim = limiter.check(clientIp(req));
        if (!lim.ok) { req.resume(); send(res, 429, { error: 'too_many_requests' }, { 'Retry-After': lim.retryAfterS }); return true; }
        if (!originAllowed(req)) { req.resume(); send(res, 403, { error: 'cross_site_request_refused' }); return true; }
        const body = await readJson(req, MAX_SYNC_BODY);
        if (!body.ok) { send(res, body.status, { error: body.error }); return true; }
        if (!body.value || typeof body.value !== 'object' || Array.isArray(body.value)) {
          send(res, 400, { error: 'invalid_vault' });
          return true;
        }
        const updatedAt = new Date(now()).toISOString();
        vaults.set(s.userId, { ...(body.value as Record<string, unknown>), updatedAt });
        send(res, 200, { ok: true, updatedAt });
        return true;
      }
      if (!path.startsWith('/v1/auth/')) return false;
      const route = path.slice('/v1/auth/'.length);
      const want = methods[route];
      if (!want) { send(res, 404, { error: 'not_found' }); return true; }
      if (req.method !== want) { req.resume(); send(res, 405, { error: 'method_not_allowed' }, { Allow: want }); return true; }
      if (route === 'status') {
        send(res, 200, { ok: true, cloudAuthConfigured: true, emailProvider: opts.emailProvider ?? (opts.dev ? 'dev-console' : 'configured') });
        return true;
      }
      if (route === 'me') {
        const s = sessionOf(req);
        send(res, 200, { user: publicUser(s), dev: opts.dev === true });
        return true;
      }
      if (route === 'export') {
        const s = sessionOf(req);
        if (!s) { send(res, 401, { error: 'sign_in_required' }); return true; }
        if (!opts.auth.exportUserData) { send(res, 501, { error: 'not_implemented' }); return true; }
        const base = opts.auth.exportUserData(s.userId);
        const merged = base && typeof base === 'object' ? { ...(base as Record<string, unknown>), travelVault: vaults.get(s.userId) ?? null } : base;
        send(res, 200, merged);
        return true;
      }
      const lim = limiter.check(clientIp(req));
      if (!lim.ok) { req.resume(); send(res, 429, { error: 'too_many_requests' }, { 'Retry-After': lim.retryAfterS }); return true; }
      if (!originAllowed(req)) { req.resume(); send(res, 403, { error: 'cross_site_request_refused' }); return true; }
      if (route === 'sign-out') {
        req.resume();
        const token = tokenOf(req);
        if (token) opts.auth.signOut(token);
        send(res, 200, { ok: true }, { 'Set-Cookie': cookieHeader('', 0) });
        return true;
      }
      if (route === 'mfa/setup') {
        req.resume();
        const s = sessionOf(req);
        if (!s) { send(res, 401, { error: 'sign_in_required' }); return true; }
        if (!s.admin) { send(res, 403, { error: 'admin_only' }); return true; }
        if (!opts.auth.enrollMfa) { send(res, 501, { error: 'not_implemented' }); return true; }
        const enrolled = opts.auth.enrollMfa(s.userId, s.email);
        send(res, 200, enrolled);
        return true;
      }
      const body = await readJson(req);
      if (!body.ok) { send(res, body.status, { error: body.error }); return true; }
      const v = (body.value ?? {}) as { email?: unknown; code?: unknown; confirm?: unknown };
      if (route === 'mfa/verify') {
        const token = tokenOf(req);
        const s = sessionOf(req);
        if (!token || !s) { send(res, 401, { error: 'sign_in_required' }); return true; }
        if (!s.admin) { send(res, 403, { error: 'admin_only' }); return true; }
        if (!opts.auth.verifyMfa) { send(res, 501, { error: 'not_implemented' }); return true; }
        const ok = opts.auth.verifyMfa(token, typeof v.code === 'string' ? v.code : '');
        if (!ok) { send(res, 401, { error: 'invalid_mfa_code' }); return true; }
        send(res, 200, { ok: true, mfaVerified: true });
        return true;
      }
      if (route === 'delete-account') {
        const s = sessionOf(req);
        if (!s) { send(res, 401, { error: 'sign_in_required' }); return true; }
        if (!opts.auth.deleteAccount) { send(res, 501, { error: 'not_implemented' }); return true; }
        if (v.confirm !== 'DELETE') { send(res, 400, { error: 'confirmation_required' }); return true; }
        vaults.delete(s.userId);
        opts.auth.deleteAccount(s.userId);
        send(res, 200, { ok: true, deleted: true }, { 'Set-Cookie': cookieHeader('', 0) });
        return true;
      }
      const email = typeof v.email === 'string' ? v.email : '';
      if (route === 'request-code') {
        try { opts.auth.requestCode(email); } catch (e) {
          const m = e instanceof Error ? e.message : '';
          if (m === 'invalid_email') send(res, 400, { error: 'invalid_email' });
          else if (m === 'rate_limited') send(res, 429, { error: 'rate_limited' }, { 'Retry-After': 900 });
          else send(res, 500, { error: 'internal_error' });
          return true;
        }
        send(res, 202, { ok: true }); // the code itself is never part of the response
        return true;
      }
      try {
        const token = opts.auth.verifyCode(email, typeof v.code === 'string' ? v.code : '');
        const s = opts.auth.authenticate(token);
        const sess: Session | null = s ? { userId: s.userId, email: s.email, admin: admins.has(s.email), mfaVerified: s.mfaVerified === true } : null;
        send(res, 200, { ok: true, user: publicUser(sess) }, { 'Set-Cookie': cookieHeader(token, SESSION_S) });
      } catch { send(res, 401, { error: 'invalid_code' }); } // one generic answer for every failure
      return true;
    },
  };
}
