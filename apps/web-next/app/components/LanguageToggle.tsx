'use client';

import { useEffect, useState } from 'react';

export type AppLang = 'en' | 'hi';

export const LANG_STORAGE_KEY = 'etn_lang_v1';
export const LANG_EVENT = 'etn-lang-changed';

export function readStoredLang(): AppLang {
  if (typeof window === 'undefined') return 'en';
  try {
    const val = window.localStorage.getItem(LANG_STORAGE_KEY);
    return val === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export function setStoredLang(next: AppLang): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, next);
  } catch {
    // ignore storage errors
  }
  document.documentElement.lang = next;
  window.dispatchEvent(new CustomEvent<AppLang>(LANG_EVENT, { detail: next }));
}

export function useAppLang(): [AppLang, (next: AppLang) => void] {
  const [lang, setLang] = useState<AppLang>('en');

  useEffect(() => {
    const initial = readStoredLang();
    setLang(initial);
    document.documentElement.lang = initial;

    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<AppLang>).detail;
      setLang(detail === 'hi' ? 'hi' : 'en');
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === LANG_STORAGE_KEY) {
        setLang(e.newValue === 'hi' ? 'hi' : 'en');
      }
    };
    window.addEventListener(LANG_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LANG_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const update = (next: AppLang) => {
    setLang(next);
    setStoredLang(next);
  };

  return [lang, update];
}

export function LanguageToggle() {
  const [lang, setLang] = useAppLang();
  const nextLang: AppLang = lang === 'en' ? 'hi' : 'en';

  return (
    <button
      type="button"
      className="etn-lang-toggle"
      onClick={() => setLang(nextLang)}
      aria-label={lang === 'en' ? 'Switch language to Hindi' : 'Switch language to English'}
      title={lang === 'en' ? 'हिंदी में देखें' : 'Switch to English'}
    >
      <span className={lang === 'en' ? 'etn-lang-pill--active' : 'etn-lang-pill'}>EN</span>
      <span className="etn-lang-sep" aria-hidden="true">/</span>
      <span className={lang === 'hi' ? 'etn-lang-pill--active' : 'etn-lang-pill'}>हिं</span>
    </button>
  );
}
