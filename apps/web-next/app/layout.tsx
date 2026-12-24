import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'EasyTrackNow — Track Anything. Anytime. Anywhere.',
  description:
    'Global multimodal transport & live tracking platform across Metro, Railways, Flights, Buses, and Logistics — where every position and arrival time carries an honest Trust Contract label.',
  icons: {
    icon: '/favicon.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="etn-next-body">
        <header className="etn-topbar">
          <div className="etn-topbar-inner">
            <Link href="/" className="etn-brand" aria-label="EasyTrackNow Home">
              <img
                src="/brand/logo-dark.svg"
                alt="EasyTrackNow — Anytime, Anywhere"
                width={188}
                height={40}
                className="etn-brand-logo"
              />
            </Link>
            <nav className="etn-topnav" aria-label="Main">
              <Link href="/">Dashboard</Link>
              <Link href="/metro">Metro</Link>
              <Link href="/rail">Railways</Link>
              <Link href="/live">Live Map</Link>
              <Link href="/status">Status</Link>
              <Link href="/account">Account</Link>
            </nav>
          </div>
        </header>

        <main className="etn-main">{children}</main>

        <footer className="etn-footer">
          <div className="etn-footer-inner">
            <div className="etn-footer-col">
              <img
                src="/brand/logo-dark.svg"
                alt="EasyTrackNow — Anytime, Anywhere"
                width={176}
                height={38}
                className="etn-footer-logo"
              />
              <p className="etn-footer-copy">
                Honest multimodal tracking across Metro, Railways, Flights, Buses, and Logistics.
                Every live coordinate and arrival estimate proves its source and freshness.
              </p>
            </div>
            <div className="etn-footer-col">
              <h3 className="etn-footer-heading">Platform</h3>
              <ul className="etn-footer-links">
                <li><Link href="/metro">Metro Journey Planner</Link></li>
                <li><Link href="/rail">Railways Search</Link></li>
                <li><Link href="/live">Live Trust Tracker</Link></li>
                <li><Link href="/status">Provider Health &amp; Quotas</Link></li>
              </ul>
            </div>
            <div className="etn-footer-col">
              <h3 className="etn-footer-heading">Zero Dark Patterns</h3>
              <p className="etn-footer-copy">
                No pop-up ads, no fake urgency timers, no pre-ticked add-ons, and no background
                location tracking. Personal preferences stay on your device by default (DPDP compliant).
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
