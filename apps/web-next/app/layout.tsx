import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'EasyTrackNow — India Mobility Intelligence',
  description: 'Metro, railways, flights, buses and logistics where every position or time shows how far it can be trusted.',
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
                alt="EasyTrackNow — India Mobility Intelligence"
                width={176}
                height={40}
                className="etn-brand-logo"
              />
            </Link>
            <nav className="etn-topnav" aria-label="Main">
              <Link href="/">Dashboard</Link>
              <Link href="/metro">Metro</Link>
              <Link href="/rail">Railways</Link>
              <Link href="/live">Live Demo</Link>
              <Link href="/status">Status</Link>
              <Link href="/account">Account</Link>
            </nav>
          </div>
        </header>
        <main className="etn-main">{children}</main>
      </body>
    </html>
  );
}
