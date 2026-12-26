'use client';

import dynamic from 'next/dynamic';

const PwaInstallBanner = dynamic(
  () => import('./PwaInstallBanner').then((m) => m.PwaInstallBanner),
  { ssr: false },
);

const AuthModal = dynamic(
  () => import('./AuthModal').then((m) => m.AuthModal),
  { ssr: false },
);

const QuickJumpModal = dynamic(
  () => import('./QuickJumpModal').then((m) => m.QuickJumpModal),
  { ssr: false },
);

export function DeferredGlobalOverlays() {
  return (
    <>
      <PwaInstallBanner />
      <AuthModal />
      <QuickJumpModal />
    </>
  );
}
