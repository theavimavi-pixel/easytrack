'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppLang } from './LanguageToggle';

const MOBILE_TABS = [
  { href: '/', label: 'Explore', hi: 'एक्सप्लोर', icon: 'explore' },
  { href: '/metro', label: 'Metro', hi: 'मेट्रो', icon: 'metro' },
  { href: '/rail', label: 'Trains', hi: 'ट्रेन', icon: 'rail' },
  { href: '/trip-planner', label: 'Plan', hi: 'प्लान', icon: 'plan' },
  { href: '/account', label: 'Account', hi: 'खाता', icon: 'account' },
] as const;

function TabIcon({ kind }: { kind: (typeof MOBILE_TABS)[number]['icon'] }) {
  switch (kind) {
    case 'explore':
      return (
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M15.5 8.5l-2 5.5-5 1.5 2-5.5 5-1.5z" strokeLinejoin="round" />
        </svg>
      );
    case 'metro':
      return (
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <rect x="6" y="3" width="12" height="14" rx="3" />
          <path d="M6 10h12M9 14h.01M15 14h.01M8 17l-2 4M16 17l2 4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'rail':
      return (
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <rect x="5" y="4" width="14" height="13" rx="2.5" />
          <path d="M5 11h14M9 14.5h.01M15 14.5h.01M8 17l-2.5 3.5M16 17l2.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'plan':
      return (
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" strokeLinejoin="round" />
          <path d="M9 4v14M15 6v14" />
        </svg>
      );
    case 'account':
      return (
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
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
