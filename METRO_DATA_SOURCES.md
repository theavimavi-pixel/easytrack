# Metro data sources: status per city (checked 24 December 2026)
[P] = operator or authority page, [S] = secondary source, [U] = not verified. Nothing here is a licence opinion; read each operator's terms.

## How official data gets in
1. Download the operator's GTFS-static zip and unzip it.
2. `node scripts/import-gtfs.ts <dir> --id <id> --name "<name>" --operator "<operator>" --url <page> --licence "<attribution text>" --retrieved <YYYY-MM-DD> --official --distance-unit km`
3. Read the warnings, import the generated file in `packages/metro/data/catalogue` and commit it.
The importer refuses bad data, needs a stated distance unit, builds fares only from an INR station-pair table, marks fares and timings official only for `--official` feeds, and a feed only vouches for its own validity dates.

## Cities
- **Kochi.** KMRL publishes GTFS-static (routes, schedules, fares) on `corporate.kochimetro.org/open-data` [P]. Official Terms of Use (`kochimetro.org/opendata/TermsOfUse.pdf`) [P] grant a free, non-exclusive worldwide licence for commercial and non-commercial applications (reproduce, store, display, transmit, redistribute) with required attribution `"Contains data provided by Kochi Metro Rail Limited"`, no implied endorsement, and no guarantee of updates. A Transitland archive covered 2024-08-12 to 2025-12-31 [S], so download the current zip from KMRL before importing.
- **Bengaluru.** BMRCL and BMTC opened GTFS on the DULT website in 2024 [S]; lines opened since then (for example the Pink Line) may be missing [U]. An unofficial community GTFS (June 2026) exists, built from OpenStreetMap and published timetable images with approximate times [S]; not official, licence unchecked. Waiting for Founder to upload the official DULT zip.
- **Chennai.** CMRL publishes an official station-to-station fare table (standard + 20% discounted fare) on `chennaimetrorail.org/cmrl-fare-table/` [P], last updated **09 October 2026**. Single-journey fares range from INR 10 to INR 50 [S]. No official CMRL-published GTFS-static zip was found on `chennaimetrorail.org` [U]. A community-repackaged CUMTA-derived GTFS exists on GitHub (`ungalsoththu/ChennaiGTFS`) [S], but its calendar is stale (2021 — structural only) and it is not an official operator feed. Do not invent station-pair fares; download/export the official CMRL table directly before importing.
- **Hyderabad.** GTFS available on request from the operator [S from Phase 0]; not yet requested.
- **Delhi.** DMRC partnered with IIIT-Delhi on Open Transit Data (OTD) via **Delhi Transport Stack** (`delhi.transportstack.in`) [P] (announced in DMRC press release on `delhimetrorail.com`, 10 Aug 2023 [P]). Mobility Database (`mobilitydatabase.org/feeds/gtfs/mdb-3668`) [S] catalogues an official DMRC static GTFS feed (`dmrc_static_gtfs_v1.zip`) served from Delhi Transport Stack with an accompanying licence document. **Caveat:** its catalogued service date range is `2019-01-01` to `2025-12-31` (fetched 2026-11-23) [S], which is expired in 2026. Under ADR-014, importing an expired feed will trigger the "out of date" notice and withhold fares until DMRC publishes a current feed; verify the licence document before commercial use.

## Known data errors we found
- The unverified Kochi slab table disagrees with a third-party copy of the official chart at the 2 km edge (see `packages/metro/data/kochi.ts` and its test). Fares stay withheld until replaced by official KMRL GTFS data.
