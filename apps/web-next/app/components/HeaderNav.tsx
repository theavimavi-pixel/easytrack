'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppLang } from './LanguageToggle';
import {
  AUTH_CHANGE_EVENT,
  getCurrentUser,
  logoutUser,
  openAuthModal,
  type EasyUserProfile,
} from './auth-store';
import { openQuickJump } from './QuickJumpModal';

const NAV_ITEMS = [
  { href: '/', en: 'Explore', hi: 'एक्सप्लोर' },
  { href: '/trip-planner', en: 'Trip Planner', hi: 'ट्रिप प्लानर' },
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
  const [user, setUser] = useState<EasyUserProfile | null>(null);

  useEffect(() => {
    setUser(getCurrentUser());
    const sync = () => setUser(getCurrentUser());
    window.addEventListener(AUTH_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const quickSearchBtn = (
    <button
      type="button"
      className="etn-header-search-btn"
      onClick={() => openQuickJump()}
      title="Quick Search (Ctrl+K)"
      aria-label="Quick Search"
    >
      <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <circle cx="9" cy="9" r="5.8" />
        <path d="M13.5 13.5L17.2 17.2" strokeLinecap="round" />
      </svg>
      <span className="etn-header-search-kbd">Ctrl K</span>
    </button>
  );

  if (!user) {
    return (
      <div className="etn-header-auth-wrap">
        {quickSearchBtn}
        <button
          type="button"
          className="etn-header-account"
          onClick={() => openAuthModal('login')}
        >
          {lang === 'hi' ? 'लॉगिन / साइनअप' : 'Sign In'}
        </button>
      </div>
    );
  }

  const firstName = user.name.split(' ')[0] || 'Account';
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="etn-header-auth-wrap">
      {quickSearchBtn}
      <Link href="/account" className="etn-header-account etn-header-account--signed">
        <span className="etn-avatar-mini" aria-hidden="true">
          {initials || 'ET'}
        </span>
        <span>{firstName}</span>
      </Link>
      <button
        type="button"
        className="etn-header-logout"
        onClick={() => logoutUser()}
        title="Sign out"
      >
        {lang === 'hi' ? 'लॉगआउट' : 'Logout'}
      </button>
    </div>
  );
}
