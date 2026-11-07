-- Separate Beta records: legacy queues, retries, cleanup and limits are untouched.
CREATE TABLE beta_study_lectures (
  id UUID PRIMARY KEY, participant_id UUID NOT NULL UNIQUE, source_operation_id UUID NOT NULL UNIQUE,
  source_digest TEXT NOT NULL CHECK(source_digest ~ '^[a-f0-9]{64}$'), owner_key TEXT NOT NULL, source JSONB NOT NULL
);
CREATE TABLE beta_study_jobs (
  id UUID PRIMARY KEY, lecture_id UUID NOT NULL REFERENCES beta_study_lectures(id),
  manifest JSONB NOT NULL, manifest_digest TEXT NOT NULL CHECK(manifest_digest ~ '^[a-f0-9]{64}$'),
  token UUID, lease_until TIMESTAMPTZ, started_at TIMESTAMPTZ,
  inference_count INTEGER NOT NULL DEFAULT 0 CHECK(inference_count>=0),
  state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','staged','published'))
);
CREATE TABLE beta_study_publications (
  id UUID PRIMARY KEY REFERENCES beta_study_jobs(id), token UUID NOT NULL,
  result JSONB NOT NULL, digest TEXT NOT NULL CHECK(digest ~ '^[a-f0-9]{64}$'), acknowledged_at TIMESTAMPTZ
);
CREATE TABLE beta_study_attempts (
  id UUID PRIMARY KEY, participant_id UUID NOT NULL, quiz_id UUID NOT NULL REFERENCES beta_study_jobs(id),
  epoch INTEGER NOT NULL, request_key TEXT NOT NULL, answers JSONB NOT NULL, feedback JSONB NOT NULL,
  score INTEGER, total INTEGER NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(participant_id,request_key)
);
REVOKE ALL ON beta_study_lectures,beta_study_jobs,beta_study_publications,beta_study_attempts FROM PUBLIC;
CREATE TABLE beta_study_workers(id UUID PRIMARY KEY,heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp());
REVOKE ALL ON beta_study_workers FROM PUBLIC;
