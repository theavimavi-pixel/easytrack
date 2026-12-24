import { Suspense } from 'react';
import { CheckoutClient } from './CheckoutClient';

export const metadata = {
  title: 'Direct Checkout & Payments — EasyTrackNow',
  description:
    'Transparent direct in-app UPI & Razorpay checkout powered by verified operator fares and server-side signature verification.',
};

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="etn-planner-card">Loading Direct Checkout...</div>}>
      <CheckoutClient />
    </Suspense>
  );
}
