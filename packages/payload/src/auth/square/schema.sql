-- Apply with the host's migration runner in its private PostgreSQL schema.
-- This schema is intentionally outside the public Better Auth/Payload models.
-- All queries are scoped to a Square application + environment.
CREATE TABLE IF NOT EXISTS square_oauth_grant (
  namespace text NOT NULL,
  digest text NOT NULL,
  organization_id text NOT NULL,
  user_id text NOT NULL,
  session_id text NOT NULL,
  started_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  scopes text[] NOT NULL,
  PRIMARY KEY (namespace, digest)
);
CREATE INDEX IF NOT EXISTS square_oauth_grant_expiry ON square_oauth_grant (namespace, expires_at);
-- Fail closed if a pre-release database contains duplicate pending grants.
-- Reconcile/delete expired grants before reapplying; never silently retain
-- multiple authorizations for the same actor and organization.
CREATE UNIQUE INDEX IF NOT EXISTS square_oauth_grant_actor ON square_oauth_grant (namespace, user_id, organization_id);

CREATE TABLE IF NOT EXISTS square_merchant_connection (
  namespace text NOT NULL,
  organization_id text NOT NULL,
  merchant_id text NOT NULL,
  state text NOT NULL CHECK (state IN ('active', 'revoked', 'disconnected')),
  encrypted_token text,
  scopes text[] NOT NULL,
  authorized_at timestamptz NOT NULL,
  refreshed_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (namespace, organization_id),
  UNIQUE (namespace, merchant_id),
  CHECK ((state = 'active') = (encrypted_token IS NOT NULL))
);
-- Keep consent ordering separate from the approved callback exchange time.
-- Legacy rows stored the consent start in authorized_at: backfill that
-- value before enforcing NOT NULL. Reapplying is safe on populated tables.
ALTER TABLE square_merchant_connection ADD COLUMN IF NOT EXISTS consent_intent_at timestamptz;
UPDATE square_merchant_connection SET consent_intent_at=authorized_at WHERE consent_intent_at IS NULL;
ALTER TABLE square_merchant_connection ALTER COLUMN consent_intent_at SET NOT NULL;
-- Health view: last failed renewal since the last successful connect or renewal.
ALTER TABLE square_merchant_connection ADD COLUMN IF NOT EXISTS last_refresh_failure_at timestamptz;
CREATE INDEX IF NOT EXISTS square_connection_refresh ON square_merchant_connection (namespace, refreshed_at, expires_at) WHERE state = 'active';

CREATE TABLE IF NOT EXISTS square_revocation_event (
  namespace text NOT NULL,
  event_id text NOT NULL,
  merchant_id text NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (namespace, event_id)
);
-- Delivery time for operator health. Existing rows take the revocation time;
-- the store's INSERT leaves it to the default.
ALTER TABLE square_revocation_event ADD COLUMN IF NOT EXISTS received_at timestamptz;
UPDATE square_revocation_event SET received_at=created_at WHERE received_at IS NULL;
ALTER TABLE square_revocation_event ALTER COLUMN received_at SET DEFAULT clock_timestamp();
ALTER TABLE square_revocation_event ALTER COLUMN received_at SET NOT NULL;
CREATE INDEX IF NOT EXISTS square_revocation_merchant ON square_revocation_event (namespace, merchant_id, created_at DESC);

-- Health view: last webhook delivery whose signature verified, per application
-- (all tenants share it). A replayed signed body also advances it.
CREATE TABLE IF NOT EXISTS square_webhook_delivery (
  namespace text PRIMARY KEY,
  last_verified_at timestamptz NOT NULL
);
