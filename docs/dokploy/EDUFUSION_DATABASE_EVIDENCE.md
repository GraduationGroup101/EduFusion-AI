# EduFusion database evidence appendix

Read-only catalog inspection, 2026-10-08. Source: Render PostgreSQL edufusion-db (dpg-datc2n6k1f9s73fmi6c0-a), public schema. No record contents or credentials included. This is an audit inventory, not a restorable backup. Column types below use information_schema data_type; length/precision and full sequence/role definitions must be captured in the later schema-only dump. Counts are separate observations, not one transaction-consistent migration manifest.

## academic_clocks

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('academic_clocks_id_seq'::regclass) |
| course_presentation_id | bigint | NO | — |
| current_day | integer | NO | 0 |
| max_day | integer | NO | — |
| is_running | boolean | NO | false |
| speed_minutes_per_day | integer | NO | 5 |
| last_tick_at | timestamp without time zone | YES | — |
| updated_at | timestamp without time zone | NO | now() |

Constraints:

- `academic_clocks_check`: `CHECK ((current_day <= max_day))`
- `academic_clocks_course_presentation_id_fkey`: `FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id) ON DELETE CASCADE`
- `academic_clocks_course_presentation_id_key`: `UNIQUE (course_presentation_id)`
- `academic_clocks_course_presentation_id_not_null`: `NOT NULL course_presentation_id`
- `academic_clocks_current_day_check`: `CHECK ((current_day >= 0))`
- `academic_clocks_current_day_not_null`: `NOT NULL current_day`
- `academic_clocks_id_not_null`: `NOT NULL id`
- `academic_clocks_is_running_not_null`: `NOT NULL is_running`
- `academic_clocks_max_day_check`: `CHECK ((max_day > 0))`
- `academic_clocks_max_day_not_null`: `NOT NULL max_day`
- `academic_clocks_pkey`: `PRIMARY KEY (id)`
- `academic_clocks_speed_minutes_per_day_not_null`: `NOT NULL speed_minutes_per_day`
- `academic_clocks_updated_at_not_null`: `NOT NULL updated_at`

Indexes:

- `CREATE UNIQUE INDEX academic_clocks_course_presentation_id_key ON public.academic_clocks USING btree (course_presentation_id)`
- `CREATE UNIQUE INDEX academic_clocks_pkey ON public.academic_clocks USING btree (id)`

## admin_actions

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('admin_actions_id_seq'::regclass) |
| admin_user_id | bigint | YES | — |
| action_type | character varying | NO | — |
| target_table | character varying | YES | — |
| target_id | character varying | YES | — |
| details | jsonb | YES | — |
| created_at | timestamp without time zone | NO | now() |

Constraints:

- `admin_actions_action_type_not_null`: `NOT NULL action_type`
- `admin_actions_admin_user_id_fkey`: `FOREIGN KEY (admin_user_id) REFERENCES app_users(id) ON DELETE SET NULL`
- `admin_actions_created_at_not_null`: `NOT NULL created_at`
- `admin_actions_id_not_null`: `NOT NULL id`
- `admin_actions_pkey`: `PRIMARY KEY (id)`

Indexes:

- `CREATE UNIQUE INDEX admin_actions_pkey ON public.admin_actions USING btree (id)`

## app_users

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('app_users_id_seq'::regclass) |
| username | character varying | NO | — |
| password_hash | text | NO | — |
| role | character varying | NO | — |
| is_active | boolean | NO | true |
| created_at | timestamp without time zone | NO | now() |

Constraints:

- `app_users_created_at_not_null`: `NOT NULL created_at`
- `app_users_id_not_null`: `NOT NULL id`
- `app_users_is_active_not_null`: `NOT NULL is_active`
- `app_users_password_hash_not_null`: `NOT NULL password_hash`
- `app_users_pkey`: `PRIMARY KEY (id)`
- `app_users_role_check`: `CHECK (((role)::text = ANY (ARRAY[('student'::character varying)::text, ('admin'::character varying)::text, ('advisor'::character varying)::text])))`
- `app_users_role_not_null`: `NOT NULL role`
- `app_users_username_key`: `UNIQUE (username)`
- `app_users_username_not_null`: `NOT NULL username`

Indexes:

- `CREATE UNIQUE INDEX app_users_pkey ON public.app_users USING btree (id)`
- `CREATE UNIQUE INDEX app_users_username_key ON public.app_users USING btree (username)`

## assessments

