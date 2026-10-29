-- Student-ID sign-up proves ownership of an email address with a one-time
-- code. The browser holds the attempt id in an httpOnly cookie; only hashes
-- of that id and of the code are stored, and every attempt is counted.
CREATE TABLE IF NOT EXISTS email_verifications (
  id_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  consumed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS email_verifications_email_idx ON email_verifications (email, created_at DESC);
CREATE INDEX IF NOT EXISTS email_verifications_expiry_idx ON email_verifications (expires_at);

-- A verified email becomes a sign-in identity, so one address belongs to at
-- most one account (UNIQUE (provider, provider_subject) already holds).
ALTER TABLE auth_identities DROP CONSTRAINT IF EXISTS auth_identities_provider_check;
ALTER TABLE auth_identities ADD CONSTRAINT auth_identities_provider_check CHECK (provider IN ('google', 'email'));

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'edufusion_backend_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON email_verifications TO edufusion_backend_runtime;
  END IF;
END $$;
