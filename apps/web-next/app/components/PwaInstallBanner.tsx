'use client';

import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'etn_pwa_banner_dismissed_v1';

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosTip, setIsIosTip] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [installedNotice, setInstalledNotice] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Ignore registration errors in restricted browsing modes.
      });
    }

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;

    try {
      if (window.sessionStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      // ignore storage restrictions
    }

    const ua = window.navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
    if (isIos && isSafari) {
      setIsIosTip(true);
      setDismissed(false);
    }

    function onBeforeInstallPrompt(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setDismissed(false);
    }

    function onAppInstalled() {
      setDeferredPrompt(null);
      setDismissed(true);
      setInstalledNotice(true);
      window.setTimeout(() => setInstalledNotice(false), 4000);
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  function handleDismiss() {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  }

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
      setDismissed(true);
    }
  }

  if (installedNotice) {
    return (
      <div className="etn-pwa-banner" role="status" aria-live="polite">
        <div className="etn-pwa-banner-body">
          <strong>EasyTrackNow Installed</strong>
          <span>Launch anytime from your home screen.</span>
        </div>
      </div>
    );
  }

  if (dismissed || (!deferredPrompt && !isIosTip)) return null;

  return (
    <aside className="etn-pwa-banner" aria-label="Install EasyTrackNow App">
      <img
        src="/icons/icon-192.png"
        alt="EasyTrackNow App Icon"
        width={44}
        height={44}
        className="etn-pwa-icon"
      />
      <div className="etn-pwa-banner-body">
        <strong>Install EasyTrackNow App</strong>
        {deferredPrompt ? (
          <span>Fast, full-screen travel &amp; live tracking app — Anytime, Anywhere.</span>
        ) : (
          <span>
            Tap <strong>Share</strong> and choose <strong>Add to Home Screen</strong> to install on iPhone.
          </span>
        )}
      </div>
      <div className="etn-pwa-actions">
        {deferredPrompt && (
          <button type="button" className="etn-pwa-install-btn" onClick={handleInstall}>
            Install App
          </button>
        )}
        <button
          type="button"
          className="etn-pwa-dismiss-btn"
          onClick={handleDismiss}
          aria-label="Dismiss install banner"
        >
          Not now
        </button>
      </div>
    </aside>
  );
}
