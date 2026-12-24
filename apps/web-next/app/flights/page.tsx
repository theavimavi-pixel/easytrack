import { Suspense } from 'react';
import { FlightsClient } from './FlightsClient';

export const metadata = {
  title: 'Flights — Search, Compare & Book | EasyTrackNow',
  description:
    'Compare domestic and international flights via verified partners, inspect airport transit links, and check live flight status.',
};

export default function FlightsPage() {
  return (
    <Suspense fallback={<div className="etn-planner-card">Loading Flights...</div>}>
      <FlightsClient />
    </Suspense>
  );
}