| Column | Type | Nullable | Default |
|---|---|---|---|
| id_assessment | integer | NO | — |
| course_presentation_id | bigint | NO | — |
| assessment_type | character varying | NO | — |
| date | integer | YES | — |
| weight | numeric | YES | — |

Constraints:

- `assessments_assessment_type_not_null`: `NOT NULL assessment_type`
- `assessments_course_presentation_id_fkey`: `FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id) ON DELETE CASCADE`
- `assessments_course_presentation_id_not_null`: `NOT NULL course_presentation_id`
- `assessments_id_assessment_not_null`: `NOT NULL id_assessment`
- `assessments_pkey`: `PRIMARY KEY (id_assessment)`

Indexes:

- `CREATE UNIQUE INDEX assessments_pkey ON public.assessments USING btree (id_assessment)`

## chat_sessions

| Column | Type | Nullable | Default |
|---|---|---|---|
| session_id | character varying | NO | — |
| user_id | bigint | YES | — |
| id_student | integer | YES | — |
| created_at | timestamp without time zone | NO | now() |
| expires_at | timestamp without time zone | YES | — |

Constraints:

- `chat_sessions_created_at_not_null`: `NOT NULL created_at`
- `chat_sessions_id_student_fkey`: `FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE`
- `chat_sessions_pkey`: `PRIMARY KEY (session_id)`
- `chat_sessions_session_id_not_null`: `NOT NULL session_id`
- `chat_sessions_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE`

Indexes:

- `CREATE UNIQUE INDEX chat_sessions_pkey ON public.chat_sessions USING btree (session_id)`

## course_presentations

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('course_presentations_id_seq'::regclass) |
| code_module | character varying | NO | — |
| code_presentation | character varying | NO | — |
| module_presentation_length | integer | NO | — |

Constraints:

- `course_presentations_code_module_code_presentation_key`: `UNIQUE (code_module, code_presentation)`
- `course_presentations_code_module_not_null`: `NOT NULL code_module`
- `course_presentations_code_presentation_not_null`: `NOT NULL code_presentation`
- `course_presentations_id_not_null`: `NOT NULL id`
- `course_presentations_module_presentation_length_check`: `CHECK ((module_presentation_length > 0))`
- `course_presentations_module_presentation_length_not_null`: `NOT NULL module_presentation_length`
- `course_presentations_pkey`: `PRIMARY KEY (id)`

Indexes:

- `CREATE UNIQUE INDEX course_presentations_code_module_code_presentation_key ON public.course_presentations USING btree (code_module, code_presentation)`
- `CREATE UNIQUE INDEX course_presentations_pkey ON public.course_presentations USING btree (id)`

## demo_enrollments

| Column | Type | Nullable | Default |
|---|---|---|---|
| enrollment_id | bigint | YES | — |
| id_student | integer | YES | — |
| course_presentation_id | bigint | YES | — |

Constraints:

No table constraints returned (view or unconstrained table).

Indexes:

No indexes returned.

## edufusion_chat_history

| Column | Type | Nullable | Default |
|---|---|---|---|
| owner_key | text | NO | — |
| session_id | text | NO | — |
| messages | jsonb | NO | '[]'::jsonb |
| expires_at | timestamp with time zone | NO | — |
| updated_at | timestamp with time zone | NO | now() |

Constraints:

- `edufusion_chat_history_expires_at_not_null`: `NOT NULL expires_at`
- `edufusion_chat_history_messages_not_null`: `NOT NULL messages`
- `edufusion_chat_history_owner_key_not_null`: `NOT NULL owner_key`
- `edufusion_chat_history_pkey`: `PRIMARY KEY (owner_key, session_id)`
- `edufusion_chat_history_session_id_not_null`: `NOT NULL session_id`
- `edufusion_chat_history_updated_at_not_null`: `NOT NULL updated_at`

Indexes:

- `CREATE INDEX edufusion_chat_expiry_idx ON public.edufusion_chat_history USING btree (expires_at)`
- `CREATE UNIQUE INDEX edufusion_chat_history_pkey ON public.edufusion_chat_history USING btree (owner_key, session_id)`

## edufusion_clock_commands

| Column | Type | Nullable | Default |
|---|---|---|---|
| owner_key | text | NO | — |
| request_key | text | NO | — |
| command | jsonb | NO | — |
| result | jsonb | NO | — |
| created_at | timestamp with time zone | NO | now() |

Constraints:

