import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy (DPDP Act Compliant)',
  description:
    'EasyTrackNow Privacy Policy aligned with India’s Digital Personal Data Protection (DPDP) Act 2023 and DPDP Rules 2025.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--status">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">PRIVACY &amp; DATA PROTECTION</span>
          <span className="etn-trust-badge etn-trust-badge--official">DPDP ACT 2023 · RULES 2025</span>
        </div>
        <h1>Privacy Policy</h1>
        <p className="etn-mode-banner-sub">
          Effective Date: December 26, 2026 · Data Fiduciary: EasyTrackNow (India). Built on strict
          data minimization, zero third-party ad tracking, and full transparency.
        </p>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">1. What Data We Process &amp; Where It Lives</h2>
        <p className="etn-section-sub">
          We collect only the minimum information required to plan routes, check live schedules, and
          save your personal travel preferences.
        </p>
        <ul className="etn-readiness-list">
          <li className="etn-readiness-item">
            <div className="etn-readiness-top">
              <strong>On-Device Local Storage (Preview Account &amp; Saved Trips)</strong>
              <span className="etn-pill etn-pill--live">Stays on Your Device</span>
            </div>
            <p>
              Currently, your saved trips, pinned daily commutes, co-traveller preferences, and
              preview profile details are stored locally in your browser&apos;s{' '}
              <code>localStorage</code>. They are not sold or shared with ad networks. When Cloud
              Account Sync rolls out, you will receive an explicit opt-in consent prompt before any
              profile data is synced to encrypted servers in India.
            </p>
          </li>
          <li className="etn-readiness-item">
            <div className="etn-readiness-top">
              <strong>Route, Train &amp; Flight Lookup Queries</strong>
              <span className="etn-pill etn-pill--live">Server-Proxied</span>
            </div>
            <p>
              Search parameters (such as train numbers, airport codes, or station names) are proxied
              securely through our Cloudflare Workers and API backend to fetch live schedules. Basic
              network security logs (IP address, request path, timestamp) are processed transiently
              solely for DDoS mitigation, rate-limiting, and reliability.
            </p>
          </li>
          <li className="etn-readiness-item">
            <div className="etn-readiness-top">
              <strong>Optional Location Access (Nearest Bus / Metro)</strong>
              <span className="etn-pill etn-pill--gated">Permission-Only</span>
            </div>
            <p>
              Your device location is accessed only when you actively click a &ldquo;Nearest
              Stop&rdquo; feature and grant browser permission. Coordinates are used in real time to
              sort nearby stops and are never stored in background tracking logs.
            </p>
          </li>
        </ul>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">2. Purpose Limitation &amp; Third-Party Redirects</h2>
        <p className="etn-section-sub">
          EasyTrackNow does not sell your personal data, does not run behavioral ad-retargeting
          pixels, and does not collect payment card or UPI credentials directly.
        </p>
        <p style={{ marginTop: '0.75rem', lineHeight: 1.65 }}>
          When you click a partner booking link (for flights, trains, buses, hotels, or vacation
          packages), you are redirected to that verified third-party operator or booking partner.
          Any personal or payment information you submit on a partner&apos;s website is governed by
          that partner&apos;s own privacy policy. See our{' '}
          <Link href="/disclosures" className="etn-section-link">
            Data &amp; Partner Disclosures
          </Link>{' '}
          for full details.
        </p>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">
          3. Your Rights Under India&apos;s DPDP Act 2023 &amp; Rules 2025
        </h2>
        <ul className="etn-readiness-list">
          <li className="etn-readiness-item">
            <div className="etn-readiness-top">
              <strong>Right to Access &amp; Correction</strong>
            </div>
            <p>
              You can view or update your saved profile, co-travellers, and commutes anytime from
              your{' '}
              <Link href="/account" className="etn-section-link">
                Account Dashboard
              </Link>
              .
            </p>
          </li>
          <li className="etn-readiness-item">
            <div className="etn-readiness-top">
              <strong>Right to Erasure &amp; Consent Withdrawal</strong>
            </div>
            <p>
              You can clear all locally stored EasyTrackNow data instantly by signing out and
              clearing site storage in your browser, or by emailing our Grievance Officer for any
              server-side support inquiries.
            </p>
          </li>
          <li className="etn-readiness-item">
            <div className="etn-readiness-top">
              <strong>Grievance Redressal &amp; Contact</strong>
            </div>
            <p>
              <strong>Grievance Officer (India):</strong> Founder &amp; Data Protection Desk,
              EasyTrackNow · Email:{' '}
              <a href="mailto:privacy@easytracknow.in" className="etn-section-link">
                privacy@easytracknow.in
              </a>{' '}
              (CC:{' '}
              <a href="mailto:ceo@easytracknow.com" className="etn-section-link">
                ceo@easytracknow.com
              </a>
              ). We acknowledge privacy grievances within 7 business days and resolve them within
              the statutory 30-day window.
            </p>
          </li>
        </ul>
      </section>
    </div>
  );
}
