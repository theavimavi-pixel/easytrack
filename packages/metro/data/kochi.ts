// Kochi Metro Line 1 (Blue Line). DEV SEED: station order, coordinates and segment distances come from a Wikipedia table
// (secondary source, CC BY-SA 4.0). Fares are an UNVERIFIED slab table. Replace both with KMRL's official data before production.
import type { Network, Station } from '../src/model.ts';
import type { FareTable } from '../src/fare.ts';

const S = (id: string, name: string, lat: number | null, lon: number | null, aliases?: string[]): Station =>
  aliases ? { id, name, lat, lon, aliases } : { id, name, lat, lon };

const stations: Station[] = [
  S('aluva', 'Aluva', 10.1098, 76.3496),
  S('pulinchodu', 'Pulinchodu', 10.09512, 76.346661),
  S('companypady', 'Companypady', 10.087293, 76.34284),
  S('ambattukavu', 'Ambattukavu', 10.079372, 76.339004),
  S('muttom', 'Muttom', 10.0727, 76.3337),
  S('kalamassery', 'Kalamassery', 10.0584, 76.321926),
  S('cochin-university', 'Cochin University', 10.046879, 76.318377),
  S('pathadipalam', 'Pathadipalam', 10.035948, 76.314371),
  S('edapally', 'Edapally', 10.0266556, 76.3092583),
  S('changampuzha-park', 'Changampuzha Park', 10.0151778, 76.3022944),
  S('palarivattom', 'Palarivattom', 10.0089639, 76.30385),
  S('jln-stadium', 'J. L. N. Stadium', 10.0005167, 76.2990028),
  S('kaloor', 'Kaloor', 9.9946167, 76.2916028),
  S('town-hall', 'Town Hall', 9.991222, 76.288028, ['Lissie']),
  S('mg-road', 'M. G. Road', 9.9840667, 76.28205),
  S('maharajas-college', "Maharaja's College", 9.9734278, 76.2849889),
  S('ernakulam-south', 'Ernakulam South', 9.9677556, 76.2912778),
  S('kadavanthra', 'Kadavanthra', 9.9665889, 76.2982583),
  S('elamkulam', 'Elamkulam', 9.967075, 76.308364),
  S('vyttila', 'Vyttila', 9.967477, 76.320426),
  S('thaikoodam', 'Thaikoodam', 9.96008, 76.323708),
  S('pettah', 'Pettah', 9.951161, 76.331004),
  S('vadakkekotta', 'Vadakkekotta', null, null),
  S('sn-junction', 'SN Junction', null, null),
  S('thrippunithura-terminal', 'Thrippunithura Terminal', null, null, ['Tripunithura Terminal']),
];

export const KOCHI: Network = {
  id: 'kochi',
  name: 'Kochi Metro',
  operator: 'Kochi Metro Rail Limited (KMRL)',
  stations,
  lines: [{
    id: 'blue', name: 'Blue Line', colour: '#1f5fbf',
    stationIds: stations.map((s) => s.id),
    // km from the previous station; the last three stations have no published distance in the source table
    segmentKm: [1.729, 0.969, 0.984, 0.937, 2.052, 1.379, 1.247, 1.393, 1.3, 1.008, 1.121, 1.033, 0.473, 1.203, 1.173, 0.856, 1.185, 1.155, 1.439, 1.024, 1.183, null, null, null],
  }],
  source: {
    sourceUrl: 'https://en.wikipedia.org/wiki/List_of_Kochi_Metro_stations',
    retrievedOn: '2026-12-13',
    licence: 'CC BY-SA 4.0 (Wikipedia). DEV SEED ONLY: replace with the operator open-data feed (attribution required) before production.',
    note: 'Fetch tool returned a stored copy dated 2026-11-30. Town Hall was formerly Lissie. First/last train times conflict between sources, so timings are not included.',
  },
  verification: { stations: 'secondary', fares: 'unverified', timings: 'unverified' },
};

export const KOCHI_FARES: FareTable = {
  id: 'kochi-line1-slabs',
  networkId: 'kochi',
  effectiveFrom: '2017-06-19',
  effectiveTo: null,
  status: 'unverified',
  source: {
    sourceUrl: 'https://themetrorailguy.com/kochi-metro-fare-chart-ticket-prices/',
    retrievedOn: '2026-12-13',
    licence: 'Third-party summary, not an official source',
    note: "KMRL's own page (https://kochimetro.org/fare-chart) lists exit and overstay rules, but its fare matrix did not load when fetched. Slab edges come from secondary sources. effectiveFrom is the line opening date used as a placeholder; real tariff revision dates are unknown. KNOWN TO BE WRONG at the 2 km edge: a third-party copy of the official chart prices Pulinchodu-Ambattukavu (1.953 km) and Companypady-Muttom (1.921 km) at 20, the slab model says 10. Do not use; import the official GTFS instead.",
  },
  rule: { kind: 'distance_slabs', slabs: [{ upToKm: 2, fare: 10 }, { upToKm: 5, fare: 20 }, { upToKm: 10, fare: 30 }, { upToKm: 15, fare: 40 }, { upToKm: 20, fare: 50 }, { upToKm: 25, fare: 60 }] },
};
