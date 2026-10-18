-- Server-side sessions. The browser holds only a random token in an httpOnly
-- cookie; the database keeps its SHA-256 hash, so a leaked table cannot be
-- replayed and any session can be revoked immediately.
CREATE TABLE IF NOT EXISTS auth_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT NOT NULL UNIQUE,
  student_id INTEGER REFERENCES students(id_student) ON DELETE CASCADE,
  app_user_id INTEGER REFERENCES app_users(id) ON DELETE CASCADE,
  persistent BOOLEAN NOT NULL DEFAULT false,
  auth_method TEXT NOT NULL DEFAULT 'password' CHECK (auth_method IN ('password', 'google')),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  idle_expires_at TIMESTAMPTZ NOT NULL,
  absolute_expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  CHECK ((student_id IS NULL) <> (app_user_id IS NULL))
);
CREATE INDEX IF NOT EXISTS auth_sessions_student_idx ON auth_sessions (student_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS auth_sessions_app_user_idx ON auth_sessions (app_user_id) WHERE revoked_at IS NULL;

-- Shared rate-limit counters, so limits hold across every backend instance.
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  key TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  reset_at TIMESTAMPTZ NOT NULL
);
