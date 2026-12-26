import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asStr(val: unknown): string | null {
  if (typeof val === 'string' && val.trim()) return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return null;
}

function asNum(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() && Number.isFinite(Number(val))) return Number(val);
  return null;
}

function extractArray(payload: unknown, keys: string[]): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.map(asRecord).filter((x): x is Record<string, unknown> => Boolean(x));
  }
  const rec = asRecord(payload);
  if (!rec) return [];
  for (const k of keys) {
    const candidate = rec[k];
    if (Array.isArray(candidate)) {
      return candidate.map(asRecord).filter((x): x is Record<string, unknown> => Boolean(x));
    }
  }
  return [];
}

async function fetchRailRadarJson(path: string, revalidateSec: number) {
  const apiKey = (process.env.RAILRADAR_API_KEY ?? '').trim();
  if (!apiKey) {
    return { ok: false as const, status: 503, message: 'Live rail updates are temporarily unavailable.' };
  }

  const baseUrl = (process.env.RAILRADAR_BASE_URL ?? 'https://api.railradar.in').replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'X-API-Key': apiKey,
      },
      signal: controller.signal,
      next: { revalidate: revalidateSec },
    });

    if (res.status === 429) {
      return {
        ok: false as const,
        status: 429,
        message: 'Live rail feed is busy right now. Please try again in a minute.',
      };
    }
    if (res.status === 404 || res.status === 204) {
      return { ok: true as const, data: null };
    }
    if (!res.ok) {
      return {
        ok: false as const,
        status: res.status,
        message: 'Could not reach live rail service right now. Please try again shortly.',
      };
    }

    const raw = (await res.json()) as { data?: unknown };
    const data = raw && typeof raw === 'object' && 'data' in raw && raw.data !== undefined ? raw.data : raw;
    return { ok: true as const, data };
  } catch {
    return {
      ok: false as const,
      status: 504,
      message: 'Live rail request timed out. Please try again.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = (searchParams.get('type') ?? '').trim().toLowerCase();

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
    { ok: false, message: 'Specify a valid rail tool type (station, exceptions, or delay).' },
    { status: 400 },
  );
}
