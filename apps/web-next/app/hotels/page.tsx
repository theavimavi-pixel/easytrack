import { Suspense } from 'react';
import { HotelsClient } from './HotelsClient';

export const metadata = {
  title: 'Hotels & Stays — EasyTrackNow',
  description:
    'Search hotels, resorts, and apartments worldwide and book through verified partners with zero hidden markup.',
};

export default function HotelsPage() {
  return (
    <Suspense fallback={<div className="etn-planner-card">Loading Hotels &amp; Stays...</div>}>
      <HotelsClient />
    </Suspense>
  );
}
