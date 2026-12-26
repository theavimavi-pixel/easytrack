import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import Link from 'next/link';
import './globals.css';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileMenu } from './components/MobileMenu';
import { LanguageToggle } from './components/LanguageToggle';
import { HeaderNav, HeaderAccountLink } from './components/HeaderNav';
import { DeferredGlobalOverlays } from './components/DeferredGlobalOverlays';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#F5F5F5',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://easytracknow.in'),
  title: {
    default: 'EasyTrackNow — Plan, Book & Track. Anytime. Anywhere.',
    template: '%s | EasyTrackNow',
  },
  description:
    'Plan multi-day trips, search official Delhi Metro, Kochi Metro, Namo Bharat & City Bus routes, and book Flights, Trains, Hotels, and Vacations via verified partners.',
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://easytracknow.in',
    siteName: 'EasyTrackNow',
    title: 'EasyTrackNow — Plan, Book & Track. Anytime. Anywhere.',
    description:
      'Official Indian Metro & City Bus route planner plus verified partner booking for Flights, Trains, Hotels, and Vacations.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'EasyTrackNow — Plan, Book & Track. Anytime. Anywhere.',
    description:
      'Official Metro & City Bus routes + verified partner travel booking across India and worldwide.',
  },
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'EasyTrackNow',
    statusBarStyle: 'default',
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
    <html lang="en" className={inter.variable}>
      <body className="etn-next-body">
        <header className="etn-topbar">
          <div className="etn-topbar-inner">
            <Link href="/" className="etn-brand" aria-label="EasyTrackNow Home">
              <img
                src="/brand/logo-full.svg"
                alt="EasyTrackNow — Anytime, Anywhere"
                width={225}
                height={46}
                fetchPriority="high"
                decoding="async"
                className="etn-brand-logo"
              />
            </Link>
            <HeaderNav />
            <div className="etn-topbar-actions">
              <LanguageToggle />
              <HeaderAccountLink />
              <MobileMenu />
            </div>
          </div>
        </header>

        <main className="etn-main">{children}</main>

        <footer className="etn-footer">
          <div className="etn-footer-inner">
            <div className="etn-footer-col">
              <img
                src="/brand/logo-full.svg"
                alt="EasyTrackNow — Anytime, Anywhere"
                width={200}
                height={41}
                loading="lazy"
                decoding="async"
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
                <li><Link href="/checkout">Express Checkout</Link></li>
              </ul>
            </div>
            <div className="etn-footer-col">
              <h3 className="etn-footer-heading">Live Tracking &amp; Trust</h3>
              <ul className="etn-footer-links">
                <li><Link href="/metro">Metro Planner</Link></li>
                <li><Link href="/rail">Railways &amp; Trains</Link></li>
                <li><Link href="/live">Corridor Radar (Preview)</Link></li>
                <li><Link href="/account">Saved Trips &amp; Account</Link></li>
                <li><Link href="/status">System Health &amp; Status</Link></li>
                <li><Link href="/disclosures">Data &amp; Affiliate Disclosures</Link></li>
                <li><Link href="/privacy">Privacy Policy (DPDP)</Link></li>
                <li><Link href="/terms">Terms of Service</Link></li>
              </ul>
            </div>
          </div>
        </footer>

        <MobileBottomNav />
        <DeferredGlobalOverlays />
      </body>
    </html>
  );
}
