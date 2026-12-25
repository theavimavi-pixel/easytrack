# Official Metro & Bus GTFS Data Sources (Updated 25 December 2026)

Every transit network served in EasyTrackNow production comes **exclusively from official operator or government authority GTFS Static feeds**. Community/scraped feeds are not bundled in production.

## Active Official GTFS Integrations (Imported & Validated)

1. **Delhi Metro (DMRC)** — `packages/metro/data/delhi.official.ts`
   - **Coverage**: 262 stations across 14 canonical bidirectional corridors (Red, Yellow, Blue Main & Vaishali, Green Inderlok & Kirti Nagar, Violet, Pink, Magenta, Grey, Airport Express, Rapid Metro Gurugram, Aqua Line Noida).
   - **Official Source**: Delhi Transport Stack (`https://delhi.transportstack.in/data-services/datadetails/2`, `dmrc_static_gtfs_v1.zip`, Mobility Database `mdb-3668`).
   - **Licence**: Delhi Transport Stack License Agreement v1.0 (DMRC / GNCTD / IIIT-Delhi Open Transit Data).
   - **Retrieved**: 2026-12-25. Fares remain withheld until DMRC publishes an official fare matrix.

2. **Kochi Metro (KMRL)** — `packages/metro/data/kochi.official.ts`
   - **Coverage**: 25 stations on Line 1 (Aluva – Thrippunithura) + official INR station-pair Fare Matrix.
   - **Official Source**: Kochi Metro Rail Limited Open Data (`https://corporate.kochimetro.org/open-data`, `https://kochimetro.org/opendata/KMRLOpenData.zip`).
   - **Licence**: Contains data provided by Kochi Metro Rail Limited (KMRL Open Data Terms of Use).
   - **Retrieved**: 2026-12-25.

3. **Namo Bharat Rapid Rail (NCRTC — Delhi–Ghaziabad–Meerut RRTS)** — `packages/metro/data/ncrtc.official.ts`
   - **Coverage**: 7 active RRTS corridor stations (Sahibabad ↔ Modinagar North), feed valid `2024-01-01` to `2029-01-01`.
   - **Official Source**: Delhi Transport Stack (`https://delhi.transportstack.in/data-services`, `ncrtc_static_gtfs_v1.zip`, Mobility Database `mdb-3665`).
   - **Licence**: Delhi Transport Stack License Agreement v1.0 (NCRTC / GNCTD / IIIT-Delhi Open Transit Data).
   - **Retrieved**: 2026-12-25.

4. **Delhi Buses (DTC & DIMTS Cluster)** — `packages/buses/data/official-buses.ts`
   - **Coverage**: 1,997 deduplicated official routes across 6,862 stops, feed valid `2025-01-01` to `2040-01-01`.
   - **Official Source**: Delhi Transport Stack (`https://delhi.transportstack.in/data-services`, `delhi_buses_static_gtfs_v1.zip`, Mobility Database `mdb-3666`).
   - **Licence**: Delhi Transport Stack License Agreement v1.0 (DTC / DIMTS / GNCTD Open Transit Data).
   - **Retrieved**: 2026-12-25.

5. **Goa State Buses (KTCL)** — `packages/buses/data/official-buses.ts`
   - **Coverage**: 476 official routes across 3,255 stops.
   - **Official Source**: Kadamba Transport Corporation Limited (`https://mobilitydatabase.org/feeds/gtfs/mdb-3630`).
   - **Licence**: Creative Commons Attribution 4.0 International (CC BY 4.0).
   - **Retrieved**: 2026-12-25.

## Other Indian Cities (Pending Direct Official Operator GTFS)
- **Hyderabad Metro (HMRL)**: Official Google Drive link listed in Mobility Database (`mdb-2457`) currently requires authenticated Google sign-in; awaiting direct public download or Founder upload.
- **Telangana TGSRTC Bus**: OpenCity download link (`mdb-3361`) returned an HTML redirect instead of a ZIP; pending direct public archive.
- **Bengaluru (BMRCL / BMTC)** & **Chennai (CMRL / MTC)**: Only unofficial community GTFS feeds are publicly hosted on GitHub; waiting for direct official operator GTFS ZIPs from DULT/BMRCL and CMRL.
