import { NextRequest, NextResponse } from 'next/server';
import {
  fetchAirportBoard,
  fetchLiveFlightFares,
  fetchLiveFlightStatus,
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
    return NextResponse.json(
      res,
      { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300' } },
    );
  }

  if (type === 'fares') {
    const from = (searchParams.get('from') ?? '').trim();
    const to = (searchParams.get('to') ?? '').trim();
    const departDate = (searchParams.get('date') ?? '').trim();
    const returnDate = (searchParams.get('returnDate') ?? '').trim();
    const res = await fetchLiveFlightFares({
      from,
      to,
      departDate: departDate || undefined,
      returnDate: returnDate || undefined,
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, message: res.message }, { status: res.status });
    }
    return NextResponse.json(
      res,
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
    );
  }

  return NextResponse.json(
    { ok: false, message: 'Specify a valid flight tool type (status, airport, or fares).' },
    { status: 400 },
  );
}
