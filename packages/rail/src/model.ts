// Railway domain types (erasable TypeScript only).
// Trust labels always come from packages/contracts + provider manifest, never from UI or adapters.
import type { Label } from '../../contracts/src/trust.ts';

export type VerificationLevel = 'official' | 'secondary' | 'unverified';

export interface RailSource {
  sourceUrl: string;
  retrievedOn: string;
  licence: string;
  confirmedLicence: boolean;
  note?: string;
}

export interface RailStation {
  code: string;
  name: string;
  state: string;
  lat: number | null;
  lon: number | null;
}

export interface TrainStop {
  stationCode: string;
  stationName: string;
  day: number;
  scheduledArrival: string | null;
  scheduledDeparture: string | null;
  distanceKm: number;
}

export interface RailTrain {
  trainNumber: string;
  name: string;
  originCode: string;
  destinationCode: string;
  runDays: readonly ('Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun')[];
  stops: readonly TrainStop[];
}

export interface RailTimetableCatalogue {
  id: string;
  stations: readonly RailStation[];
  trains: readonly RailTrain[];
  source: RailSource;
  verification: VerificationLevel;
}

export interface RunningStatusView {
  trainNumber: string;
  trainName: string | null;
  asOf: number;
  label: Label;
  stale: boolean;
  ageS: number | null;
  liveClaimAllowed: boolean;
  confidence: number;
  sourceId: string | null;
  lat: number | null;
  lon: number | null;
  currentStationCode: string | null;
  delayMinutes: number | null;
  cached: boolean;
  watched: boolean;
  notice: string;
  bookingAvailable: false;
}

/**
 * Guard for external static timetables (e.g. data.gov.in).
 * A timetable may only be marked 'official' when its licence has been explicitly confirmed.
 */
export function validateTimetableCatalogue(cat: RailTimetableCatalogue): string[] {
  const errors: string[] = [];
  if (!cat.source.sourceUrl.trim()) errors.push('missing sourceUrl');
  if (!cat.source.licence.trim()) errors.push('missing licence');
  if (cat.verification === 'official' && !cat.source.confirmedLicence) {
    errors.push('official timetable requires confirmedLicence=true');
  }
  const seenTrains = new Set<string>();
  for (const t of cat.trains) {
    if (!/^\d{5}$/.test(t.trainNumber)) errors.push(`invalid trainNumber: ${t.trainNumber}`);
    if (seenTrains.has(t.trainNumber)) errors.push(`duplicate trainNumber: ${t.trainNumber}`);
    seenTrains.add(t.trainNumber);
    if (t.stops.length < 2) errors.push(`train ${t.trainNumber} needs at least 2 stops`);
  }
  return errors;
}