- `edufusion_clock_commands_command_not_null`: `NOT NULL command`
- `edufusion_clock_commands_created_at_not_null`: `NOT NULL created_at`
- `edufusion_clock_commands_owner_key_not_null`: `NOT NULL owner_key`
- `edufusion_clock_commands_pkey`: `PRIMARY KEY (owner_key, request_key)`
- `edufusion_clock_commands_request_key_not_null`: `NOT NULL request_key`
- `edufusion_clock_commands_result_not_null`: `NOT NULL result`

Indexes:

- `CREATE UNIQUE INDEX edufusion_clock_commands_pkey ON public.edufusion_clock_commands USING btree (owner_key, request_key)`

## edufusion_lecture_jobs

| Column | Type | Nullable | Default |
|---|---|---|---|
| owner_key | text | NO | — |
| job_id | text | NO | — |
| job | jsonb | NO | — |
| created_at | timestamp with time zone | NO | now() |

Constraints:

- `edufusion_lecture_jobs_created_at_not_null`: `NOT NULL created_at`
- `edufusion_lecture_jobs_job_id_not_null`: `NOT NULL job_id`
- `edufusion_lecture_jobs_job_not_null`: `NOT NULL job`
- `edufusion_lecture_jobs_owner_key_not_null`: `NOT NULL owner_key`
- `edufusion_lecture_jobs_pkey`: `PRIMARY KEY (owner_key, job_id)`

Indexes:

- `CREATE INDEX edufusion_lecture_jobs_job_idx ON public.edufusion_lecture_jobs USING btree (job_id)`
- `CREATE UNIQUE INDEX edufusion_lecture_jobs_pkey ON public.edufusion_lecture_jobs USING btree (owner_key, job_id)`
- `CREATE INDEX edufusion_lecture_jobs_saved_idx ON public.edufusion_lecture_jobs USING btree (created_at DESC)`

## edufusion_lecture_quizzes

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | — |
| owner_key | text | NO | — |
| job_id | text | NO | — |
| language | text | NO | — |
| questions | jsonb | NO | — |
| created_at | timestamp with time zone | NO | now() |

Constraints:

- `edufusion_lecture_quizzes_created_at_not_null`: `NOT NULL created_at`
- `edufusion_lecture_quizzes_id_not_null`: `NOT NULL id`
- `edufusion_lecture_quizzes_job_id_not_null`: `NOT NULL job_id`
- `edufusion_lecture_quizzes_language_not_null`: `NOT NULL language`
- `edufusion_lecture_quizzes_owner_key_not_null`: `NOT NULL owner_key`
- `edufusion_lecture_quizzes_pkey`: `PRIMARY KEY (id)`
- `edufusion_lecture_quizzes_questions_not_null`: `NOT NULL questions`

Indexes:

- `CREATE INDEX edufusion_lecture_quizzes_owner_idx ON public.edufusion_lecture_quizzes USING btree (owner_key, job_id, created_at DESC)`
- `CREATE UNIQUE INDEX edufusion_lecture_quizzes_pkey ON public.edufusion_lecture_quizzes USING btree (id)`

## edufusion_lecture_transcripts

| Column | Type | Nullable | Default |
|---|---|---|---|
| job_id | text | NO | — |
| kind | text | NO | — |
| video_id | text | YES | — |
| title | text | YES | — |
| content | text | NO | — |
| updated_at | timestamp with time zone | NO | now() |
| language | text | YES | — |
| mode | text | YES | — |
| detected_language | text | YES | — |
| format_version | text | YES | — |
| youtube_url | text | YES | — |

Constraints:

- `edufusion_lecture_transcripts_content_not_null`: `NOT NULL content`
- `edufusion_lecture_transcripts_job_id_not_null`: `NOT NULL job_id`
- `edufusion_lecture_transcripts_kind_check`: `CHECK ((kind = ANY (ARRAY['raw'::text, 'cleaned'::text])))`
- `edufusion_lecture_transcripts_kind_not_null`: `NOT NULL kind`
- `edufusion_lecture_transcripts_pkey`: `PRIMARY KEY (job_id, kind)`
- `edufusion_lecture_transcripts_updated_at_not_null`: `NOT NULL updated_at`

Indexes:

- `CREATE UNIQUE INDEX edufusion_lecture_transcripts_pkey ON public.edufusion_lecture_transcripts USING btree (job_id, kind)`
- `CREATE INDEX edufusion_lecture_transcripts_reuse_idx ON public.edufusion_lecture_transcripts USING btree (video_id, format_version, mode, updated_at DESC)`
- `CREATE INDEX edufusion_lecture_transcripts_video_idx ON public.edufusion_lecture_transcripts USING btree (video_id, updated_at DESC)`

