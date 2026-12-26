'use client';

import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';
import type MetroMapComponent from './MetroMap';

const DynamicMetroMap = dynamic(() => import('./MetroMap'), {
  ssr: false,
  loading: () => (
    <div className="etn-map-skeleton" aria-label="Loading interactive metro map">
      <span>Loading interactive metro map…</span>
    </div>
  ),
});

export function LazyMetroMap(props: ComponentProps<typeof MetroMapComponent>) {
  return <DynamicMetroMap {...props} />;
}
