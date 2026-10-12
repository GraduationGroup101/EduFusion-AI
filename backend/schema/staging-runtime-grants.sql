-- Apply explicitly after bootstrap/adoption, as the isolated cluster administrator.
-- Run policy -> this file -> policy in ONE transaction to audit all final effective rights.
-- Group roles only; passwords/login provisioning and existing production ownership need separate approval.
GRANT SELECT ON academic_clocks,admin_actions,app_users,assessments,chat_sessions,course_presentations,demo_enrollments,
 edufusion_chat_history,edufusion_clock_commands,edufusion_lecture_jobs,edufusion_lecture_quizzes,edufusion_lecture_transcripts,
 edufusion_oral_exam_sessions,edufusion_oral_exam_turns,edufusion_scenario_applications,edufusion_schema_migrations,
 edufusion_student_scenarios,enrollments,predictions,student_assessments,student_vle_events,students,system_settings,vle_sites,prediction_base_view TO edufusion_runtime;
GRANT INSERT, UPDATE, DELETE ON edufusion_chat_history,edufusion_clock_commands,edufusion_lecture_jobs,
 edufusion_lecture_quizzes,edufusion_lecture_transcripts,edufusion_oral_exam_sessions,edufusion_oral_exam_turns,
 edufusion_student_scenarios TO edufusion_runtime;
GRANT UPDATE(pin_hash,pin_format) ON students TO edufusion_runtime;
GRANT UPDATE(current_day,last_tick_at,updated_at) ON academic_clocks TO edufusion_runtime;
-- Historical applications, grades, activities, enrollment and source identities cannot be written by either runtime role.
GRANT SELECT ON prediction_base_view,academic_clocks,course_presentations,enrollments,assessments,
 student_assessments,student_vle_events,vle_sites,demo_enrollments,predictions TO edufusion_predict;
GRANT SELECT(id_student,student_name) ON students TO edufusion_predict;
GRANT INSERT, UPDATE ON predictions TO edufusion_predict;
GRANT USAGE ON SEQUENCE predictions_id_seq TO edufusion_predict;
GRANT UPDATE(current_day,last_tick_at,updated_at) ON academic_clocks TO edufusion_predict;
-- No blanket ALL, sequence setval, ledger DML, DDL, new-table defaults, owner membership or student credential access.
