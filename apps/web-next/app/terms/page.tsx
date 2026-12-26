import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description:
    'EasyTrackNow Terms of Service, independent metasearch status, Indian Railways non-affiliation notice, and acceptable use rules.',
};

export default function TermsOfServicePage() {
  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--status">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">LEGAL &amp; TERMS</span>
          <span className="etn-trust-badge etn-trust-badge--official">INDIA JURISDICTION</span>
        </div>
        <h1>Terms of Service</h1>
        <p className="etn-mode-banner-sub">
          Effective Date: December 26, 2026 · By accessing or using EasyTrackNow
          (https://easytracknow.in), you agree to these clear, plain-language terms.
        </p>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">
          1. Independent Discovery &amp; Route-Planning Platform
        </h2>
        <p style={{ lineHeight: 1.65 }}>
          EasyTrackNow is an independent multimodal travel planning, transit timetable, and
          metasearch discovery platform. We help travelers compare routes, view metro and city bus
          schedules, check live flight and train information, and navigate to verified third-party
          booking partners.
        </p>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">
          2. No Direct Ticket Issuance &amp; Statutory Non-Affiliation
        </h2>
        <p style={{ lineHeight: 1.65 }}>
          <strong>Important Notice (Railways Act Section 143 Compliance):</strong> EasyTrackNow is{' '}
          <strong>not affiliated with, endorsed by, or an authorized ticketing agent of</strong>{' '}
          Indian Railways, IRCTC, Delhi Metro Rail Corporation (DMRC), Kochi Metro (KMRL), Namma
          Metro (BMRCL), BEST, BMTC, or any airline or bus operator. EasyTrackNow does not procure,
          issue, or resell railway tickets or boarding passes. All bookings, payments, seat
          confirmations, cancellations, and refunds are completed directly on the official operator
          or verified third-party partner website and are governed exclusively by their terms.
        </p>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">3. Schedule, Fare &amp; Live Data Disclaimer</h2>
        <p style={{ lineHeight: 1.65 }}>
          Timetables (static GTFS), indicative fares, and third-party live rail or flight feeds are
          provided on an &ldquo;as is&rdquo; informational basis. Delays, platform changes, gate
          updates, and dynamic fares can change without notice. Always confirm final departure
          times, terminals, and fares directly with the airline, railway, or transit operator before
          traveling. Interactive previews on the{' '}
          <Link href="/live" className="etn-section-link">
            Corridor Radar
          </Link>{' '}
          are clearly labeled when simulated.
        </p>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">4. Acceptable Use &amp; Governing Law</h2>
        <ul className="etn-readiness-list">
          <li className="etn-readiness-item">
            <div className="etn-readiness-top">
              <strong>No Automated Scraping or Commercial Resale</strong>
            </div>
            <p>
              You may not use bots, scrapers, or automated scripts to bulk-extract schedules,
              bypass rate limits, or commercially resell upstream display-only transit data shown on
              EasyTrackNow.
            </p>
          </li>
          <li className="etn-readiness-item">
            <div className="etn-readiness-top">
              <strong>Governing Law &amp; Disputes</strong>
            </div>
            <p>
              These terms are governed by the laws of India. Any disputes arising from use of
              EasyTrackNow shall be subject to the exclusive jurisdiction of the competent courts in
              New Delhi, India. Questions? Contact{' '}
              <a href="mailto:ceo@easytracknow.com" className="etn-section-link">
                ceo@easytracknow.com
              </a>
              .
            </p>
          </li>
        </ul>
      </section>
    </div>
  );
}
