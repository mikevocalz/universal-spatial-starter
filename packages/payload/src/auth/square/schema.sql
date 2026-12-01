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
CREATE INDEX IF NOT EXISTS square_connection_refresh ON square_merchant_connection (namespace, refreshed_at, expires_at) WHERE state = 'active';

CREATE TABLE IF NOT EXISTS square_revocation_event (
  namespace text NOT NULL,
  event_id text NOT NULL,
  merchant_id text NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (namespace, event_id)
);
CREATE INDEX IF NOT EXISTS square_revocation_merchant ON square_revocation_event (namespace, merchant_id, created_at DESC);
