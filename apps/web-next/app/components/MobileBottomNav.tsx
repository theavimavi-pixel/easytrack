'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppLang } from './LanguageToggle';

const MOBILE_TABS = [
  { href: '/', label: 'Explore', hi: 'एक्सप्लोर', icon: 'explore' },
  { href: '/trip-planner', label: 'Plan', hi: 'प्लान', icon: 'plan' },
  { href: '/hotels', label: 'Hotels', hi: 'होटल', icon: 'hotels' },
  { href: '/live', label: 'Live', hi: 'लाइव', icon: 'live' },
  { href: '/account', label: 'Account', hi: 'खाता', icon: 'account' },
] as const;

function TabIcon({ kind }: { kind: (typeof MOBILE_TABS)[number]['icon'] }) {
  switch (kind) {
    case 'explore':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M15.5 8.5l-2 5.5-5 1.5 2-5.5 5-1.5z" strokeLinejoin="round" />
        </svg>
      );
    case 'plan':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" strokeLinejoin="round" />
          <path d="M9 4v14M15 6v14" />
        </svg>
      );
    case 'hotels':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 20V7a1 1 0 011-1h7v14M11 10h9a1 1 0 011 1v9M2 20h20" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6.5 9.5h1.5M6.5 13h1.5M14.5 13.5h2" strokeLinecap="round" />
        </svg>
      );
    case 'live':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M12 21s7-5.4 7-11a7 7 0 10-14 0c0 5.6 7 11 7 11z" strokeLinejoin="round" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
      );
    case 'account':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
        </svg>
      );
  }
}

export function MobileBottomNav() {
  const pathname = usePathname() || '/';
  const [lang] = useAppLang();

  return (
    <nav className="etn-mobile-nav" aria-label="Mobile navigation">
      {MOBILE_TABS.map((tab) => {
        const isActive =
          tab.href === '/' ? pathname === '/' : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`etn-mobile-nav-item ${isActive ? 'etn-mobile-nav-item--active' : ''}`}
            aria-current={isActive ? 'page' : undefined}
          >
            <TabIcon kind={tab.icon} />
            <span>{lang === 'hi' ? tab.hi : tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