## edufusion_oral_exam_sessions

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | — |
| owner_key | text | NO | — |
| id_student | integer | YES | — |
| user_id | integer | YES | — |
| request_key | text | NO | — |
| source | jsonb | NO | — |
| material_title | text | NO | — |
| context | jsonb | NO | — |
| language | text | NO | — |
| status | text | NO | 'ready'::text |
| started_at | timestamp with time zone | YES | — |
| expires_at | timestamp with time zone | YES | — |
| ended_at | timestamp with time zone | YES | — |
| termination_reason | text | YES | — |
| evaluation | jsonb | YES | — |
| evaluation_status | text | NO | 'pending'::text |
| lease_token | uuid | YES | — |
| lease_until | timestamp with time zone | YES | — |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |
| lease_client_id | uuid | YES | — |
| evaluation_attempts | integer | NO | 0 |
| evaluation_error | text | YES | — |
| lease_client_attempt | integer | YES | — |
| core_evaluation | jsonb | YES | — |
| technical_interruptions | jsonb | NO | '[]'::jsonb |
| feedback_token | uuid | YES | — |
| feedback_until | timestamp with time zone | YES | — |

Constraints:

- `edufusion_oral_exam_sessions_check`: `CHECK (((id_student IS NULL) <> (user_id IS NULL)))`
- `edufusion_oral_exam_sessions_check1`: `CHECK ((owner_key =
CASE
    WHEN (id_student IS NOT NULL) THEN ('student:'::text || id_student)
    ELSE ('user:'::text || user_id)
END))`
- `edufusion_oral_exam_sessions_check2`: `CHECK ((((started_at IS NULL) AND (expires_at IS NULL)) OR (expires_at = (started_at + '00:10:00'::interval))))`
- `edufusion_oral_exam_sessions_check3`: `CHECK (((status <> 'active'::text) OR ((started_at IS NOT NULL) AND (ended_at IS NULL))))`
- `edufusion_oral_exam_sessions_check4`: `CHECK (((ended_at IS NULL) OR (started_at IS NULL) OR ((ended_at >= started_at) AND (ended_at <= expires_at))))`
- `edufusion_oral_exam_sessions_context_not_null`: `NOT NULL context`
- `edufusion_oral_exam_sessions_created_at_not_null`: `NOT NULL created_at`
- `edufusion_oral_exam_sessions_evaluation_attempts_not_null`: `NOT NULL evaluation_attempts`
- `edufusion_oral_exam_sessions_evaluation_status_check`: `CHECK ((evaluation_status = ANY (ARRAY['pending'::text, 'ready'::text, 'failed'::text])))`
- `edufusion_oral_exam_sessions_evaluation_status_not_null`: `NOT NULL evaluation_status`
- `edufusion_oral_exam_sessions_id_not_null`: `NOT NULL id`
- `edufusion_oral_exam_sessions_id_student_fkey`: `FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE`
- `edufusion_oral_exam_sessions_language_check`: `CHECK ((language = ANY (ARRAY['en'::text, 'ar'::text])))`
- `edufusion_oral_exam_sessions_language_not_null`: `NOT NULL language`
- `edufusion_oral_exam_sessions_material_title_not_null`: `NOT NULL material_title`
- `edufusion_oral_exam_sessions_owner_key_not_null`: `NOT NULL owner_key`
- `edufusion_oral_exam_sessions_owner_key_request_key_key`: `UNIQUE (owner_key, request_key)`
- `edufusion_oral_exam_sessions_pkey`: `PRIMARY KEY (id)`
- `edufusion_oral_exam_sessions_request_key_not_null`: `NOT NULL request_key`
- `edufusion_oral_exam_sessions_source_not_null`: `NOT NULL source`
- `edufusion_oral_exam_sessions_status_check`: `CHECK ((status = ANY (ARRAY['ready'::text, 'active'::text, 'completed'::text, 'timed_out'::text, 'aborted'::text, 'failed'::text])))`
- `edufusion_oral_exam_sessions_status_not_null`: `NOT NULL status`
- `edufusion_oral_exam_sessions_technical_interruptions_not_null`: `NOT NULL technical_interruptions`
- `edufusion_oral_exam_sessions_updated_at_not_null`: `NOT NULL updated_at`
- `edufusion_oral_exam_sessions_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE`

Indexes:

