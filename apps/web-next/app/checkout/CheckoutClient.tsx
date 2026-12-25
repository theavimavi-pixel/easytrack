'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

type PaymentMethod = 'upi' | 'card' | 'netbanking';

const ACTIVATION_STEPS = [
  {
    title: 'Server-Side Payment Verification & Ledger',
    status: 'Ready in Code',
    done: true,
    detail: 'Timing-safe HMAC-SHA256 verification, idempotent orders, and double-entry INR ledger are built and tested.',
  },
  {
    title: 'Company Registration & Razorpay Live Merchant KYC',
    status: 'Awaiting Live Keys',
    done: false,
    detail: 'Live UPI, Cards, and NetBanking checkout activates once live Razorpay credentials are configured on the server.',
  },
  {
    title: 'ONDC Metro Buyer App & Travel Aggregator Approvals',
    status: 'Awaiting Partner Onboarding',
    done: false,
    detail: 'Direct in-app QR metro tickets, flights, hotels, and authorised rail checkout unlock automatically per approved partner.',
  },
] as const;

export function CheckoutClient() {
  const searchParams = useSearchParams();
  const route = searchParams.get('route') ?? 'Aluva → M. G. Road (Kochi Metro)';
  const modeLabel = searchParams.get('mode') ?? 'City Metro QR Ticket';
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  function handlePreviewPay() {
    setNotice(
      'Live in-app payments are currently paused until live Razorpay & partner credentials are connected. Zero money was charged. Use Official Partner Booking below to book right now.',
    );
  }

  return (
    <div className="etn-page-stack">
      <section className="etn-planner-hero etn-hero--checkout">
        <div className="etn-planner-hero-top">
          <span className="etn-banner-chip">DIRECT CHECKOUT · COMING SOON</span>
          <span className="etn-trust-badge etn-trust-badge--scheduled">LIVE PAYMENTS PAUSED</span>
        </div>
        <h1>Fast, Zero-Clutter Direct Checkout</h1>
        <p className="etn-mode-banner-sub">
          Pay via UPI, Cards, or NetBanking with server-verified operator fares and instant
          receipts. Until live merchant keys are activated, no charges are processed here and you
          can book immediately via verified partners.
        </p>
      </section>

      <div className="etn-planner-split">
        <section className="etn-planner-card">
          <h2 className="etn-planner-card-title">1. Booking Summary</h2>
          <div className="etn-checkout-summary">
            <div className="etn-checkout-row">
              <span>Service</span>
              <strong>{modeLabel}</strong>
            </div>
            <div className="etn-checkout-row">
              <span>Route / Selection</span>
              <strong>{route}</strong>
            </div>
            <div className="etn-checkout-row">
              <span>Verified Operator Fare</span>
              <strong>Shown live once partner checkout activates</strong>
            </div>
            <div className="etn-checkout-row">
              <span>Convenience Markup</span>
              <strong>₹0 hidden fees</strong>
            </div>
          </div>

          <h2 className="etn-planner-card-title etn-checkout-subhead">2. Payment Method</h2>
          <div className="etn-filter-row" role="radiogroup" aria-label="Choose payment method">
            {(
              [
                { id: 'upi', label: 'UPI (GPay · PhonePe · BHIM)' },
                { id: 'card', label: 'Credit / Debit Card' },
                { id: 'netbanking', label: 'NetBanking' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`etn-filter-chip ${method === opt.id ? 'etn-filter-chip--active' : ''}`}
                onClick={() => setMethod(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="etn-planner-field">
            <span>Receipt Email (Optional)</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>

          <div className="etn-checkout-actions">
            <button type="button" className="etn-csearch-cta" onClick={handlePreviewPay}>
              Check Payment Activation Status
            </button>
            <Link href="/trip-planner" className="etn-partner-cta">
              Book Now via Official Partners →
            </Link>
          </div>

          {notice && <p className="etn-inline-notice">{notice}</p>}
        </section>

        <section className="etn-planner-card">
          <h2 className="etn-planner-card-title">Live Checkout Readiness</h2>
          <p className="etn-section-sub">
            Transparent status of what is built in code vs. what awaits live business activation.
          </p>
          <ul className="etn-readiness-list">
            {ACTIVATION_STEPS.map((step) => (
              <li key={step.title} className="etn-readiness-item">
                <div className="etn-readiness-top">
                  <strong>{step.title}</strong>
                  <span className={`etn-pill ${step.done ? 'etn-pill--live' : 'etn-pill--gated'}`}>
                    {step.status}
                  </span>
                </div>
                <p>{step.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
