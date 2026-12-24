-- Verified locally on PostgreSQL 15.20 + PostGIS 3.3.2 (24 Dec 2026); GitHub Actions CI run pending repository push.
-- Mirrors packages/contracts/src/trust.ts: the database refuses rows the code would refuse.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA IF NOT EXISTS live;

CREATE TABLE live.observation (
  id          bigint GENERATED ALWAYS AS IDENTITY,
  entity_id   text        NOT NULL,
  mode        text        NOT NULL CHECK (mode IN ('rail','metro','flight','bus','logistics')),
  location    geography(Point, 4326),
  observed_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  source_id   text        NOT NULL,
  method      text        NOT NULL CHECK (method IN ('gps','api','operator_feed','crowdsourced','timetable','model','none')),
  accuracy_m  real        CHECK (accuracy_m >= 0),
  confidence  real        NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  verification text       NOT NULL CHECK (verification IN ('VERIFIED_LIVE_GPS','OFFICIAL_API','OPERATOR_REPORTED',
                          'THIRD_PARTY_CROWDSOURCED','SCHEDULED','PREDICTED','DATA_UNAVAILABLE')),
  PRIMARY KEY (observed_at, id),
  UNIQUE (entity_id, source_id, observed_at),
  CONSTRAINT label_matches_method CHECK (
    (verification = 'VERIFIED_LIVE_GPS' AND method = 'gps') OR
    (verification = 'OFFICIAL_API' AND method = 'api') OR
    (verification = 'OPERATOR_REPORTED' AND method = 'operator_feed') OR
    (verification = 'THIRD_PARTY_CROWDSOURCED' AND method = 'crowdsourced') OR
    (verification = 'SCHEDULED' AND method = 'timetable') OR
    (verification = 'PREDICTED' AND method = 'model') OR
    (verification = 'DATA_UNAVAILABLE' AND method = 'none')),
  CONSTRAINT verified_needs_fix CHECK (verification <> 'VERIFIED_LIVE_GPS' OR (location IS NOT NULL AND accuracy_m IS NOT NULL)),
  CONSTRAINT unavailable_has_no_position CHECK (verification <> 'DATA_UNAVAILABLE' OR location IS NULL)
) PARTITION BY RANGE (observed_at);

CREATE TABLE live.observation_default PARTITION OF live.observation DEFAULT;
CREATE INDEX observation_location_gist ON live.observation USING gist (location);
CREATE INDEX observation_time_brin ON live.observation USING brin (observed_at);
