# Complete migration inventory

Migration filenames are the execution identity. Ordering is lexicographic in each independent runner, inside a transaction advisory lock. SQL files do not replace an imported external academic schema.

| Domain | Ordered migration file | Introduced or changed tables |
| --- | --- | --- |
| main | 001_core.sql | app_users, students, course_presentations, academic_clocks, enrollments, vle_sites, student_vle_events, assessments, student_assessments, predictions |
| main | 002_gateway_state.sql | students, edufusion_chat_history, edufusion_lecture_jobs, edufusion_student_scenarios |
| main | 003_clock_commands.sql | edufusion_clock_commands |
| main | 004_pin_format.sql | students |
| main | 005_oral_exam.sql | edufusion_oral_exam_sessions, edufusion_oral_exam_turns |
| main | 006_lecture_tools.sql | edufusion_lecture_transcripts, edufusion_lecture_quizzes |
| main | 007_oral_exam_connection.sql | edufusion_oral_exam_sessions |
| main | 007_oral_exam_conversation.sql | edufusion_oral_exam_turns, edufusion_oral_exam_sessions |
| main | 008_oral_exam_connection_attempt.sql | edufusion_oral_exam_sessions |
| main | 010_scenario_applications.sql | edufusion_scenario_applications |
| main | 011_oral_exam_evaluation.sql | edufusion_oral_exam_sessions, edufusion_oral_exam_turns |
| main | 012_lecture_library.sql | edufusion_lecture_transcripts |
| main | 012_oral_exam_grounding.sql | edufusion_oral_exam_turns |
| main | 013_student_active.sql | students |
| main | 015_auth_sessions.sql | auth_sessions, auth_rate_limits |
| main | 016_auth_identities.sql | auth_identities, oauth_flows |
| main | 017_auth_runtime_compatibility.sql | auth_sessions, auth_identities, oauth_flows |
| main | 018_legacy_session_exchange.sql | auth_legacy_cutover, auth_legacy_exchanges |
| learning | 001_lecture_study.sql | study_lectures, study_members, study_chunks, study_jobs, study_messages, study_quizzes, study_attempts, study_workers |
| learning | 002_retry_budget.sql | study_jobs |
| learning | 003_usage_ledger.sql | study_usage |
| learning | 004_member_removal.sql | study_members |

The runners also create edufusion_schema_migrations and study_schema_migrations respectively. Both ledgers use name as primary key and an applied_at timestamp. Duplicate numeric prefixes remain separate entries.

Evidence: [backend/scripts/migrate.js](../../backend/scripts/migrate.js), [backend/scripts/migrateLearning.js](../../backend/scripts/migrateLearning.js).

[Documentation index](../README.md)
