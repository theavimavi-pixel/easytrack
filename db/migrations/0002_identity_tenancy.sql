-- Identity, organisations, memberships and a first tenant-owned table protected by Row-Level Security.
-- The app must connect as etn_app (non-owner, non-superuser) and set the org per transaction:
--   BEGIN; SELECT set_config('app.org_id', '<org uuid>', true); ... COMMIT;
-- No org set => no rows (fails closed). Production: ALTER ROLE etn_app LOGIN PASSWORD '<from secret store>';
CREATE SCHEMA IF NOT EXISTS identity;
CREATE SCHEMA IF NOT EXISTS tenant;

CREATE TABLE identity.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE identity.organisations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE identity.memberships (
  org_id uuid NOT NULL REFERENCES identity.organisations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES identity.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','admin','member','viewer')),
  PRIMARY KEY (org_id, user_id)
);
CREATE TABLE tenant.watch_item (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES identity.organisations(id) ON DELETE CASCADE,
  entity_id text NOT NULL CHECK (length(entity_id) BETWEEN 1 AND 128),
  created_by uuid NOT NULL REFERENCES identity.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, entity_id)
);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'etn_app') THEN CREATE ROLE etn_app NOLOGIN; END IF;
END $$;
GRANT USAGE ON SCHEMA tenant TO etn_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant.watch_item TO etn_app;

ALTER TABLE tenant.watch_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant.watch_item FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenant.watch_item TO etn_app
  USING      (org_id = NULLIF(current_setting('app.org_id', true), '')::uuid)
  WITH CHECK (org_id = NULLIF(current_setting('app.org_id', true), '')::uuid);
