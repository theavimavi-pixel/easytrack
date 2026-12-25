'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppLang } from './LanguageToggle';

const NAV_ITEMS = [
  { href: '/', en: 'Explore', hi: 'एक्सप्लोर' },
  { href: '/trip-planner', en: 'Trip Planner', hi: 'ट्रिप प्लानर' },
  { href: '/hotels', en: 'Hotels', hi: 'होटल' },
  { href: '/vacations', en: 'Vacations', hi: 'वेकेशन' },
  { href: '/metro', en: 'Metro', hi: 'मेट्रो' },
  { href: '/rail', en: 'Trains', hi: 'ट्रेन' },
  { href: '/live', en: 'Live Map', hi: 'लाइव मैप' },
] as const;

export function HeaderNav() {
  const [lang] = useAppLang();
  const pathname = usePathname() || '/';

  return (
    <nav className="etn-topnav" aria-label="Main">
      {NAV_ITEMS.map((item) => {
        const isActive =
          item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={isActive ? 'etn-topnav-active' : undefined}
            aria-current={isActive ? 'page' : undefined}
          >
            {lang === 'hi' ? item.hi : item.en}
          </Link>
        );
      })}
    </nav>
  );
}

export function HeaderAccountLink() {
  const [lang] = useAppLang();
  return (
    <Link href="/account" className="etn-header-account">
      {lang === 'hi' ? 'मेरा खाता' : 'My Account'}
    </Link>
  );
}
