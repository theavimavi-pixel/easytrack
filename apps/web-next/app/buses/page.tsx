import { Suspense } from 'react';
import { BusesClient } from './BusesClient';

export const metadata = {
  title: 'Intercity & City Buses — Book & Track | EasyTrackNow',
  description:
    'Search intercity AC sleeper, Volvo, and state RTC bus routes via verified partners and check city bus live tracking.',
};

export default function BusesPage() {
  return (
    <Suspense fallback={<div className="etn-planner-card">Loading Buses...</div>}>
      <BusesClient />
    </Suspense>
  );
}
