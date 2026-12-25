'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppLang } from './LanguageToggle';

const DRAWER_LINKS = [
  { href: '/', label: 'Explore', hi: 'एक्सप्लोर', icon: 'explore' },
  { href: '/trip-planner', label: 'Trip Planner', hi: 'ट्रिप प्लानर', icon: 'planner' },
  { href: '/flights', label: 'Flights', hi: 'फ्लाइट्स', icon: 'flights' },
  { href: '/rail', label: 'Trains', hi: 'ट्रेन', icon: 'trains' },
  { href: '/buses', label: 'Buses', hi: 'बसें', icon: 'buses' },
  { href: '/metro', label: 'Metro', hi: 'मेट्रो', icon: 'metro' },
  { href: '/hotels', label: 'Hotels', hi: 'होटल', icon: 'hotels' },
  { href: '/vacations', label: 'Vacations', hi: 'वेकेशन', icon: 'vacations' },
  { href: '/live', label: 'Live Map', hi: 'लाइव मैप', icon: 'live' },
  { href: '/account', label: 'My Account', hi: 'मेरा खाता', icon: 'account' },
] as const;

function DrawerIcon({ kind }: { kind: (typeof DRAWER_LINKS)[number]['icon'] }) {
  switch (kind) {
    case 'explore':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M15.5 8.5l-2 5.5-5 1.5 2-5.5 5-1.5z" strokeLinejoin="round" />
        </svg>
      );
    case 'planner':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" strokeLinejoin="round" />
          <path d="M9 4v14M15 6v14" />
        </svg>
      );
    case 'flights':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
        </svg>
      );
    case 'trains':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="5" y="3" width="14" height="14" rx="3" />
          <path d="M5 11h14M9 17l-2 4M15 17l2 4M9 14h.01M15 14h.01" />
        </svg>
      );
    case 'buses':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="4" width="16" height="13" rx="2.5" />
          <path d="M4 11h16M7 17v3M17 17v3M8 14h.01M16 14h.01" />
        </svg>
      );
    case 'metro':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="5" y="4" width="14" height="13" rx="4" />
          <path d="M5 11h14M9 20l2-3M15 20l-2-3M9 14h.01M15 14h.01" />
        </svg>
      );
    case 'hotels':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 20V7a1 1 0 011-1h7v14M11 10h9a1 1 0 011 1v9M2 20h20" />
          <path d="M6.5 9.5h1.5M6.5 13h1.5M14.5 13.5h2" />
        </svg>
      );
    case 'vacations':
      return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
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

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname() || '/';
  const [lang] = useAppLang();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const drawer =
    open && mounted
      ? createPortal(
          <div
            className="etn-mmenu-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div
              id="etn-mobile-drawer"
              className="etn-mmenu-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="EasyTrackNow menu"
            >
              <div className="etn-mmenu-head">
                <span className="etn-mmenu-title">{lang === 'hi' ? 'सभी सेवाएं' : 'All Services'}</span>
                <button
                  type="button"
                  className="etn-mmenu-close"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                >
                  {lang === 'hi' ? 'बंद करें' : 'Done'}
                </button>
              </div>
              <div className="etn-mmenu-grid">
                {DRAWER_LINKS.map((item) => {
                  const isActive =
                    item.href === '/'
                      ? pathname === '/'
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`etn-mmenu-tile ${isActive ? 'etn-mmenu-tile--active' : ''}`}
                      onClick={() => setOpen(false)}
                    >
                      <span className="etn-mmenu-icon" aria-hidden="true">
                        <DrawerIcon kind={item.icon} />
                      </span>
                      <strong>{lang === 'hi' ? item.hi : item.label}</strong>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="etn-mmenu-wrap">
      <button
        type="button"
        className="etn-mmenu-trigger"
        aria-expanded={open}
        aria-controls="etn-mobile-drawer"
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? (
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            aria-hidden="true"
          >
            <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
          </svg>
        )}
      </button>
      {drawer}
    </div>
  );
}