- `CREATE INDEX edufusion_oral_exam_expiry ON public.edufusion_oral_exam_sessions USING btree (expires_at) WHERE (status = 'active'::text)`
- `CREATE UNIQUE INDEX edufusion_oral_exam_one_active ON public.edufusion_oral_exam_sessions USING btree (owner_key) WHERE (status = 'active'::text)`
- `CREATE INDEX edufusion_oral_exam_owner ON public.edufusion_oral_exam_sessions USING btree (owner_key, created_at DESC)`
- `CREATE UNIQUE INDEX edufusion_oral_exam_sessions_owner_key_request_key_key ON public.edufusion_oral_exam_sessions USING btree (owner_key, request_key)`
- `CREATE UNIQUE INDEX edufusion_oral_exam_sessions_pkey ON public.edufusion_oral_exam_sessions USING btree (id)`

## edufusion_oral_exam_turns

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | — |
| session_id | uuid | NO | — |
| sequence | integer | NO | — |
| question | text | NO | — |
| concept | text | NO | — |
| question_type | text | NO | — |
| difficulty | text | NO | — |
| citations | jsonb | NO | — |
| transcript | text | YES | — |
| assessment | jsonb | YES | — |
| follow_up_reason | text | YES | — |
| created_at | timestamp with time zone | NO | now() |
| answered_at | timestamp with time zone | YES | — |
| exchanges | jsonb | NO | '[]'::jsonb |
| category | text | YES | — |
| concept_key | text | YES | — |
| parent_sequence | integer | YES | — |
| transition | text | YES | — |
| grading_criteria | jsonb | YES | — |

Constraints:

- `edufusion_oral_exam_turns_category_check`: `CHECK ((category = ANY (ARRAY['core'::text, 'follow_up'::text, 'bonus'::text])))`
- `edufusion_oral_exam_turns_citations_not_null`: `NOT NULL citations`
- `edufusion_oral_exam_turns_concept_not_null`: `NOT NULL concept`
- `edufusion_oral_exam_turns_created_at_not_null`: `NOT NULL created_at`
- `edufusion_oral_exam_turns_difficulty_check`: `CHECK ((difficulty = ANY (ARRAY['foundation'::text, 'application'::text, 'analysis'::text])))`
- `edufusion_oral_exam_turns_difficulty_not_null`: `NOT NULL difficulty`
- `edufusion_oral_exam_turns_exchanges_not_null`: `NOT NULL exchanges`
- `edufusion_oral_exam_turns_id_not_null`: `NOT NULL id`
- `edufusion_oral_exam_turns_pkey`: `PRIMARY KEY (id)`
- `edufusion_oral_exam_turns_question_not_null`: `NOT NULL question`
- `edufusion_oral_exam_turns_question_type_check`: `CHECK ((question_type = ANY (ARRAY['initial'::text, 'next_topic'::text, 'follow_up'::text, 'bonus'::text])))`
- `edufusion_oral_exam_turns_question_type_not_null`: `NOT NULL question_type`
- `edufusion_oral_exam_turns_sequence_check`: `CHECK ((sequence > 0))`
- `edufusion_oral_exam_turns_sequence_not_null`: `NOT NULL sequence`
- `edufusion_oral_exam_turns_session_id_fkey`: `FOREIGN KEY (session_id) REFERENCES edufusion_oral_exam_sessions(id) ON DELETE CASCADE`
- `edufusion_oral_exam_turns_session_id_not_null`: `NOT NULL session_id`
- `edufusion_oral_exam_turns_session_id_sequence_key`: `UNIQUE (session_id, sequence)`
- `oral_exam_grading_criteria_array`: `CHECK (((grading_criteria IS NULL) OR (jsonb_typeof(grading_criteria) = 'array'::text)))`

Indexes:

- `CREATE UNIQUE INDEX edufusion_oral_exam_turns_pkey ON public.edufusion_oral_exam_turns USING btree (id)`
- `CREATE UNIQUE INDEX edufusion_oral_exam_turns_session_id_sequence_key ON public.edufusion_oral_exam_turns USING btree (session_id, sequence)`

## edufusion_scenario_applications

| Column | Type | Nullable | Default |
|---|---|---|---|
| revision | uuid | NO | — |
| id_student | integer | NO | — |
| enrollment_id | integer | NO | — |
| applied_at | timestamp with time zone | NO | clock_timestamp() |
| before_data | jsonb | NO | — |
| scenario | jsonb | NO | — |

Constraints:

