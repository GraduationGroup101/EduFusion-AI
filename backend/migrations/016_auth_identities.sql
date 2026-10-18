-- External sign-in identities (Google) linked to exactly one account. An
-- identity is matched only by the provider's stable subject id, never by email.
CREATE TABLE IF NOT EXISTS auth_identities (
  id SERIAL PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('google')),
  provider_subject TEXT NOT NULL,
  email TEXT,
  email_verified BOOLEAN NOT NULL DEFAULT false,
  student_id INTEGER REFERENCES students(id_student) ON DELETE CASCADE,
  app_user_id INTEGER REFERENCES app_users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ,
  UNIQUE (provider, provider_subject),
  CHECK ((student_id IS NULL) <> (app_user_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS auth_identities_student_provider_idx ON auth_identities (provider, student_id) WHERE student_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS auth_identities_app_user_provider_idx ON auth_identities (provider, app_user_id) WHERE app_user_id IS NOT NULL;

-- One row per Google sign-in attempt. The browser holds the flow id in an
-- httpOnly cookie and Google echoes the state; both are stored only as hashes.
-- Each stage transition is a conditional update, so every step runs once.
CREATE TABLE IF NOT EXISTS oauth_flows (
  id_hash TEXT PRIMARY KEY,
  state_hash TEXT NOT NULL,
  intent TEXT NOT NULL CHECK (intent IN ('login', 'signup', 'link')),
  stage TEXT NOT NULL DEFAULT 'started' CHECK (stage IN ('started', 'pending_signup', 'done')),
  code_verifier TEXT NOT NULL,
  nonce TEXT NOT NULL,
  actor_student_id INTEGER REFERENCES students(id_student) ON DELETE CASCADE,
  actor_app_user_id INTEGER REFERENCES app_users(id) ON DELETE CASCADE,
  return_to TEXT,
  pending_profile JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS oauth_flows_expiry_idx ON oauth_flows (expires_at);
