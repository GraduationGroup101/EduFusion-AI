-- A one-time, bounded exchange preserves sessions issued before the cookie
-- rollout. No new bearer tokens are issued or accepted by protected APIs.
CREATE TABLE auth_legacy_cutover (
  singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
  issued_before TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '15 minutes')
);
INSERT INTO auth_legacy_cutover(singleton) VALUES (true);
CREATE TABLE auth_legacy_exchanges (
  token_hash TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'edufusion_backend_runtime') THEN
    GRANT SELECT ON auth_legacy_cutover TO edufusion_backend_runtime;
    GRANT SELECT, INSERT ON auth_legacy_exchanges TO edufusion_backend_runtime;
  END IF;
END $$;
