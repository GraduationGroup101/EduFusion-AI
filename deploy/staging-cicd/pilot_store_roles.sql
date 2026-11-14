-- Run as the PostgreSQL cluster operator before creating the two stores.
-- Keep all new roles NOLOGIN until verified TLS, host rules and secret custody
-- have been verified through the separate staging database configuration change.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
DECLARE role_name text;
BEGIN
  IF current_database() <> 'edufusion_academic_protected'
     OR NOT EXISTS (SELECT 1 FROM beta_spend_fund WHERE id AND paused AND cohort_limit = 5
                    AND ceiling = 50000000 AND participant_ceiling = 5000000)
     OR EXISTS (SELECT 1 FROM beta_campaigns WHERE work_enabled OR approvals_open OR activation_open)
     OR (SELECT count(*) FROM pg_roles WHERE rolname IN ('edufusion_beta_operator','edufusion_beta_monitor')
         AND NOT rolcanlogin AND NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls)) <> 2
  THEN RAISE EXCEPTION 'unexpected staging authority or pilot gate'; END IF;
  FOREACH role_name IN ARRAY ARRAY['edufusion_study_owner','edufusion_lecture_trial_owner',
    'edufusion_study_api','edufusion_study_worker','edufusion_lecture_trial',
    'edufusion_staging_finance','edufusion_staging_monitor','edufusion_staging_study_operator']
  LOOP
    EXECUTE format('CREATE ROLE %I NOLOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS', role_name);
  END LOOP;
END $$;
GRANT edufusion_beta_operator TO edufusion_staging_finance, edufusion_staging_study_operator WITH INHERIT TRUE, SET FALSE;
GRANT edufusion_beta_monitor TO edufusion_staging_monitor WITH INHERIT TRUE, SET FALSE;
GRANT CONNECT ON DATABASE edufusion_academic_protected TO edufusion_staging_finance, edufusion_staging_monitor;
COMMIT;
