'use client';

import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';
import type { RailRouteMap as RailRouteMapComponent } from './RailRouteMap';

const DynamicRailRouteMap = dynamic(
  () => import('./RailRouteMap').then((m) => m.RailRouteMap),
  {
    ssr: false,
    loading: () => (
      <div className="etn-map-skeleton" aria-label="Loading live rail route map">
        <span>Loading route map…</span>
      </div>
    ),
  },
);

export function LazyRailRouteMap(props: ComponentProps<typeof RailRouteMapComponent>) {
  return <DynamicRailRouteMap {...props} />;
}
