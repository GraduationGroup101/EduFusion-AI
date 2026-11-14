-- Run as the owner of exactly the selected auxiliary database.
-- psql variables are fixed by pilot_store_package.py.
\if :learning
REVOKE ALL ON TABLE study_schema_migrations FROM PUBLIC;
GRANT SELECT ON study_schema_migrations, beta_operator_learning_authority,
  beta_operator_study_fences TO edufusion_study_api, edufusion_study_worker;
GRANT SELECT, INSERT, UPDATE, DELETE ON study_lectures, study_members,
  study_chunks, study_jobs, study_messages, study_quizzes, study_attempts,
  study_workers, study_usage TO edufusion_study_api, edufusion_study_worker;
GRANT SELECT, INSERT ON beta_study_lectures, beta_study_jobs,
  beta_study_publications, beta_study_attempts TO edufusion_study_api, edufusion_study_worker;
GRANT SELECT ON beta_study_workers TO edufusion_study_api, edufusion_study_worker;
GRANT INSERT, UPDATE (heartbeat_at) ON beta_study_workers TO edufusion_study_worker;
GRANT UPDATE (state, token, lease_until, started_at, inference_count)
  ON beta_study_jobs TO edufusion_study_api, edufusion_study_worker;
GRANT UPDATE (acknowledged_at) ON beta_study_publications TO edufusion_study_api, edufusion_study_worker;
\else
REVOKE ALL ON beta_video_operations FROM PUBLIC;
GRANT SELECT, INSERT ON beta_video_operations TO edufusion_lecture_trial;
GRANT UPDATE (status, claim_token, data) ON beta_video_operations TO edufusion_lecture_trial;
\endif
