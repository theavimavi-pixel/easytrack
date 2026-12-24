import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './globals.css';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileMenu } from './components/MobileMenu';

export const viewport: Viewport = {
  themeColor: '#0f172a',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'EasyTrackNow — Plan, Book & Track. Anytime. Anywhere.',
  description:
    'Plan multi-day trips, book Flights, Trains, Buses, Metro, Hotels, and Vacations via verified partners, and track live journeys with honest accuracy badges.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'EasyTrackNow',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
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
              <Link href="/trip-planner">Trip Planner</Link>
              <Link href="/hotels">Hotels</Link>
              <Link href="/vacations">Vacations</Link>
              <Link href="/metro">Metro</Link>
              <Link href="/rail">Trains</Link>
              <Link href="/live">Live Map</Link>
            </nav>
            <div className="etn-topbar-actions">
              <Link href="/account" className="etn-header-account">
                My Account
              </Link>
              <MobileMenu />
            </div>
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
                Plan trips, book across Flights, Trains, Buses, Metro, Hotels, and Vacations, and
                track live arrivals — anytime, anywhere, with complete transparency.
              </p>
            </div>
            <div className="etn-footer-col">
              <h3 className="etn-footer-heading">Plan &amp; Book</h3>
              <ul className="etn-footer-links">
                <li><Link href="/trip-planner">Trip Planner &amp; Booking Hub</Link></li>
                <li><Link href="/flights">Global Flights</Link></li>
                <li><Link href="/buses">Intercity &amp; City Buses</Link></li>
                <li><Link href="/hotels">Hotels &amp; Stays</Link></li>
                <li><Link href="/vacations">Vacation Packages</Link></li>
                <li><Link href="/checkout">Direct Checkout (Phase 2)</Link></li>
              </ul>
            </div>
            <div className="etn-footer-col">
              <h3 className="etn-footer-heading">Live Tracking &amp; Trust</h3>
              <ul className="etn-footer-links">
                <li><Link href="/metro">Metro Planner</Link></li>
                <li><Link href="/rail">Railways &amp; Trains</Link></li>
                <li><Link href="/live">Live Corridor Map</Link></li>
                <li><Link href="/account">Saved Trips &amp; Privacy</Link></li>
              </ul>
            </div>
          </div>
        </footer>

        <MobileBottomNav />
        <PwaInstallBanner />
      </body>
    </html>
  );
}
