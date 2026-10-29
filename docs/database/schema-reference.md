# Database schema dictionary

This dictionary lists every table, column, constraint and index that the baseline SQL migration files create when replayed into a fresh, isolated database. Column tables show NOT NULL columns as required.

## Main database

### academic_clocks

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('academic_clocks_id_seq'::regclass) |
| course_presentation_id | integer | required |
| current_day | integer | required; 0 |
| max_day | integer | required |
| last_tick_at | timestamp with time zone | nullable |
| updated_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id)
- UNIQUE (course_presentation_id)
- PRIMARY KEY (id)

### app_users

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('app_users_id_seq'::regclass) |
| username | text | required |
| password_hash | text | required |
| role | text | required |
| is_active | boolean | required; true |
| created_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (id)
- CHECK ((role = ANY (ARRAY['admin'::text, 'advisor'::text, 'student'::text, 'learner'::text])))
- UNIQUE (username)

### assessments

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_assessment | integer | required |
| course_presentation_id | integer | required |
| assessment_type | text | required |
| date | integer | nullable |
| weight | numeric | nullable |

Constraints:

- FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id)
- PRIMARY KEY (id_assessment)

### auth_identities

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('auth_identities_id_seq'::regclass) |
| provider | text | required |
| provider_subject | text | required |
| email | text | nullable |
| email_verified | boolean | required; false |
| student_id | integer | nullable |
| app_user_id | bigint | nullable |
| created_at | timestamp with time zone | required; now() |
| last_login_at | timestamp with time zone | nullable |

Constraints:

- FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE
- CHECK (((student_id IS NULL) <> (app_user_id IS NULL)))
- PRIMARY KEY (id)
- CHECK ((provider = ANY (ARRAY['google'::text, 'email'::text])))
- UNIQUE (provider, provider_subject)
- FOREIGN KEY (student_id) REFERENCES students(id_student) ON DELETE CASCADE

Additional indexes:

- CREATE UNIQUE INDEX auth_identities_app_user_provider_idx ON public.auth_identities USING btree (provider, app_user_id) WHERE (app_user_id IS NOT NULL)
- CREATE UNIQUE INDEX auth_identities_student_provider_idx ON public.auth_identities USING btree (provider, student_id) WHERE (student_id IS NOT NULL)

### auth_legacy_cutover

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| singleton | boolean | required; true |
| issued_before | timestamp with time zone | required; (now() + '00:15:00'::interval) |

Constraints:

- PRIMARY KEY (singleton)
- CHECK (singleton)

### auth_legacy_exchanges

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| token_hash | text | required |
| expires_at | timestamp with time zone | required |

Constraints:

- PRIMARY KEY (token_hash)

### auth_rate_limits

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| key | text | required |
| hits | integer | required |
| reset_at | timestamp with time zone | required |

Constraints:

- PRIMARY KEY (key)

### auth_sessions

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required; gen_random_uuid() |
| token_hash | text | required |
| student_id | integer | nullable |
| app_user_id | bigint | nullable |
| persistent | boolean | required; false |
| auth_method | text | required; 'password'::text |
| user_agent | text | nullable |
| created_at | timestamp with time zone | required; now() |
| last_seen_at | timestamp with time zone | required; now() |
| idle_expires_at | timestamp with time zone | required |
| absolute_expires_at | timestamp with time zone | required |
| revoked_at | timestamp with time zone | nullable |

Constraints:

- FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE
- CHECK ((auth_method = ANY (ARRAY['password'::text, 'google'::text])))
- CHECK (((student_id IS NULL) <> (app_user_id IS NULL)))
- PRIMARY KEY (id)
- FOREIGN KEY (student_id) REFERENCES students(id_student) ON DELETE CASCADE
- UNIQUE (token_hash)

Additional indexes:

- CREATE INDEX auth_sessions_app_user_idx ON public.auth_sessions USING btree (app_user_id) WHERE (revoked_at IS NULL)
- CREATE INDEX auth_sessions_student_idx ON public.auth_sessions USING btree (student_id) WHERE (revoked_at IS NULL)

### course_presentations

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('course_presentations_id_seq'::regclass) |
| code_module | text | required |
| code_presentation | text | required |
| module_presentation_length | integer | required |

Constraints:

- UNIQUE (code_module, code_presentation)
- PRIMARY KEY (id)

