import { NextRequest, NextResponse } from 'next/server';

const API_BASE = (process.env.ETN_API_BASE_URL || 'https://easytracknow-api.onrender.com').replace(/\/+$/, '');

const ALLOWED_ROUTES: Record<string, { upstream: string; methods: readonly string[] }> = {
  status: { upstream: '/v1/auth/status', methods: ['GET'] },
  me: { upstream: '/v1/auth/me', methods: ['GET'] },
  'request-code': { upstream: '/v1/auth/request-code', methods: ['POST'] },
  'verify-code': { upstream: '/v1/auth/verify-code', methods: ['POST'] },
  'sign-out': { upstream: '/v1/auth/sign-out', methods: ['POST'] },
  export: { upstream: '/v1/auth/export', methods: ['GET'] },
  'delete-account': { upstream: '/v1/auth/delete-account', methods: ['POST'] },
  sync: { upstream: '/v1/account/sync', methods: ['GET', 'PUT'] },
};

async function proxyAccountRequest(
  req: NextRequest,
  context: { params: Promise<{ action: string[] }> },
): Promise<NextResponse> {
  const { action } = await context.params;
  const routeKey = (action ?? []).join('/');
  const spec = ALLOWED_ROUTES[routeKey];

  if (!spec) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  if (!spec.methods.includes(req.method)) {
    return NextResponse.json(
      { error: 'method_not_allowed' },
      { status: 405, headers: { Allow: spec.methods.join(', ') } },
    );
  }

  const hasBody = req.method === 'POST' || req.method === 'PUT';
  if (hasBody) {
    const secFetchSite = req.headers.get('sec-fetch-site');
    if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
      return NextResponse.json({ error: 'cross_site_request_refused' }, { status: 403 });
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Origin: new URL(API_BASE).origin,
    };
    const cookie = req.headers.get('cookie');
    if (cookie) headers.Cookie = cookie;

    let bodyText: string | undefined;
    if (hasBody) {
      headers['Content-Type'] = 'application/json';
      bodyText = await req.text();
    }

    const upstreamRes = await fetch(`${API_BASE}${spec.upstream}`, {
      method: req.method,
      headers,
      body: hasBody ? bodyText : undefined,
      cache: 'no-store',
      signal: controller.signal,
    });

    const text = await upstreamRes.text();
    const resHeaders = new Headers({
      'Content-Type': upstreamRes.headers.get('content-type') || 'application/json',
      'Cache-Control': 'no-store',
    });

    const setCookie = upstreamRes.headers.get('set-cookie');
    if (setCookie) {
      resHeaders.set('Set-Cookie', setCookie);
    }

    return new NextResponse(text, {
      status: upstreamRes.status,
      headers: resHeaders,
    });
  } catch {
    if (routeKey === 'status') {
      return NextResponse.json(
        { ok: true, cloudAuthConfigured: false, emailProvider: null, reachable: false },
        { status: 200, headers: { 'Cache-Control': 'no-store' } },
      );
    }
    return NextResponse.json(
      { error: 'cloud_backend_unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ action: string[] }> }) {
  return proxyAccountRequest(req, ctx);
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ action: string[] }> }) {
  return proxyAccountRequest(req, ctx);
}

export async function PUT(req: NextRequest, ctx: { params: Promise<{ action: string[] }> }) {
  return proxyAccountRequest(req, ctx);
}
