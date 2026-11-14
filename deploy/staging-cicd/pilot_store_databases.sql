-- Run after pilot_store_roles.sql under the release lock. CREATE DATABASE is
-- intentionally outside a transaction. Any collision requires operator review.
\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'edufusion_academic_protected' OR EXISTS (
    SELECT 1 FROM pg_database WHERE datname IN ('edufusion_staging_learning','edufusion_staging_lecture_trial')
  ) THEN RAISE EXCEPTION 'unexpected database or existing pilot store'; END IF;
END $$;
CREATE DATABASE edufusion_staging_learning OWNER edufusion_study_owner TEMPLATE template0 ALLOW_CONNECTIONS false;
CREATE DATABASE edufusion_staging_lecture_trial OWNER edufusion_lecture_trial_owner TEMPLATE template0 ALLOW_CONNECTIONS false;
BEGIN;
REVOKE ALL ON DATABASE edufusion_staging_learning, edufusion_staging_lecture_trial FROM PUBLIC;
GRANT CONNECT ON DATABASE edufusion_staging_learning
  TO edufusion_study_api, edufusion_study_worker, edufusion_staging_study_operator;
GRANT CONNECT ON DATABASE edufusion_staging_lecture_trial TO edufusion_lecture_trial;
ALTER DATABASE edufusion_staging_learning ALLOW_CONNECTIONS true;
ALTER DATABASE edufusion_staging_lecture_trial ALLOW_CONNECTIONS true;
COMMIT;
