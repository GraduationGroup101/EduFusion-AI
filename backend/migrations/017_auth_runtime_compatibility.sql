-- The imported academic schema uses BIGINT staff IDs. Widen the referencing
-- columns without changing accounts, credentials, sessions or relationships.
ALTER TABLE auth_sessions ALTER COLUMN app_user_id TYPE BIGINT;
ALTER TABLE auth_identities ALTER COLUMN app_user_id TYPE BIGINT;
ALTER TABLE oauth_flows ALTER COLUMN actor_app_user_id TYPE BIGINT;

-- This role exists only in the protected staging database. Schema changes run
-- separately as the owner; the application never receives DDL or academic writes.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'edufusion_backend_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON auth_sessions, auth_rate_limits,
      auth_identities, oauth_flows TO edufusion_backend_runtime;
    GRANT USAGE, SELECT ON SEQUENCE auth_identities_id_seq TO edufusion_backend_runtime;
    GRANT SELECT (is_active), UPDATE (pin_hash, pin_format) ON students TO edufusion_backend_runtime;
    GRANT UPDATE (password_hash) ON app_users TO edufusion_backend_runtime;
  END IF;
END $$;
