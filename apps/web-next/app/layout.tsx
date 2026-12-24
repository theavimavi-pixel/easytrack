import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'EasyTrackNow — Track Anything. Anytime. Anywhere.',
  description:
    'Plan routes and track Metro, Railways, Flights, Buses, and Cargo in real time — with honest live accuracy badges and zero dark patterns.',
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
              <Link href="/">Explore</Link>
              <Link href="/metro">Metro</Link>
              <Link href="/rail">Railways</Link>
              <Link href="/live">Live Map</Link>
              <Link href="/status">Status</Link>
            </nav>
            <Link href="/account" className="etn-header-account">
              My Account
            </Link>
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
                Track journeys across Metro, Railways, Flights, Buses, and Cargo — anytime,
                anywhere, with honest live accuracy and transparent pricing.
              </p>
            </div>
            <div className="etn-footer-col">
              <h3 className="etn-footer-heading">Explore</h3>
              <ul className="etn-footer-links">
                <li><Link href="/metro">Metro Planner</Link></li>
                <li><Link href="/rail">Railways &amp; Trains</Link></li>
                <li><Link href="/live">Live Corridor Map</Link></li>
                <li><Link href="/account">Saved Trips &amp; Alerts</Link></li>
              </ul>
            </div>
            <div className="etn-footer-col">
              <h3 className="etn-footer-heading">Trust &amp; Privacy</h3>
              <ul className="etn-footer-links">
                <li><Link href="/live">How Live Accuracy Works</Link></li>
                <li><Link href="/status">System &amp; Network Status</Link></li>
                <li><Link href="/account">Privacy &amp; Data Controls</Link></li>
              </ul>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
