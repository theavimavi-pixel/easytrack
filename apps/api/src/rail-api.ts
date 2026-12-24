// Pure HTTP handler for /v1/rail/* routes (shared by apps/api and apps/api-nest).
// Supports train search (by number, name, or station), trains between stations, and running status.
// No booking endpoints exist.
import type { Use } from '../../../packages/providers/src/manifest.ts';
import type { RailTimetableCatalogue } from '../../../packages/rail/src/model.ts';
import { searchTrains, trainsBetweenStations } from '../../../packages/rail/src/search.ts';
import type { WatchedRailService } from '../../../packages/rail/src/watched-poller.ts';

export interface RailApiDeps {
  catalogue: RailTimetableCatalogue;
  service?: WatchedRailService;
}

export interface RailApiResponse {
  status: number;
  body: unknown;
}

const VALID_USES = new Set<Use>(['display_own_app', 'store_history', 'b2b_api']);

export async function handleRail(
  pathname: string,
  searchParams: URLSearchParams,
  deps: RailApiDeps,
): Promise<RailApiResponse | null> {
  if (pathname === '/v1/rail/trains') {
    const q = searchParams.get('q') ?? '';
    const hits = q.trim() ? searchTrains(deps.catalogue, q) : deps.catalogue.trains.map((t) => ({
      trainNumber: t.trainNumber,
      name: t.name,
      originCode: t.originCode,
      destinationCode: t.destinationCode,
      matchedBy: 'number' as const,
      runDays: t.runDays,
      stopCount: t.stops.length,
    }));
    return {
      status: 200,
      body: {
        verification: deps.catalogue.verification,
        source: deps.catalogue.source,
        trains: hits,
        bookingAvailable: false,
      },
    };
  }

  if (pathname === '/v1/rail/between') {
    const from = searchParams.get('from') ?? '';
    const to = searchParams.get('to') ?? '';
    if (!from.trim() || !to.trim()) {
      return { status: 400, body: { error: 'missing_from_or_to' } };
    }
    const trains = trainsBetweenStations(deps.catalogue, from, to);
    return {
      status: 200,
      body: {
        from: from.trim(),
        to: to.trim(),
        verification: deps.catalogue.verification,
        source: deps.catalogue.source,
        trains,
        bookingAvailable: false,
      },
    };
  }

  if (pathname === '/v1/rail/status') {
    const train = (searchParams.get('train') ?? '').trim();
    if (!/^\d{5}$/.test(train)) {
      return { status: 400, body: { error: 'invalid_train_number' } };
    }
    const rawUse = (searchParams.get('use') ?? 'display_own_app').trim() as Use;
    if (!VALID_USES.has(rawUse)) {
      return { status: 400, body: { error: 'invalid_use' } };
    }
    if (!deps.service) {
      return {
        status: 200,
        body: {
          trainNumber: train,
          label: 'DATA_UNAVAILABLE',
          liveClaimAllowed: false,
          lat: null,
          lon: null,
          notice: 'No live railway provider is configured.',
          bookingAvailable: false,
        },
      };
    }
    const status = await deps.service.getRunningStatus(train, rawUse);
    return { status: 200, body: status };
  }

  return null;
}
