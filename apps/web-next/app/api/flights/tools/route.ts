import { NextRequest, NextResponse } from 'next/server';
import {
  fetchAirportBoard,
  fetchAirportDelays,
  fetchDirectRoutes,
  fetchLiveFlightFares,
  fetchLiveFlightStatus,
  fetchLiveRadar,
} from '../../../../lib/flight-provider';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = (searchParams.get('type') ?? '').trim().toLowerCase();

  if (type === 'status') {
    const flight = (searchParams.get('flight') ?? '').trim();
    const res = await fetchLiveFlightStatus(flight);
    if (!res.ok) {
      return NextResponse.json({ ok: false, message: res.message }, { status: res.status });
    }
    return NextResponse.json(
      { ok: true, ...res.result },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } },
    );
  }

  if (type === 'airport') {
    const code = (searchParams.get('code') ?? '').trim();
    const mode = searchParams.get('mode') === 'arrivals' ? 'arrivals' : 'departures';
    const res = await fetchAirportBoard(code, mode);
    if (!res.ok) {
      return NextResponse.json({ ok: false, message: res.message }, { status: res.status });
    }
    return NextResponse.json(res, {
      headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300' },
    });
  }

  if (type === 'radar') {
    const airline = (searchParams.get('airline') ?? '').trim();
    const airport = (searchParams.get('airport') ?? '').trim();
    const res = await fetchLiveRadar({
      airline: airline || undefined,
      airport: airport || undefined,
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, message: res.message }, { status: res.status });
    }
    return NextResponse.json(res, {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' },
    });
  }

  if (type === 'delays') {
    const code = (searchParams.get('code') ?? '').trim();
    const mode = searchParams.get('mode') === 'arrivals' ? 'arrivals' : 'departures';
    const res = await fetchAirportDelays(code, mode);
    if (!res.ok) {
      return NextResponse.json({ ok: false, message: res.message }, { status: res.status });
    }
    return NextResponse.json(res, {
      headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=240' },
    });
  }

  if (type === 'routes') {
    const from = (searchParams.get('from') ?? '').trim();
    const to = (searchParams.get('to') ?? '').trim();
    const res = await fetchDirectRoutes(from, to);
    if (!res.ok) {
      return NextResponse.json({ ok: false, message: res.message }, { status: res.status });
    }
    return NextResponse.json(res, {
      headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' },
    });
  }

  if (type === 'fares' || type === 'explore') {
    const from = (searchParams.get('from') ?? '').trim();
    const to = type === 'explore' ? '' : (searchParams.get('to') ?? '').trim();
    const departDate = (searchParams.get('date') ?? '').trim();
    const returnDate = (searchParams.get('returnDate') ?? '').trim();
    const res = await fetchLiveFlightFares({
      from,
      to: to || undefined,
      departDate: departDate || undefined,
      returnDate: returnDate || undefined,
      unique: type === 'explore',
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, message: res.message }, { status: res.status });
    }
    return NextResponse.json(res, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
    });
  }

  return NextResponse.json(
    {
      ok: false,
      message: 'Specify a valid flight tool type (status, airport, radar, delays, routes, fares, or explore).',
    },
    { status: 400 },
  );
}
