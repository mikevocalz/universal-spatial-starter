-- Host-owned business organization authority. No Payload REST/GraphQL collection
-- exposes this schema. Only operators can provision organizations/memberships;
-- the Square runtime role may SELECT them, never grant itself access.
CREATE TABLE IF NOT EXISTS square_host_organization (
  id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{1,128}$'),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 200)
);
CREATE TABLE IF NOT EXISTS square_host_membership (
  organization_id text NOT NULL REFERENCES square_host_organization(id) ON DELETE RESTRICT,
  user_id integer NOT NULL REFERENCES payload.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
  PRIMARY KEY (organization_id, user_id)
);
CREATE INDEX IF NOT EXISTS square_host_member_user ON square_host_membership (user_id, organization_id);
-- Require explicit disconnect and reconciliation before deleting a tenant.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'square_host_connection_org_fk'
    AND conrelid = 'square_merchant_connection'::regclass) THEN
    ALTER TABLE square_merchant_connection ADD CONSTRAINT square_host_connection_org_fk
      FOREIGN KEY (organization_id) REFERENCES square_host_organization(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'square_host_grant_org_fk'
    AND conrelid = 'square_oauth_grant'::regclass) THEN
    ALTER TABLE square_oauth_grant ADD CONSTRAINT square_host_grant_org_fk
      FOREIGN KEY (organization_id) REFERENCES square_host_organization(id) ON DELETE RESTRICT;
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS square_host_refresh_alert (
  namespace text NOT NULL,
  organization_id text NOT NULL REFERENCES square_host_organization(id) ON DELETE CASCADE,
  last_alert_day date NOT NULL,
  PRIMARY KEY (namespace, organization_id)
);
