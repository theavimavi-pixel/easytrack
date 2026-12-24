// Train search (by number, name, or station) and trains-between-stations queries.
// Pure functions over a RailTimetableCatalogue; never invents fares or offers booking.
import type { RailTimetableCatalogue, RailTrain, TrainStop } from './model.ts';

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

export interface TrainSearchHit {
  trainNumber: string;
  name: string;
  originCode: string;
  destinationCode: string;
  matchedBy: 'number' | 'name' | 'station';
  runDays: readonly string[];
  stopCount: number;
}

export function searchTrains(catalogue: RailTimetableCatalogue, rawQuery: string): TrainSearchHit[] {
  const q = norm(rawQuery);
  if (!q) return [];
  const hits: TrainSearchHit[] = [];

  for (const t of catalogue.trains) {
    let matchedBy: TrainSearchHit['matchedBy'] | null = null;
    if (t.trainNumber.includes(q)) {
      matchedBy = 'number';
    } else if (norm(t.name).includes(q)) {
      matchedBy = 'name';
    } else if (
      t.stops.some((s) => norm(s.stationCode) === q || norm(s.stationCode).includes(q) || norm(s.stationName).includes(q))
    ) {
      matchedBy = 'station';
    }
    if (matchedBy) {
      hits.push({
        trainNumber: t.trainNumber,
        name: t.name,
        originCode: t.originCode,
        destinationCode: t.destinationCode,
        matchedBy,
        runDays: t.runDays,
        stopCount: t.stops.length,
      });
    }
  }
  return hits;
}

export interface BetweenStationsResult {
  trainNumber: string;
  name: string;
  from: TrainStop;
  to: TrainStop;
  stopsBetween: number;
  distanceKm: number;
  runDays: readonly string[];
  bookingAvailable: false;
}

function matchesStation(stop: TrainStop, q: string): boolean {
  return norm(stop.stationCode) === q || norm(stop.stationName).includes(q);
}

export function trainsBetweenStations(
  catalogue: RailTimetableCatalogue,
  rawFrom: string,
  rawTo: string,
): BetweenStationsResult[] {
  const fromQ = norm(rawFrom);
  const toQ = norm(rawTo);
  if (!fromQ || !toQ || fromQ === toQ) return [];

  const results: BetweenStationsResult[] = [];
  for (const t of catalogue.trains) {
    const fromIdx = t.stops.findIndex((s) => matchesStation(s, fromQ));
    if (fromIdx < 0) continue;
    const toIdx = t.stops.findIndex((s, i) => i > fromIdx && matchesStation(s, toQ));
    if (toIdx < 0) continue;

    const fromStop = t.stops[fromIdx]!;
    const toStop = t.stops[toIdx]!;
    results.push({
      trainNumber: t.trainNumber,
      name: t.name,
      from: fromStop,
      to: toStop,
      stopsBetween: toIdx - fromIdx,
      distanceKm: Math.max(0, toStop.distanceKm - fromStop.distanceKm),
      runDays: t.runDays,
      bookingAvailable: false,
    });
  }
  return results;
}

export function findTrain(catalogue: RailTimetableCatalogue, trainNumber: string): RailTrain | undefined {
  const cleaned = trainNumber.trim().replace(/^rail:/i, '');
  return catalogue.trains.find((t) => t.trainNumber === cleaned);
}
