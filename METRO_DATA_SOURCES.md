# Metro data sources: status per city (checked 14 December 2026)
[P] = operator or authority page, [S] = secondary source, [U] = not verified. Nothing here is a licence opinion; read each operator's terms.

## How official data gets in
1. Download the operator's GTFS-static zip and unzip it.
2. `node scripts/import-gtfs.ts <dir> --id <id> --name "<name>" --operator "<operator>" --url <page> --licence "<attribution text>" --retrieved <YYYY-MM-DD> --official --distance-unit km`
3. Read the warnings, import the generated file in `packages/metro/data/catalogue` and commit it.
The importer refuses bad data, needs a stated distance unit, builds fares only from an INR station-pair table, marks fares and timings official only for `--official` feeds, and a feed only vouches for its own validity dates.

## Cities
- **Kochi.** KMRL publishes GTFS-static (routes, schedules, fares) at https://kochimetro.org/open-data [P]. Terms: attribution "Contains data provided by Kochi Metro Rail Limited"; KMRL keeps all rights and does not guarantee updates [P]. A Transitland record lists derived products as allowed [S]. The newest version Transitland archived covers service 2024-08-12 to 2025-12-31, fetched 2025-03-13 [S], so it may be stale: download the current zip. KMRL's own fare-chart page did not show its matrix when fetched [P].
- **Bengaluru.** BMRCL and BMTC opened GTFS on the DULT website in 2024 [S]; lines opened since then (for example the Pink Line) may be missing [U]. An unofficial community GTFS (June 2026) exists, built from OpenStreetMap and published timetable images with approximate times [S]; not official, licence unchecked.
- **Chennai.** CMRL publishes a station-pair fare table on its site (older chart PDFs exist) [S]; no GTFS found [U]. Phase II sections opened or are opening in 2026, so any table needs a current copy.
- **Hyderabad.** GTFS available on request from the operator [S from Phase 0]; not yet requested.
- **Delhi.** No official DMRC GTFS verified [U]. Delhi Open Transit Data covers buses.

## Known data errors we found
- The unverified Kochi slab table disagrees with a third-party copy of the official chart at the 2 km edge (see `packages/metro/data/kochi.ts` and its test). Fares stay withheld.