- `edufusion_scenario_applications_applied_at_not_null`: `NOT NULL applied_at`
- `edufusion_scenario_applications_before_data_not_null`: `NOT NULL before_data`
- `edufusion_scenario_applications_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)`
- `edufusion_scenario_applications_enrollment_id_not_null`: `NOT NULL enrollment_id`
- `edufusion_scenario_applications_id_student_fkey`: `FOREIGN KEY (id_student) REFERENCES students(id_student)`
- `edufusion_scenario_applications_id_student_not_null`: `NOT NULL id_student`
- `edufusion_scenario_applications_pkey`: `PRIMARY KEY (revision)`
- `edufusion_scenario_applications_revision_not_null`: `NOT NULL revision`
- `edufusion_scenario_applications_scenario_not_null`: `NOT NULL scenario`

Indexes:

- `CREATE UNIQUE INDEX edufusion_scenario_applications_pkey ON public.edufusion_scenario_applications USING btree (revision)`

## edufusion_schema_migrations

| Column | Type | Nullable | Default |
|---|---|---|---|
| name | text | NO | — |
| applied_at | timestamp with time zone | NO | now() |

Constraints:

- `edufusion_schema_migrations_applied_at_not_null`: `NOT NULL applied_at`
- `edufusion_schema_migrations_name_not_null`: `NOT NULL name`
- `edufusion_schema_migrations_pkey`: `PRIMARY KEY (name)`

Indexes:

- `CREATE UNIQUE INDEX edufusion_schema_migrations_pkey ON public.edufusion_schema_migrations USING btree (name)`

## edufusion_student_scenarios

| Column | Type | Nullable | Default |
|---|---|---|---|
| id_student | integer | NO | — |
| enrollment_id | integer | NO | — |
| data | jsonb | NO | — |
| updated_at | timestamp with time zone | NO | now() |

Constraints:

- `edufusion_student_scenarios_data_not_null`: `NOT NULL data`
- `edufusion_student_scenarios_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE`
- `edufusion_student_scenarios_enrollment_id_not_null`: `NOT NULL enrollment_id`
- `edufusion_student_scenarios_id_student_fkey`: `FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE`
- `edufusion_student_scenarios_id_student_not_null`: `NOT NULL id_student`
- `edufusion_student_scenarios_pkey`: `PRIMARY KEY (id_student, enrollment_id)`
- `edufusion_student_scenarios_updated_at_not_null`: `NOT NULL updated_at`

Indexes:

- `CREATE UNIQUE INDEX edufusion_student_scenarios_pkey ON public.edufusion_student_scenarios USING btree (id_student, enrollment_id)`

## enrollments

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('enrollments_id_seq'::regclass) |
| id_student | integer | NO | — |
| course_presentation_id | bigint | NO | — |
| gender | character varying | YES | — |
| region | character varying | YES | — |
| highest_education | character varying | YES | — |
| imd_band | character varying | YES | — |
| age_band | character varying | YES | — |
| num_of_prev_attempts | integer | YES | — |
| studied_credits | integer | YES | — |
| disability | character varying | YES | — |
| final_result | character varying | YES | — |
| date_registration | integer | YES | — |
| date_unregistration | integer | YES | — |
| created_at | timestamp without time zone | NO | now() |

Constraints:

- `enrollments_course_presentation_id_fkey`: `FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id) ON DELETE CASCADE`
- `enrollments_course_presentation_id_not_null`: `NOT NULL course_presentation_id`
- `enrollments_created_at_not_null`: `NOT NULL created_at`
- `enrollments_id_not_null`: `NOT NULL id`
- `enrollments_id_student_course_presentation_id_key`: `UNIQUE (id_student, course_presentation_id)`
- `enrollments_id_student_fkey`: `FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE`
- `enrollments_id_student_not_null`: `NOT NULL id_student`
- `enrollments_pkey`: `PRIMARY KEY (id)`

Indexes:

- `CREATE INDEX edufusion_enrollments_student_idx ON public.enrollments USING btree (id_student)`
- `CREATE UNIQUE INDEX enrollments_id_student_course_presentation_id_key ON public.enrollments USING btree (id_student, course_presentation_id)`
- `CREATE UNIQUE INDEX enrollments_pkey ON public.enrollments USING btree (id)`

## prediction_base_view

| Column | Type | Nullable | Default |
|---|---|---|---|
| enrollment_id | bigint | YES | — |
| id_student | integer | YES | — |
| code_module | character varying | YES | — |
| code_presentation | character varying | YES | — |
| course_length | integer | YES | — |
| gender | character varying | YES | — |
| disability | character varying | YES | — |
| age_band | character varying | YES | — |
| highest_education | character varying | YES | — |
| imd_band | character varying | YES | — |
| num_of_prev_attempts | integer | YES | — |
| studied_credits | integer | YES | — |
| module_total_assessments | bigint | YES | — |

