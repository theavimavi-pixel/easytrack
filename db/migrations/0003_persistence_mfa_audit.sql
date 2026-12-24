-- Persistence for sign-in codes, hashed sessions, administrator TOTP MFA, DPDP account deletion,
-- and an append-only audit log table.
-- Verified locally on PostgreSQL 15.20 + PostGIS 3.3.2.

CREATE SCHEMA IF NOT EXISTS audit;

-- Passwordless sign-in codes (HMAC-hashed, single-use, short-lived, per-email rate limit window).
CREATE TABLE identity.email_codes (
  email             text PRIMARY KEY CHECK (email = lower(email)),
  code_hash         text,
  expires_at        timestamptz,
  attempts          integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  issued_timestamps timestamptz[] NOT NULL DEFAULT '{}'
);

-- Hashed sessions (only SHA-256 hex digest of the 256-bit token is stored).
CREATE TABLE identity.sessions (
  token_hash      text PRIMARY KEY CHECK (length(token_hash) = 64),
  user_id         uuid NOT NULL REFERENCES identity.users(id) ON DELETE CASCADE,
  expires_at      timestamptz NOT NULL,
  mfa_verified_at timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_id_idx ON identity.sessions (user_id);

-- Administrator TOTP MFA secrets (AES-256-GCM encrypted at rest; last_used_step prevents replay).
CREATE TABLE identity.admin_mfa (
  user_id        uuid PRIMARY KEY REFERENCES identity.users(id) ON DELETE CASCADE,
  secret_enc     text NOT NULL,
  enabled        boolean NOT NULL DEFAULT false,
  last_used_step bigint,
  created_at     timestamptz NOT NULL DEFAULT now(),
  verified_at    timestamptz
);

-- Allow DPDP user deletion without breaking organisation-owned watch items: anonymise created_by on delete.
ALTER TABLE tenant.watch_item ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE tenant.watch_item DROP CONSTRAINT watch_item_created_by_fkey;
ALTER TABLE tenant.watch_item
  ADD CONSTRAINT watch_item_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES identity.users(id) ON DELETE SET NULL;

-- Append-only audit log. actor_user_id has no CASCADE FK and actor_email_hash is a SHA-256 hash
-- so deleting an account (DPDP) does not erase or corrupt the audit trail.
CREATE TABLE audit.event (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at      timestamptz NOT NULL DEFAULT now(),
  actor_user_id    uuid,
  actor_email_hash text,
  org_id           uuid,
  action           text NOT NULL CHECK (length(action) BETWEEN 1 AND 64),
  target_type      text,
  target_id        text,
  metadata         jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX audit_event_occurred_at_idx ON audit.event (occurred_at);
CREATE INDEX audit_event_actor_idx ON audit.event (actor_user_id);

CREATE OR REPLACE FUNCTION audit.prevent_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit.event is append-only: % is forbidden', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_event_no_update
  BEFORE UPDATE ON audit.event
  FOR EACH ROW EXECUTE FUNCTION audit.prevent_mutation();

CREATE TRIGGER audit_event_no_delete
  BEFORE DELETE ON audit.event
  FOR EACH ROW EXECUTE FUNCTION audit.prevent_mutation();

-- Non-owner runtime role permissions: full CRUD on identity tables, RLS-gated CRUD on tenant.watch_item,
-- and INSERT/SELECT ONLY on audit.event (never UPDATE, DELETE or TRUNCATE).
GRANT USAGE ON SCHEMA identity TO etn_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  identity.users,
  identity.organisations,
  identity.memberships,
  identity.email_codes,
  identity.sessions,
  identity.admin_mfa
TO etn_app;

GRANT USAGE ON SCHEMA audit TO etn_app;
GRANT SELECT, INSERT ON audit.event TO etn_app;
GRANT USAGE, SELECT ON SEQUENCE audit.event_id_seq TO etn_app;
