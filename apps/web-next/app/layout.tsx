import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'EasyTrackNow — India Mobility Intelligence',
  description: 'Metro, railways, flights, buses and logistics where every position or time shows how far it can be trusted.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="etn-next-body">
        <header className="etn-topbar">
          <div className="etn-topbar-inner">
            <Link href="/" className="etn-brand">
              <span className="etn-brand-dot" aria-hidden="true" />
              <span>EasyTrackNow</span>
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