Constraints:

No table constraints returned (view or unconstrained table).

Indexes:

No indexes returned.

## predictions

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('predictions_id_seq'::regclass) |
| enrollment_id | bigint | NO | — |
| day_of_course | integer | NO | — |
| risk_probability | numeric | NO | — |
| risk_level | character varying | NO | — |
| at_risk | boolean | NO | — |
| threshold_used | numeric | NO | — |
| recommended_action | text | YES | — |
| explanation | jsonb | YES | — |
| model_confidence | jsonb | YES | — |
| data_completeness | jsonb | YES | — |
| source | character varying | NO | 'model'::character varying |
| created_at | timestamp without time zone | NO | now() |

Constraints:

- `predictions_at_risk_not_null`: `NOT NULL at_risk`
- `predictions_created_at_not_null`: `NOT NULL created_at`
- `predictions_day_of_course_not_null`: `NOT NULL day_of_course`
- `predictions_enrollment_id_day_of_course_key`: `UNIQUE (enrollment_id, day_of_course)`
- `predictions_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE`
- `predictions_enrollment_id_not_null`: `NOT NULL enrollment_id`
- `predictions_id_not_null`: `NOT NULL id`
- `predictions_pkey`: `PRIMARY KEY (id)`
- `predictions_risk_level_check`: `CHECK (((risk_level)::text = ANY (ARRAY[('LOW'::character varying)::text, ('MEDIUM'::character varying)::text, ('HIGH'::character varying)::text])))`
- `predictions_risk_level_not_null`: `NOT NULL risk_level`
- `predictions_risk_probability_not_null`: `NOT NULL risk_probability`
- `predictions_source_not_null`: `NOT NULL source`
- `predictions_threshold_used_not_null`: `NOT NULL threshold_used`

Indexes:

- `CREATE INDEX edufusion_predictions_current_idx ON public.predictions USING btree (enrollment_id, day_of_course, created_at DESC)`
- `CREATE INDEX idx_predictions_enrollment_day ON public.predictions USING btree (enrollment_id, day_of_course DESC)`
- `CREATE UNIQUE INDEX predictions_enrollment_id_day_of_course_key ON public.predictions USING btree (enrollment_id, day_of_course)`
- `CREATE UNIQUE INDEX predictions_pkey ON public.predictions USING btree (id)`

## student_assessments

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('student_assessments_id_seq'::regclass) |
| enrollment_id | bigint | NO | — |
| id_assessment | integer | NO | — |
| date_submitted | integer | NO | — |
| is_banked | boolean | YES | false |
| score | numeric | YES | — |

Constraints:

- `student_assessments_date_submitted_not_null`: `NOT NULL date_submitted`
- `student_assessments_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE`
- `student_assessments_enrollment_id_id_assessment_key`: `UNIQUE (enrollment_id, id_assessment)`
- `student_assessments_enrollment_id_not_null`: `NOT NULL enrollment_id`
- `student_assessments_id_assessment_fkey`: `FOREIGN KEY (id_assessment) REFERENCES assessments(id_assessment) ON DELETE CASCADE`
- `student_assessments_id_assessment_not_null`: `NOT NULL id_assessment`
- `student_assessments_id_not_null`: `NOT NULL id`
- `student_assessments_pkey`: `PRIMARY KEY (id)`
- `student_assessments_score_check`: `CHECK (((score >= (0)::numeric) AND (score <= (100)::numeric)))`

Indexes:

- `CREATE INDEX edufusion_assessments_enrollment_day_idx ON public.student_assessments USING btree (enrollment_id, date_submitted)`
- `CREATE INDEX idx_student_assessments_enrollment_day ON public.student_assessments USING btree (enrollment_id, date_submitted)`
- `CREATE UNIQUE INDEX student_assessments_enrollment_id_id_assessment_key ON public.student_assessments USING btree (enrollment_id, id_assessment)`
- `CREATE UNIQUE INDEX student_assessments_pkey ON public.student_assessments USING btree (id)`

## student_vle_events

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('student_vle_events_id_seq'::regclass) |
| enrollment_id | bigint | NO | — |
| id_site | integer | NO | — |
| date | integer | NO | — |
| sum_click | integer | NO | — |

Constraints:

