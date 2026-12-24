import { Suspense } from 'react';
import { VacationsClient } from './VacationsClient';

export const metadata = {
  title: 'Vacation Packages & Holidays — EasyTrackNow',
  description:
    'Explore curated domestic and international holiday ideas, customize them in Trip Planner, and book via verified partners.',
};

export default function VacationsPage() {
  return (
    <Suspense fallback={<div className="etn-planner-card">Loading Vacations...</div>}>
      <VacationsClient />
    </Suspense>
  );
}