### edufusion_chat_history

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| owner_key | text | required |
| session_id | text | required |
| messages | jsonb | required; '[]'::jsonb |
| expires_at | timestamp with time zone | required |
| updated_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (owner_key, session_id)

Additional indexes:

- CREATE INDEX edufusion_chat_expiry_idx ON public.edufusion_chat_history USING btree (expires_at)

### edufusion_clock_commands

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| owner_key | text | required |
| request_key | text | required |
| command | jsonb | required |
| result | jsonb | required |
| created_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (owner_key, request_key)

### edufusion_lecture_jobs

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| owner_key | text | required |
| job_id | text | required |
| job | jsonb | required |
| created_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (owner_key, job_id)

Additional indexes:

- CREATE INDEX edufusion_lecture_jobs_job_idx ON public.edufusion_lecture_jobs USING btree (job_id)
- CREATE INDEX edufusion_lecture_jobs_saved_idx ON public.edufusion_lecture_jobs USING btree (created_at DESC)

### edufusion_lecture_quizzes

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| job_id | text | required |
| language | text | required |
| questions | jsonb | required |
| created_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (id)

Additional indexes:

- CREATE INDEX edufusion_lecture_quizzes_owner_idx ON public.edufusion_lecture_quizzes USING btree (owner_key, job_id, created_at DESC)

### edufusion_lecture_transcripts

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| job_id | text | required |
| kind | text | required |
| video_id | text | nullable |
| title | text | nullable |
| content | text | required |
| updated_at | timestamp with time zone | required; now() |
| language | text | nullable |
| mode | text | nullable |
| detected_language | text | nullable |
| format_version | text | nullable |
| youtube_url | text | nullable |

Constraints:

- CHECK ((kind = ANY (ARRAY['raw'::text, 'cleaned'::text])))
- PRIMARY KEY (job_id, kind)

Additional indexes:

- CREATE INDEX edufusion_lecture_transcripts_reuse_idx ON public.edufusion_lecture_transcripts USING btree (video_id, format_version, mode, updated_at DESC)
- CREATE INDEX edufusion_lecture_transcripts_video_idx ON public.edufusion_lecture_transcripts USING btree (video_id, updated_at DESC)

### edufusion_oral_exam_sessions

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| id_student | integer | nullable |
| user_id | integer | nullable |
| request_key | text | required |
| source | jsonb | required |
| material_title | text | required |
| context | jsonb | required |
| language | text | required |
| status | text | required; 'ready'::text |
| started_at | timestamp with time zone | nullable |
| expires_at | timestamp with time zone | nullable |
| ended_at | timestamp with time zone | nullable |
| termination_reason | text | nullable |
| evaluation | jsonb | nullable |
| evaluation_status | text | required; 'pending'::text |
| lease_token | uuid | nullable |
| lease_until | timestamp with time zone | nullable |
| created_at | timestamp with time zone | required; now() |
| updated_at | timestamp with time zone | required; now() |
| lease_client_id | uuid | nullable |
| evaluation_attempts | integer | required; 0 |
| evaluation_error | text | nullable |
| lease_client_attempt | integer | nullable |
| core_evaluation | jsonb | nullable |
| technical_interruptions | jsonb | required; '[]'::jsonb |
| feedback_token | uuid | nullable |
| feedback_until | timestamp with time zone | nullable |

Constraints:

- CHECK (((id_student IS NULL) <> (user_id IS NULL)))
- CHECK ((owner_key =
CASE
    WHEN (id_student IS NOT NULL) THEN ('student:'::text || id_student)
    ELSE ('user:'::text || user_id)
END))
- CHECK ((((started_at IS NULL) AND (expires_at IS NULL)) OR (expires_at = (started_at + '00:10:00'::interval))))
- CHECK (((status <> 'active'::text) OR ((started_at IS NOT NULL) AND (ended_at IS NULL))))
- CHECK (((ended_at IS NULL) OR (started_at IS NULL) OR ((ended_at >= started_at) AND (ended_at <= expires_at))))
- CHECK ((evaluation_status = ANY (ARRAY['pending'::text, 'ready'::text, 'failed'::text])))
- FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE
- CHECK ((language = ANY (ARRAY['en'::text, 'ar'::text])))
- UNIQUE (owner_key, request_key)
- PRIMARY KEY (id)
- CHECK ((status = ANY (ARRAY['ready'::text, 'active'::text, 'completed'::text, 'timed_out'::text, 'aborted'::text, 'failed'::text])))
- FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE

