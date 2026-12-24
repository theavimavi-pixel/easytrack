import { Suspense } from 'react';
import { TripPlannerClient } from './TripPlannerClient';

export const metadata = {
  title: 'Trip Planner & Booking Hub — EasyTrackNow',
  description:
    'Plan multi-day itineraries and book Flights, Trains, Buses, Metro Tickets, Hotels, and Vacations through verified partners.',
};

export default function TripPlannerPage() {
  return (
    <Suspense fallback={<div className="etn-planner-card">Loading Trip Planner...</div>}>
      <TripPlannerClient />
    </Suspense>
  );
}
