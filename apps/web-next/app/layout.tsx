import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'EasyTrackNow — Honest Transport Information for India',
  description: 'Metro, railways, flights, buses and logistics where every position or time shows how far it can be trusted.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="etn-header" style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid var(--border, #d6d9e0)' }}>
          <nav style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <Link href="/" style={{ fontWeight: 700, textDecoration: 'none', color: 'inherit' }}>
              EasyTrackNow
            </Link>
            <Link href="/metro">Metro</Link>
            <Link href="/rail">Rail</Link>
            <Link href="/live">Live</Link>
            <Link href="/status">Status</Link>
            <Link href="/account">Account</Link>
          </nav>
        </header>
        <main style={{ maxWidth: '1040px', margin: '0 auto', padding: '1.25rem' }}>{children}</main>
      </body>
    </html>
  );
}
