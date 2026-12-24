// DEV / TEST FIXTURE TIMETABLE ONLY.
// Static timetable from data.gov.in is NOT imported until its licence is confirmed in writing.
// Verification is explicitly 'unverified' and confirmedLicence is false.
import type { RailTimetableCatalogue } from '../src/model.ts';

export const FIXTURE_RAIL_CATALOGUE: RailTimetableCatalogue = {
  id: 'rail-dev-fixture',
  verification: 'unverified',
  source: {
    sourceUrl: 'https://example.invalid/easytracknow-rail-fixture',
    retrievedOn: '2026-12-24',
    licence: 'Internal synthetic fixture for tests and local development only; replace with confirmed-licence data.gov.in or CRIS timetable before production.',
    confirmedLicence: false,
    note: 'Times and distances are illustrative fixtures only. Never treat as official schedule.',
  },
  stations: [
    { code: 'NDLS', name: 'New Delhi', state: 'Delhi', lat: 28.6428, lon: 77.2197 },
    { code: 'AGC', name: 'Agra Cantt', state: 'Uttar Pradesh', lat: 27.1579, lon: 77.9904 },
    { code: 'KOTA', name: 'Kota Junction', state: 'Rajasthan', lat: 25.2233, lon: 75.8814 },
    { code: 'BPL', name: 'Bhopal Junction', state: 'Madhya Pradesh', lat: 23.2673, lon: 77.4135 },
    { code: 'BRC', name: 'Vadodara Junction', state: 'Gujarat', lat: 22.3106, lon: 73.1812 },
    { code: 'MMCT', name: 'Mumbai Central', state: 'Maharashtra', lat: 18.9690, lon: 72.8193 },
    { code: 'CNB', name: 'Kanpur Central', state: 'Uttar Pradesh', lat: 26.4539, lon: 80.3510 },
    { code: 'PRYJ', name: 'Prayagraj Junction', state: 'Uttar Pradesh', lat: 25.4448, lon: 81.8299 },
    { code: 'BSB', name: 'Varanasi Junction', state: 'Uttar Pradesh', lat: 25.3268, lon: 82.9866 },
  ],
  trains: [
    {
      trainNumber: '12951',
      name: 'Mumbai Tejas Rajdhani Express',
      originCode: 'MMCT',
      destinationCode: 'NDLS',
      runDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      stops: [
        { stationCode: 'MMCT', stationName: 'Mumbai Central', day: 1, scheduledArrival: null, scheduledDeparture: '17:00', distanceKm: 0 },
        { stationCode: 'BRC', stationName: 'Vadodara Junction', day: 1, scheduledArrival: '21:10', scheduledDeparture: '21:18', distanceKm: 392 },
        { stationCode: 'KOTA', stationName: 'Kota Junction', day: 2, scheduledArrival: '03:15', scheduledDeparture: '03:25', distanceKm: 920 },
        { stationCode: 'NDLS', stationName: 'New Delhi', day: 2, scheduledArrival: '08:32', scheduledDeparture: null, distanceKm: 1384 },
      ],
    },
    {
      trainNumber: '12002',
      name: 'New Delhi Bhopal Shatabdi Express',
      originCode: 'NDLS',
      destinationCode: 'BPL',
      runDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      stops: [
        { stationCode: 'NDLS', stationName: 'New Delhi', day: 1, scheduledArrival: null, scheduledDeparture: '06:00', distanceKm: 0 },
        { stationCode: 'AGC', stationName: 'Agra Cantt', day: 1, scheduledArrival: '07:50', scheduledDeparture: '07:55', distanceKm: 195 },
        { stationCode: 'BPL', stationName: 'Bhopal Junction', day: 1, scheduledArrival: '14:15', scheduledDeparture: null, distanceKm: 702 },
      ],
    },
    {
      trainNumber: '22436',
      name: 'New Delhi Varanasi Vande Bharat Express',
      originCode: 'NDLS',
      destinationCode: 'BSB',
      runDays: ['Mon', 'Tue', 'Wed', 'Fri', 'Sat', 'Sun'],
      stops: [
        { stationCode: 'NDLS', stationName: 'New Delhi', day: 1, scheduledArrival: null, scheduledDeparture: '06:00', distanceKm: 0 },
        { stationCode: 'CNB', stationName: 'Kanpur Central', day: 1, scheduledArrival: '10:08', scheduledDeparture: '10:10', distanceKm: 440 },
        { stationCode: 'PRYJ', stationName: 'Prayagraj Junction', day: 1, scheduledArrival: '12:08', scheduledDeparture: '12:10', distanceKm: 634 },
        { stationCode: 'BSB', stationName: 'Varanasi Junction', day: 1, scheduledArrival: '14:00', scheduledDeparture: null, distanceKm: 759 },
      ],
    },
  ],
};
