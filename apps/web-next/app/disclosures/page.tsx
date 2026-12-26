import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Data Provenance & Affiliate Disclosures',
  description:
    'Full transparency on EasyTrackNow live APIs, static GTFS timetables, simulated corridor previews, and affiliate partner links.',
};

const DATA_SOURCES = [
  {
    surface: 'Global & India Flights (/flights)',
    source: 'AirLabs v9 + Travelpayouts v3',
    type: 'Live API + Indicative Fares',
    badgeClass: 'etn-trust-badge--official',
    notes:
      'Live airborne ADS-B positions, airport departures/arrivals, 30m+ delay boards, and cached indicative INR fares.',
  },
  {
    surface: 'Indian Railways (/rail)',
    source: 'RailRadar API',
    type: 'Third-Party Live Feed',
    badgeClass: 'etn-trust-badge--crowd',
    notes:
      'Informational train running status, station boards, and schedules. EasyTrackNow does not sell or issue IRCTC tickets.',
  },
  {
    surface: 'Metro & City Buses (/metro, /buses)',
    source: 'Published GTFS & Operator Catalogues',
    type: 'Static Scheduled Data',
    badgeClass: 'etn-trust-badge--scheduled',
    notes:
      'Verified station graphs, interchanges, and bus route lists across Indian cities. No fabricated live bus GPS.',
  },
  {
    surface: 'Corridor Radar (/live)',
    source: 'Client-Side Telemetry Simulator',
    type: 'Simulated Demo Preview',
    badgeClass: 'etn-trust-badge--predicted',
    notes:
      'Interactive demonstration of our multi-modal corridor UI and >120s offline auto-hide safety rule while direct municipal GTFS-RT feeds are onboarded.',
  },
] as const;

export default function DisclosuresPage() {
  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--status">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">SIGNAL HONESTY &amp; DISCLOSURES</span>
          <span className="etn-trust-badge etn-trust-badge--official">100% TRANSPARENT</span>
        </div>
        <h1>Data Provenance &amp; Affiliate Disclosures</h1>
        <p className="etn-mode-banner-sub">
          Trust is our core product. Here is the exact truth about where every signal, schedule,
          and booking link on EasyTrackNow comes from.
        </p>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">1. Live vs. Static vs. Simulated Data Matrix</h2>
        <p className="etn-section-sub">
          We never disguise a static timetable or demo simulation as live vehicle GPS.
        </p>
        <div className="etn-table-wrap">
          <table className="etn-status-table">
            <thead>
              <tr>
                <th>Feature Surface</th>
                <th>Upstream Source</th>
                <th>Data Category</th>
                <th>Scope &amp; Limitations</th>
              </tr>
            </thead>
            <tbody>
              {DATA_SOURCES.map((row) => (
                <tr key={row.surface}>
                  <td>
                    <strong>{row.surface}</strong>
                  </td>
                  <td>{row.source}</td>
                  <td>
                    <span className={`etn-trust-badge ${row.badgeClass}`}>{row.type}</span>
                  </td>
                  <td>{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="etn-planner-card">
        <h2 className="etn-planner-card-title">2. Affiliate &amp; Partner Commission Disclosure</h2>
        <p style={{ lineHeight: 1.65 }}>
          EasyTrackNow is free to use for travelers. When you click outbound booking buttons for
          flights, buses, hotels, or vacation packages, you are redirected to verified partner
          platforms. EasyTrackNow may receive an affiliate referral commission from those partners
          if you complete a booking — at <strong>₹0 extra markup or convenience fee</strong> to you.
          Partner relationships never alter our official metro/bus route calculations or live train
          and flight delay status.
        </p>
        <div className="etn-honest-callout" style={{ marginTop: '1rem' }}>
          <strong>Need more details?</strong> Review our{' '}
          <Link href="/privacy" className="etn-section-link">
            Privacy Policy
          </Link>
          ,{' '}
          <Link href="/terms" className="etn-section-link">
            Terms of Service
          </Link>
          , or live{' '}
          <Link href="/status" className="etn-section-link">
            System Health &amp; Provider Status
          </Link>
          .
        </div>
      </section>
    </div>
  );
}
