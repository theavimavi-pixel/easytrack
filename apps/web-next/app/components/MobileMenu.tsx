'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const DRAWER_LINKS = [
  { href: '/', label: 'Explore', icon: '🧭' },
  { href: '/trip-planner', label: 'Trip Planner', icon: '🗺️' },
  { href: '/flights', label: 'Flights', icon: '✈️' },
  { href: '/rail', label: 'Trains', icon: '🚆' },
  { href: '/buses', label: 'Buses', icon: '🚌' },
  { href: '/metro', label: 'Metro', icon: '🚇' },
  { href: '/hotels', label: 'Hotels', icon: '🏨' },
  { href: '/vacations', label: 'Vacations', icon: '🌴' },
  { href: '/live', label: 'Live Map', icon: '📍' },
  { href: '/account', label: 'My Account', icon: '👤' },
] as const;

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname() || '/';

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
                <span className="etn-mmenu-title">All Services</span>
                <button
                  type="button"
                  className="etn-mmenu-close"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                >
                  Done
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
                        {item.icon}
                      </span>
                      <strong>{item.label}</strong>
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