Additional indexes:

- CREATE INDEX edufusion_oral_exam_expiry ON public.edufusion_oral_exam_sessions USING btree (expires_at) WHERE (status = 'active'::text)
- CREATE UNIQUE INDEX edufusion_oral_exam_one_active ON public.edufusion_oral_exam_sessions USING btree (owner_key) WHERE (status = 'active'::text)
- CREATE INDEX edufusion_oral_exam_owner ON public.edufusion_oral_exam_sessions USING btree (owner_key, created_at DESC)

### edufusion_oral_exam_turns

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| session_id | uuid | required |
| sequence | integer | required |
| question | text | required |
| concept | text | required |
| question_type | text | required |
| difficulty | text | required |
| citations | jsonb | required |
| transcript | text | nullable |
| assessment | jsonb | nullable |
| follow_up_reason | text | nullable |
| created_at | timestamp with time zone | required; now() |
| answered_at | timestamp with time zone | nullable |
| exchanges | jsonb | required; '[]'::jsonb |
| category | text | nullable |
| concept_key | text | nullable |
| parent_sequence | integer | nullable |
| transition | text | nullable |
| grading_criteria | jsonb | nullable |

Constraints:

- CHECK ((category = ANY (ARRAY['core'::text, 'follow_up'::text, 'bonus'::text])))
- CHECK ((difficulty = ANY (ARRAY['foundation'::text, 'application'::text, 'analysis'::text])))
- PRIMARY KEY (id)
- CHECK ((question_type = ANY (ARRAY['initial'::text, 'next_topic'::text, 'follow_up'::text, 'bonus'::text])))
- CHECK ((sequence > 0))
- FOREIGN KEY (session_id) REFERENCES edufusion_oral_exam_sessions(id) ON DELETE CASCADE
- UNIQUE (session_id, sequence)
- CHECK (((grading_criteria IS NULL) OR (jsonb_typeof(grading_criteria) = 'array'::text)))

### edufusion_scenario_applications

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| revision | uuid | required |
| id_student | integer | required |
| enrollment_id | integer | required |
| applied_at | timestamp with time zone | required; clock_timestamp() |
| before_data | jsonb | required |
| scenario | jsonb | required |

Constraints:

- FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)
- FOREIGN KEY (id_student) REFERENCES students(id_student)
- PRIMARY KEY (revision)

### edufusion_student_scenarios

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_student | integer | required |
| enrollment_id | integer | required |
| data | jsonb | required |
| updated_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE
- FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE
- PRIMARY KEY (id_student, enrollment_id)

### email_verifications

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_hash | text | required |
| email | text | required |
| code_hash | text | required |
| attempts | integer | required; 0 |
| created_at | timestamp with time zone | required; now() |
| expires_at | timestamp with time zone | required |
| verified_at | timestamp with time zone | nullable |
| consumed_at | timestamp with time zone | nullable |

Constraints:

- PRIMARY KEY (id_hash)

Additional indexes:

- CREATE INDEX email_verifications_email_idx ON public.email_verifications USING btree (email, created_at DESC)
- CREATE INDEX email_verifications_expiry_idx ON public.email_verifications USING btree (expires_at)

### enrollments

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('enrollments_id_seq'::regclass) |
| id_student | integer | required |
| course_presentation_id | integer | required |
| gender | text | nullable |
| region | text | nullable |
| highest_education | text | nullable |
| imd_band | text | nullable |
| age_band | text | nullable |
| num_of_prev_attempts | integer | required; 0 |
| studied_credits | integer | required; 60 |
| disability | text | nullable |
| final_result | text | required; 'Registered'::text |
| date_registration | integer | nullable |
| date_unregistration | integer | nullable |

Constraints:

- FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id)
- UNIQUE (id_student, course_presentation_id)
- FOREIGN KEY (id_student) REFERENCES students(id_student)
- PRIMARY KEY (id)

Additional indexes:

- CREATE INDEX edufusion_enrollments_student_idx ON public.enrollments USING btree (id_student)

### learner_profiles

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| app_user_id | bigint | required |
| display_name | text | required |
| email | text | required |
| education_level | text | required |
| age_band | text | nullable |
| gender | text | nullable |
| created_at | timestamp with time zone | required; now() |

Constraints:

