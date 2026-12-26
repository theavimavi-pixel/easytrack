'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

type PaymentMethod = 'upi' | 'card' | 'netbanking';

const CHECKOUT_PROMISES = [
  {
    title: 'Official Operator Fares',
    status: 'Active',
    done: true,
    detail: 'Every flight, train, bus, metro, and hotel fare comes directly from verified booking partners.',
  },
  {
    title: 'Zero Extra Convenience Markup',
    status: 'Guaranteed',
    done: true,
    detail: 'We never inflate partner fares or add surprise fees at the final payment step.',
  },
  {
    title: '1-Tap In-App UPI & Card Checkout',
    status: 'Rolling Out',
    done: false,
    detail: 'Pay via UPI, Cards, and NetBanking right inside EasyTrackNow as express partner checkout rolls out.',
  },
] as const;

export function CheckoutClient() {
  const searchParams = useSearchParams();
  const route = searchParams.get('route') ?? 'New Delhi → IGI Airport (T3)';
  const modeLabel = searchParams.get('mode') ?? 'Metro & Travel Booking';
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  function handlePreviewPay() {
    setNotice(
      'Direct in-app UPI & Card checkout is rolling out soon. No charge was made — tap Book Now via Official Partners below to book immediately with ₹0 extra fees.',
    );
  }

  return (
    <div className="etn-page-stack">
      <section className="etn-planner-hero etn-hero--checkout">
        <div className="etn-planner-hero-top">
          <span className="etn-banner-chip">EXPRESS CHECKOUT</span>
          <span className="etn-trust-badge etn-trust-badge--official">ZERO HIDDEN FEES</span>
        </div>
        <h1>Fast, Transparent Travel Checkout</h1>
        <p className="etn-mode-banner-sub">
          Book instantly through official verified partners with zero extra markup — while 1-tap
          in-app UPI, Cards, and NetBanking checkout rolls out across routes.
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
              <span>Fare Transparency</span>
              <strong>Official partner fare · ₹0 extra markup</strong>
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
            <Link href="/trip-planner" className="etn-csearch-cta">
              Book Now via Official Partners →
            </Link>
            <button type="button" className="etn-btn-sm" onClick={handlePreviewPay}>
              In-App UPI Availability
            </button>
          </div>

          {notice && <p className="etn-inline-notice">{notice}</p>}

          <div className="etn-honest-callout" style={{ marginTop: '1rem' }}>
            <strong>Partner Handoff Disclosure:</strong> EasyTrackNow is an independent travel
            discovery platform and does not collect payments or issue IRCTC/airline tickets
            directly. Clicking partner links redirects you to verified operators at ₹0 extra markup.{' '}
            <Link href="/disclosures" className="etn-section-link">
              Read Disclosures
            </Link>{' '}
            ·{' '}
            <Link href="/terms" className="etn-section-link">
              Terms
            </Link>
          </div>
        </section>

        <section className="etn-planner-card">
          <h2 className="etn-planner-card-title">Why Book with EasyTrackNow</h2>
          <p className="etn-section-sub">
            Simple, honest booking designed around travelers — never hidden charges.
          </p>
          <ul className="etn-readiness-list">
            {CHECKOUT_PROMISES.map((step) => (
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
