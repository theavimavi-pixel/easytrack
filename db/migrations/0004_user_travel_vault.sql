-- 0004_user_travel_vault.sql
-- Stores per-user synced travel preferences, pinned commutes, saved trips, co-travellers, and booking refs.
-- Automatically erased when the user deletes their account (DPDP Act 2023 Right to Erasure via ON DELETE CASCADE).

CREATE TABLE IF NOT EXISTS user_travel_vaults (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  vault_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  dpdp_consent_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE user_travel_vaults ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_travel_vaults_self_isolation ON user_travel_vaults;
CREATE POLICY user_travel_vaults_self_isolation
  ON user_travel_vaults
  USING (user_id = current_setting('app.current_user_id', true)::uuid)
  WITH CHECK (user_id = current_setting('app.current_user_id', true)::uuid);
