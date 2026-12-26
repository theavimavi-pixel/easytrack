import { Suspense } from 'react';
import { CheckoutClient } from './CheckoutClient';

export const metadata = {
  title: 'Direct Checkout & Payments — EasyTrackNow',
  description:
    'Transparent partner booking and express UPI, Card & NetBanking checkout with official operator fares and zero hidden markup.',
};

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="etn-planner-card">Loading Direct Checkout...</div>}>
      <CheckoutClient />
    </Suspense>
  );
}