- CHECK ((age_band = ANY (ARRAY['under_18'::text, '18_24'::text, '25_34'::text, '35_44'::text, '45_plus'::text])))
- FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE
- CHECK (((length(btrim(display_name)) >= 1) AND (length(btrim(display_name)) <= 200)))
- CHECK ((education_level = ANY (ARRAY['school'::text, 'secondary'::text, 'university'::text, 'postgraduate'::text, 'self_learner'::text])))
- CHECK (((length(email) >= 3) AND (length(email) <= 254)))
- CHECK ((gender = ANY (ARRAY['male'::text, 'female'::text])))
- PRIMARY KEY (app_user_id)

### oauth_flows

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_hash | text | required |
| state_hash | text | required |
| intent | text | required |
| stage | text | required; 'started'::text |
| code_verifier | text | required |
| nonce | text | required |
| actor_student_id | integer | nullable |
| actor_app_user_id | bigint | nullable |
| return_to | text | nullable |
| pending_profile | jsonb | nullable |
| created_at | timestamp with time zone | required; now() |
| expires_at | timestamp with time zone | required |

Constraints:

- FOREIGN KEY (actor_app_user_id) REFERENCES app_users(id) ON DELETE CASCADE
- FOREIGN KEY (actor_student_id) REFERENCES students(id_student) ON DELETE CASCADE
- CHECK ((intent = ANY (ARRAY['login'::text, 'signup'::text, 'link'::text])))
- PRIMARY KEY (id_hash)
- CHECK ((stage = ANY (ARRAY['started'::text, 'pending_signup'::text, 'done'::text])))

Additional indexes:

- CREATE INDEX oauth_flows_expiry_idx ON public.oauth_flows USING btree (expires_at)

### predictions

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('predictions_id_seq'::regclass) |
| enrollment_id | integer | required |
| day_of_course | integer | required |
| risk_probability | numeric | required |
| risk_level | text | required |
| at_risk | boolean | required |
| threshold_used | numeric | nullable |
| recommended_action | text | nullable |
| explanation | jsonb | nullable |
| model_confidence | jsonb | nullable |
| data_completeness | jsonb | nullable |
| created_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)
- PRIMARY KEY (id)
- CHECK (((risk_probability >= (0)::numeric) AND (risk_probability <= (1)::numeric)))

Additional indexes:

- CREATE INDEX edufusion_predictions_current_idx ON public.predictions USING btree (enrollment_id, day_of_course, created_at DESC)

### student_assessments

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('student_assessments_id_seq'::regclass) |
| enrollment_id | integer | required |
| id_assessment | integer | required |
| date_submitted | integer | required |
| is_banked | boolean | required; false |
| score | numeric | nullable |

Constraints:

- FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)
- FOREIGN KEY (id_assessment) REFERENCES assessments(id_assessment)
- PRIMARY KEY (id)
- CHECK (((score >= (0)::numeric) AND (score <= (100)::numeric)))

Additional indexes:

- CREATE INDEX edufusion_assessments_enrollment_day_idx ON public.student_assessments USING btree (enrollment_id, date_submitted)

### student_vle_events

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | integer | required; nextval('student_vle_events_id_seq'::regclass) |
| enrollment_id | integer | required |
| id_site | integer | required |
| date | integer | required |
| sum_click | integer | required |

Constraints:

- FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)
- FOREIGN KEY (id_site) REFERENCES vle_sites(id_site)
- PRIMARY KEY (id)
- CHECK ((sum_click >= 0))

Additional indexes:

- CREATE INDEX edufusion_vle_enrollment_day_idx ON public.student_vle_events USING btree (enrollment_id, date)

### students

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_student | integer | required |
| student_name | text | required |
| email | text | nullable |
| pin_hash | text | required |
| created_at | timestamp with time zone | required; now() |
| pin_format | text | required; 'legacy'::text |
| is_active | boolean | required; true |

Constraints:

- PRIMARY KEY (id_student)

### vle_sites

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id_site | integer | required |
| course_presentation_id | integer | required |
| activity_type | text | required |

Constraints:

- FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id)
- PRIMARY KEY (id_site)

## Learning database

### study_attempts

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| quiz_id | uuid | required |
| lecture_id | uuid | required |
| request_key | text | required |
| answers | jsonb | required |
| feedback | jsonb | required |
| score | integer | nullable |
| total | integer | required |
| created_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id)
- UNIQUE (owner_key, request_key)
- PRIMARY KEY (id)
- FOREIGN KEY (quiz_id) REFERENCES study_quizzes(id)

