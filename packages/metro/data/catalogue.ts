// Official Indian Metro & Rapid Rail Catalogue (verified operator GTFS Static feeds only).
import type { Network } from '../src/model.ts';
import type { FareTable } from '../src/fare.ts';
import { DELHI_NETWORK, DELHI_FARES } from './delhi.official.ts';
import { KOCHI_OFFICIAL_NETWORK, KOCHI_OFFICIAL_FARES } from './kochi.official.ts';
import { NCRTC_NETWORK, NCRTC_FARES } from './ncrtc.official.ts';

export const OFFICIAL_METRO_NETWORKS: readonly Network[] = [
  DELHI_NETWORK,
  KOCHI_OFFICIAL_NETWORK,
  NCRTC_NETWORK,
];

export const OFFICIAL_METRO_FARES: readonly FareTable[] = [
  DELHI_FARES,
  KOCHI_OFFICIAL_FARES,
  NCRTC_FARES,
].filter((f): f is FareTable => f !== null);

export const DEFAULT_METRO_NETWORK: Network = DELHI_NETWORK;

export function getOfficialMetroNetwork(id: string | undefined | null): Network | null {
  if (!id) return null;
  const key = id.trim().toLowerCase();
  return OFFICIAL_METRO_NETWORKS.find((n) => n.id.toLowerCase() === key) ?? null;
}

export interface MetroPopularCorridor {
  from: string;
  to: string;
  label: string;
}

export const POPULAR_CORRIDORS_BY_NETWORK: Record<string, readonly MetroPopularCorridor[]> = {
  delhi: [
    { from: '50', to: '8', label: 'Rajiv Chowk → Kashmere Gate' },
    { from: '50', to: '71', label: 'Rajiv Chowk → Huda City Centre' },
    { from: '49', to: '154', label: 'New Delhi → IGI Airport (T3)' },
    { from: '50', to: '238', label: 'Rajiv Chowk → Noida Electronic City' },
  ],
  kochi: [
    { from: 'ALVA', to: 'MGRD', label: 'Aluva → MG Road' },
    { from: 'ALVA', to: 'PETT', label: 'Aluva → Pettah' },
    { from: 'EDAP', to: 'VYTA', label: 'Edapally → Vyttila' },
  ],
  ncrtc: [
    { from: '89558A18', to: 'C2F18E17', label: 'Sahibabad → Modinagar North' },
  ],
};
