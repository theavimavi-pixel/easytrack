import { NextRequest, NextResponse } from 'next/server';
import {
  asNum,
  asRecord,
  asStr,
  extractArray,
  fetchCoachComposition,
  fetchPnrStatus,
  fetchRailRadarJson,
  fetchSeatsAndFare,
  fetchTrainsBetween,
} from '../../../../lib/rail-provider';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = (searchParams.get('type') ?? '').trim().toLowerCase();

  /* ── 1. Live PNR Status + WL Confirmation Prediction ─────────────────── */
  if (type === 'pnr') {
    const pnr = (searchParams.get('pnr') ?? '').replace(/\D/g, '').slice(0, 10);
    if (!/^\d{10}$/.test(pnr)) {
      return NextResponse.json(
        { ok: false, message: 'Enter a valid 10-digit Indian Railways PNR number.' },
        { status: 400 },
      );
    }

    const res = await fetchPnrStatus(pnr);
    if (!res.ok) {
      return NextResponse.json({ ok: false, message: res.message }, { status: res.status });
    }
    return NextResponse.json(
      { ok: true, ...res.result },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } },
    );
  }

  /* ── 2. 14-Day Seat Availability + Itemized Ticket Fare ─────────────── */
  if (type === 'seats') {
    const trainNumber = (searchParams.get('train') ?? '').replace(/\D/g, '').slice(0, 5);
    const fromCode = (searchParams.get('from') ?? '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    const toCode = (searchParams.get('to') ?? '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    const journeyDate = (searchParams.get('date') ?? '').trim();
    const classCode = (searchParams.get('class') ?? '3A').trim().toUpperCase();
    const quotaCode = (searchParams.get('quota') ?? 'GN').trim().toUpperCase();

    if (!/^\d{5}$/.test(trainNumber)) {
      return NextResponse.json(
        { ok: false, message: 'Enter a valid 5-digit train number.' },
        { status: 400 },
      );
    }
    if (fromCode.length < 2 || toCode.length < 2 || fromCode === toCode) {
      return NextResponse.json(
        { ok: false, message: 'Enter valid From and To station codes (e.g. NDLS and MMCT).' },
        { status: 400 },
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(journeyDate)) {
      return NextResponse.json(
        { ok: false, message: 'Select a valid journey date (YYYY-MM-DD).' },
        { status: 400 },
      );
    }

    const validClass = classCode === 'ALL' ? '3A' : classCode;
    const res = await fetchSeatsAndFare({
      trainNumber,
      fromCode,
      toCode,
      journeyDate,
      classCode: validClass,
      quotaCode,
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, message: res.message }, { status: res.status });
    }
    return NextResponse.json(
      { ok: true, ...res.result },
      { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300' } },
    );
  }

  /* ── 3. Trains Between Stations (with Live Status) ──────────────────── */
  if (type === 'between') {
    const fromCode = (searchParams.get('from') ?? '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    const toCode = (searchParams.get('to') ?? '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    const journeyDate = (searchParams.get('date') ?? '').trim();

    if (fromCode.length < 2 || toCode.length < 2 || fromCode === toCode) {
      return NextResponse.json(
        { ok: false, message: 'Enter valid different From and To station codes (e.g. NDLS to MMCT).' },
        { status: 400 },
      );
    }

    const res = await fetchTrainsBetween({ fromCode, toCode, journeyDate: journeyDate || undefined });
    if (!res.ok) {
      return NextResponse.json({ ok: false, message: res.message }, { status: res.status });
    }
    return NextResponse.json(
      { ok: true, fromCode: res.fromCode, toCode: res.toCode, trains: res.trains },
      { headers: { 'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=360' } },
    );
  }

  /* ── 4. Live Coach Position & Rake Composition ──────────────────────── */
  if (type === 'coaches') {
    const trainNumber = (searchParams.get('train') ?? '').replace(/\D/g, '').slice(0, 5);
    if (!/^\d{5}$/.test(trainNumber)) {
      return NextResponse.json(
        { ok: false, message: 'Enter a valid 5-digit train number for coach layout.' },
        { status: 400 },
      );
    }

    const res = await fetchCoachComposition(trainNumber);
    if (!res.ok) {
      return NextResponse.json({ ok: false, message: res.message }, { status: res.status });
    }
    return NextResponse.json(
      { ok: true, ...res.result },
      { headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' } },
    );
  }

  /* ── 5. Live Station Arrivals & Departures Board ────────────────────── */
  if (type === 'station') {
    const code = (searchParams.get('code') ?? '').trim().toUpperCase();
    if (!/^[A-Z]{2,6}$/.test(code)) {
      return NextResponse.json(
        { ok: false, message: 'Enter a valid station code (e.g. NDLS, MMCT, HWH, SBC).' },
        { status: 400 },
      );
    }

    const result = await fetchRailRadarJson(`/v1/stations/${encodeURIComponent(code)}/live`, 120);
    if (!result.ok) {
      return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
    }

    const root = asRecord(result.data);
    const stationMeta = asRecord(root?.['station']);
    const stationName =
      asStr(root?.['stationName']) ?? asStr(stationMeta?.['name']) ?? code;
    const rows = extractArray(result.data, ['trains', 'arrivals', 'departures', 'board', 'items', 'liveTrains']);

    const trains = rows.slice(0, 25).map((r) => {
      const trainObj = asRecord(r['train']);
      const number = asStr(r['trainNumber']) ?? asStr(r['number']) ?? asStr(trainObj?.['number']) ?? '';
      const name = asStr(r['trainName']) ?? asStr(r['name']) ?? asStr(trainObj?.['name']) ?? 'Indian Railways Train';
      const scheduledArrival = asStr(r['scheduledArrival']) ?? asStr(r['sta']) ?? asStr(r['arrival']);
      const scheduledDeparture = asStr(r['scheduledDeparture']) ?? asStr(r['std']) ?? asStr(r['departure']);
      const expectedArrival = asStr(r['expectedArrival']) ?? asStr(r['actualArrival']) ?? asStr(r['eta']);
      const expectedDeparture = asStr(r['expectedDeparture']) ?? asStr(r['actualDeparture']) ?? asStr(r['etd']);
      const delayMinutes = asNum(r['delayMinutes']) ?? asNum(r['delayArrival']) ?? asNum(r['delayDeparture']) ?? asNum(r['delay']);
      const platform = asStr(r['platform']) ?? asStr(r['platformNumber']);
      const status = asStr(r['status']) ?? (delayMinutes !== null && delayMinutes > 5 ? 'Delayed' : 'On Time');
      return {
        number,
        name,
        scheduledArrival,
        scheduledDeparture,
        expectedArrival,
        expectedDeparture,
        delayMinutes: delayMinutes !== null ? Math.round(delayMinutes) : null,
        platform,
        status,
      };
    }).filter((t) => Boolean(t.number || t.name));

    return NextResponse.json(
      { ok: true, stationCode: code, stationName, trains },
      { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300' } },
    );
  }

  /* ── 6. Cancelled, Diverted & Rescheduled Trains ────────────────────── */
  if (type === 'exceptions') {
    const result = await fetchRailRadarJson('/v1/trains/exceptions', 300);
    if (!result.ok) {
      return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
    }

    const root = asRecord(result.data);
    const listCandidates: Array<{ fallbackType: string; rows: Record<string, unknown>[] }> = [];
    if (root) {
      for (const [k, label] of [
        ['cancelled', 'Cancelled'],
        ['partiallyCancelled', 'Partially Cancelled'],
        ['diverted', 'Diverted'],
        ['rescheduled', 'Rescheduled'],
      ] as const) {
        if (Array.isArray(root[k])) {
          listCandidates.push({
            fallbackType: label,
            rows: (root[k] as unknown[]).map(asRecord).filter((x): x is Record<string, unknown> => Boolean(x)),
          });
        }
      }
    }

    const flatRows =
      listCandidates.length > 0
        ? listCandidates.flatMap((g) => g.rows.map((r) => ({ r, fallbackType: g.fallbackType })))
        : extractArray(result.data, ['exceptions', 'trains', 'items']).map((r) => ({
            r,
            fallbackType: 'Alert',
          }));

    const items = flatRows.slice(0, 60).map(({ r, fallbackType }) => {
      const trainObj = asRecord(r['train']);
      const number = asStr(r['trainNumber']) ?? asStr(r['number']) ?? asStr(trainObj?.['number']) ?? '';
      const name = asStr(r['trainName']) ?? asStr(r['name']) ?? asStr(trainObj?.['name']) ?? 'Train';
      const category = asStr(r['type']) ?? asStr(r['exceptionType']) ?? asStr(r['status']) ?? fallbackType;
      const from = asStr(r['source']) ?? asStr(r['from']) ?? asStr(r['origin']);
      const to = asStr(r['destination']) ?? asStr(r['to']);
      const route = from && to ? `${from} → ${to}` : asStr(r['route']) ?? null;
      const detail = asStr(r['message']) ?? asStr(r['description']) ?? asStr(r['reason']) ?? null;
      return { number, name, category, route, detail };
    }).filter((x) => Boolean(x.number || x.name));

    return NextResponse.json(
      { ok: true, total: items.length, items },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
    );
  }

  /* ── 7. Train Punctuality & Historical Delay Report ─────────────────── */
  if (type === 'delay') {
    const train = (searchParams.get('train') ?? '').trim();
    if (!/^\d{5}$/.test(train)) {
      return NextResponse.json(
        { ok: false, message: 'Enter a valid 5-digit Indian Railways train number.' },
        { status: 400 },
      );
    }

    const result = await fetchRailRadarJson(`/v1/trains/${encodeURIComponent(train)}/delay`, 600);
    if (!result.ok) {
      return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
    }

    const root = asRecord(result.data);
    const summary = asRecord(root?.['summary']) ?? asRecord(root?.['stats']) ?? root;
    const trainObj = asRecord(root?.['train']);

    const trainName =
      asStr(root?.['trainName']) ?? asStr(trainObj?.['name']) ?? `Train ${train}`;
    const averageDelayMinutes =
      asNum(summary?.['averageDelayMinutes']) ??
      asNum(summary?.['avgDelayMinutes']) ??
      asNum(summary?.['avgDelay']) ??
      asNum(summary?.['averageDelay']);
    const onTimePercentage =
      asNum(summary?.['onTimePercentage']) ??
      asNum(summary?.['onTimePercent']) ??
      asNum(summary?.['punctualityPercent']) ??
      asNum(summary?.['rightTimePercent']);
    const maxDelayMinutes =
      asNum(summary?.['maxDelayMinutes']) ?? asNum(summary?.['maxDelay']);
    const sampleRuns =
      asNum(summary?.['sampleSize']) ??
      asNum(summary?.['totalRuns']) ??
      asNum(summary?.['daysAnalyzed']);

    const stationRows = extractArray(result.data, ['stations', 'stops', 'stationDelays', 'route'])
      .slice(0, 12)
      .map((s) => ({
        code: asStr(s['stationCode']) ?? asStr(s['code']) ?? '',
        name: asStr(s['stationName']) ?? asStr(s['name']) ?? '',
        avgDelayMinutes: asNum(s['averageDelayMinutes']) ?? asNum(s['avgDelay']) ?? asNum(s['delayMinutes']),
      }))
      .filter((s) => Boolean(s.code || s.name));

    return NextResponse.json(
      {
        ok: true,
        trainNumber: train,
        trainName,
        averageDelayMinutes: averageDelayMinutes !== null ? Math.round(averageDelayMinutes) : null,
        onTimePercentage: onTimePercentage !== null ? Math.round(onTimePercentage) : null,
        maxDelayMinutes: maxDelayMinutes !== null ? Math.round(maxDelayMinutes) : null,
        sampleRuns: sampleRuns !== null ? Math.round(sampleRuns) : null,
        stations: stationRows,
      },
      { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=900' } },
    );
  }

  return NextResponse.json(
    {
      ok: false,
      message: 'Specify a valid rail tool type (pnr, seats, between, coaches, station, exceptions, or delay).',
    },
    { status: 400 },
  );
}