### study_chunks

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| lecture_id | uuid | required |
| version | integer | required |
| id | text | required |
| text | text | required |
| section | text | required |
| ordinal | integer | required |
| embedding | ARRAY | nullable |
| embedding_model | text | nullable |

Constraints:

- CHECK (((embedding IS NULL) OR (array_length(embedding, 1) = 384)))
- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id) ON DELETE CASCADE
- PRIMARY KEY (lecture_id, version, id)

### study_jobs

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| lecture_id | uuid | required |
| version | integer | required |
| kind | text | required |
| request_key | text | required |
| payload | jsonb | required; '{}'::jsonb |
| status | text | required; 'queued'::text |
| stage | text | required; 'queued'::text |
| attempts | integer | required; 0 |
| available_at | timestamp with time zone | required; now() |
| lease_until | timestamp with time zone | nullable |
| lease_token | uuid | nullable |
| result | jsonb | nullable |
| error | text | nullable |
| created_at | timestamp with time zone | required; now() |
| updated_at | timestamp with time zone | required; now() |
| retry_count | integer | required; 0 |

Constraints:

- CHECK ((kind = ANY (ARRAY['prepare'::text, 'chat'::text, 'quiz'::text])))
- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id)
- UNIQUE (owner_key, request_key)
- PRIMARY KEY (id)
- CHECK ((retry_count >= 0))
- CHECK ((status = ANY (ARRAY['queued'::text, 'running'::text, 'completed'::text, 'failed'::text, 'cancelled'::text])))

Additional indexes:

- CREATE INDEX study_jobs_dispatch_idx ON public.study_jobs USING btree (status, available_at, lease_until)
- CREATE INDEX study_jobs_owner_idx ON public.study_jobs USING btree (owner_key, created_at)

### study_lectures

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| source_key | text | required |
| youtube_url | text | required |
| language | text | required |
| title | text | required |
| version | integer | required; 1 |
| status | text | required; 'queued'::text |
| stage | text | required; 'queued'::text |
| raw_transcript | text | nullable |
| transcript | text | nullable |
| summary | text | nullable |
| sections | jsonb | required; '[]'::jsonb |
| concepts | jsonb | required; '[]'::jsonb |
| provider_job_id | text | nullable |
| error | text | nullable |
| created_at | timestamp with time zone | required; now() |
| updated_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (id)
- UNIQUE (source_key)
- CHECK ((status = ANY (ARRAY['queued'::text, 'processing'::text, 'ready'::text, 'failed'::text])))

### study_members

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| owner_key | text | required |
| lecture_id | uuid | required |
| enrollment_id | integer | nullable |
| title | text | nullable |
| created_at | timestamp with time zone | required; now() |
| removed_at | timestamp with time zone | nullable |

Constraints:

- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id)
- PRIMARY KEY (owner_key, lecture_id)

### study_messages

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| lecture_id | uuid | required |
| version | integer | required |
| job_id | uuid | required |
| question | text | required |
| answer | text | nullable |
| citations | jsonb | required; '[]'::jsonb |
| created_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (job_id) REFERENCES study_jobs(id)
- UNIQUE (job_id)
- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id)
- PRIMARY KEY (id)

Additional indexes:

- CREATE INDEX study_messages_scope_idx ON public.study_messages USING btree (owner_key, lecture_id, version, created_at)

### study_quizzes

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | uuid | required |
| owner_key | text | required |
| lecture_id | uuid | required |
| version | integer | required |
| questions | jsonb | required |
| created_at | timestamp with time zone | required; now() |

Constraints:

- FOREIGN KEY (id) REFERENCES study_jobs(id)
- FOREIGN KEY (lecture_id) REFERENCES study_lectures(id)
- PRIMARY KEY (id)

### study_usage

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| owner_key | text | required |
| day | date | required |
| kind | text | required |
| requests | integer | required |

Constraints:

- CHECK ((kind = ANY (ARRAY['prepare'::text, 'chat'::text, 'quiz'::text])))
- PRIMARY KEY (owner_key, day, kind)
- CHECK ((requests >= 0))

### study_workers

| Column | SQL type | Nullable and default |
| --- | --- | --- |
| id | text | required |
| heartbeat_at | timestamp with time zone | required; now() |

Constraints:

- PRIMARY KEY (id)

[Documentation index](../README.md)