- `student_vle_events_date_not_null`: `NOT NULL date`
- `student_vle_events_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE`
- `student_vle_events_enrollment_id_not_null`: `NOT NULL enrollment_id`
- `student_vle_events_id_not_null`: `NOT NULL id`
- `student_vle_events_id_site_fkey`: `FOREIGN KEY (id_site) REFERENCES vle_sites(id_site) ON DELETE CASCADE`
- `student_vle_events_id_site_not_null`: `NOT NULL id_site`
- `student_vle_events_pkey`: `PRIMARY KEY (id)`
- `student_vle_events_sum_click_check`: `CHECK ((sum_click >= 0))`
- `student_vle_events_sum_click_not_null`: `NOT NULL sum_click`

Indexes:

- `CREATE INDEX edufusion_vle_enrollment_day_idx ON public.student_vle_events USING btree (enrollment_id, date)`
- `CREATE INDEX idx_student_vle_enrollment_day ON public.student_vle_events USING btree (enrollment_id, date)`
- `CREATE INDEX idx_student_vle_site ON public.student_vle_events USING btree (id_site)`
- `CREATE UNIQUE INDEX student_vle_events_pkey ON public.student_vle_events USING btree (id)`

## students

| Column | Type | Nullable | Default |
|---|---|---|---|
| id_student | integer | NO | — |
| user_id | bigint | YES | — |
| student_name | character varying | YES | — |
| email | character varying | YES | — |
| pin_hash | text | YES | — |
| created_at | timestamp without time zone | NO | now() |
| pin_format | text | NO | 'legacy'::text |

Constraints:

- `students_created_at_not_null`: `NOT NULL created_at`
- `students_id_student_not_null`: `NOT NULL id_student`
- `students_pin_format_not_null`: `NOT NULL pin_format`
- `students_pkey`: `PRIMARY KEY (id_student)`
- `students_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE SET NULL`
- `students_user_id_key`: `UNIQUE (user_id)`

Indexes:

- `CREATE UNIQUE INDEX students_pkey ON public.students USING btree (id_student)`
- `CREATE UNIQUE INDEX students_user_id_key ON public.students USING btree (user_id)`

## system_settings

| Column | Type | Nullable | Default |
|---|---|---|---|
| key | character varying | NO | — |
| value | text | NO | — |
| updated_at | timestamp without time zone | NO | now() |

Constraints:

- `system_settings_key_not_null`: `NOT NULL key`
- `system_settings_pkey`: `PRIMARY KEY (key)`
- `system_settings_updated_at_not_null`: `NOT NULL updated_at`
- `system_settings_value_not_null`: `NOT NULL value`

Indexes:

- `CREATE UNIQUE INDEX system_settings_pkey ON public.system_settings USING btree (key)`

## vle_sites

| Column | Type | Nullable | Default |
|---|---|---|---|
| id_site | integer | NO | — |
| course_presentation_id | bigint | NO | — |
| activity_type | character varying | NO | — |
| week_from | integer | YES | — |
| week_to | integer | YES | — |

Constraints:

- `vle_sites_activity_type_not_null`: `NOT NULL activity_type`
- `vle_sites_course_presentation_id_fkey`: `FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id) ON DELETE CASCADE`
- `vle_sites_course_presentation_id_not_null`: `NOT NULL course_presentation_id`
- `vle_sites_id_site_not_null`: `NOT NULL id_site`
- `vle_sites_pkey`: `PRIMARY KEY (id_site)`

Indexes:

- `CREATE UNIQUE INDEX vle_sites_pkey ON public.vle_sites USING btree (id_site)`

## Observed row counts

| Table | Rows |
|---|---:|
| academic_clocks | 22 |
| admin_actions | 0 |
| app_users | 1 |
| assessments | 206 |
| chat_sessions | 0 |
| course_presentations | 22 |
| demo_enrollments | 150 |
| edufusion_chat_history | 5 |
| edufusion_clock_commands | 1 |
| edufusion_lecture_jobs | 11 |
| edufusion_lecture_quizzes | 6 |
| edufusion_lecture_transcripts | 5 |
| edufusion_oral_exam_sessions | 23 |
| edufusion_oral_exam_turns | 87 |
| edufusion_scenario_applications | 2 |
| edufusion_schema_migrations | 13 |
| edufusion_student_scenarios | 2 |
| enrollments | 32606 |
| predictions | 768 |
| student_assessments | 847 |
| student_vle_events | 49578 |
| students | 28798 |
| system_settings | 0 |
| vle_sites | 6364 |
