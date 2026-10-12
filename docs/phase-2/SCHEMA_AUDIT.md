# Phase 2 — exact schema audit (2026-10-12)

## Evidence boundary

Read-only Render catalog and aggregate queries against PostgreSQL 18.6 establish the current public-schema baseline. The verified October 10 encrypted snapshot supplies schema-only DDL and a private isolated restore. Neither latest GitHub source nor the original migrations alone establish the live schema. Catalog metadata, aggregate counts and SQL definitions are recorded here; no student rows, secrets, PIN hashes, transcripts, backup contents or private keys are included. The read-only catalog/count queries are separate snapshots, not a substitute for a fresh consistent backup.

Reviewed parent: `458483f3ade079d982764d948c9a54b254f90086` (unpublished Dokploy preparation), containing merged secure main `202e095c9ceaa937899ec4bad72a060bd7113492`. Authoritative roadmap: [original Phase 2](../dokploy/ASTRA_ORIGINAL_PLAN.md). Phase 0/1 evidence: [baseline](../security/PHASE_0_1_BASELINE.md), [implementation](../security/PHASE_0_1_IMPLEMENTATION_REPORT.md), [operational gates](../security/PHASE_0_OPERATIONAL_GATES_REPORT.md). Later local recovery evidence is reconciled in [the Phase 2 report](PHASE_2_IMPLEMENTATION_REPORT.md), without overwriting historical reports.

## Exact inventory

| Object | Existing production / restored baseline | Candidate after explicit isolated upgrade |
|---|---:|---:|
| Public tables | 24 | 24 |
| Public views | 1 | 1 |
| Table columns | 182 | 185 |
| Columns including view | 195 | 198 |
| Constraints including named PG18 NOT NULL | 190 | 193 |
| Primary / foreign / unique / check / not-null | 23 / 21 / 9 / 22 / 115 | 23 / 21 / 9 / 25 / 115 |
| Indexes | 49 | 49 |
| Sequences | 8 | 8 |
| Main migration ledger entries | 13 | 14 |
| Academic/source rows changed | 0 | 0 |

The sole main-schema delta is `014_schema_integrity.sql`: three nullable ledger metadata columns and three validated checks. Group roles/grants are a separate manually reviewed staging provisioning operation, not a migration or startup side effect. Optional learning SQL is in a separate database and is not part of these 24 tables.

Machine-readable exact inventory: [columns/types/nullability/defaults](catalog-columns.json), [all constraints and FK actions](catalog-constraints.json), [all index definitions](catalog-indexes.json), [views/owners/ledger timestamps](catalog.json), [exact sequence bounds and ACLs](catalog-sequences-and-acls.json), [aggregate counts and sequence state](catalog-counts-and-sequence-state.json). All observed constraints are validated and all indexes valid/ready. No public user triggers, custom functions or RLS policies were observed; only plpgsql extension 1.0. UTF8, libc en_US.UTF8, collation version 2.36 and UTC must be reconciled on Linux.

## Ranked findings

| Severity | Finding / root cause | Phase 2 response / remaining gate |
|---|---|---|
| HIGH | Historic bootstrap is incomplete: 20 tables, no view, 39 indexes; production has 24/1/49. Original SQL uses different key widths, timestamp types, defaults/nullability and numeric precision. | New pinned schema-only baseline reproduces actual schema on an empty database. No original migration rewrite or implicit reconciliation of existing data. |
| HIGH | Filename-only ledger cannot detect source edits or unknown migration content. Duplicate 007/012 prefixes and absent 009 make arithmetic migration counting unsafe. | Exact filename list, normalized-LF SHA256 manifests, explicit grandfathered duplicate pairs, unknown/order rejection, additive ledger metadata. Legacy attestation does not prove historical executed SQL bytes. |
| HIGH | All public objects owned by login edufusion_db_user; that role has CREATEDB/CREATEROLE. Runtime and migration boundaries were not separate. | Tested staging NOLOGIN groups and explicit table/column grants; live credentials, ownership transfer and ACL adoption remain UNVERIFIED/unexecuted. |
| HIGH | Automatic deploy-time migration and incomplete readiness can mismatch application/schema. Legacy Render start command still includes migrate. | CLI defaults to read-only plan; explicit apply+expected DB; container boot stays migration-free. New production readiness needs 014 and matching manifests/catalog. Future approved rollout must remove old hosting startup migration assumptions. |
| MEDIUM | 12 of 21 FKs lack a leading supporting index. | Record exact list below. No indiscriminate indexes on small/inactive tables; measure queries/locks and approve future additive indexes independently. |
| MEDIUM | Several business invariants are enforced by callers, not cross-table constraints: assessment/VLE course alignment, scenario student/enrollment alignment; demo_enrollments has no PK/FK. | Read-only aggregate scans returned zero mismatches. No blind historical repairs, validation locks or identity assumptions. Future constraints require writer review and separately approved scans. |
| MEDIUM | Predictions lack explicit probability/threshold range checks. | Zero current out-of-range/NaN aggregates observed. Do NOT impose threshold<=1: existing numerical regression tests intentionally use threshold 1.1. Model/rounding/feature semantics unchanged. |
| MEDIUM | owner_key is polymorphic text in caches, sessions use mixed student/app-user identity, students.user_id has zero linked rows. JSONB may contain private payloads. | Retain Phase 1 ownership/privacy filters and source records. No canonical remapping/RLS/workspace schema until Phase 3/6. DB roles limit trust by service, not per student. |
| MEDIUM | Existing learning/visual-notes/Mongo/Qdrant state is outside the main 24-table recovery proof. | Existing unhashed learning upgrades fail closed pending a separate catalog audit. Preserve provider state; no empty-store replacement or recovery claim. |
| HIGH operational | October 28 expiry and recurring backups are unresolved despite a verified October 10 snapshot. | Separate continuity/fresh-backup/scheduling approval; no hosting changes under Phase 2. |

## Reproducibility and migration history

Original SQL executed in an isolated native PG18.4 database gives 20 tables and 39 indexes. Missing tables: admin_actions, chat_sessions, demo_enrollments, system_settings. Missing view: prediction_base_view. The measured comparison records 25 absent columns (including absent-table columns) and 43 existing columns with type/nullability/default/precision differences in [original-bootstrap-drift.json](original-bootstrap-drift.json). Production-specific uniqueness on predictions(enrollment_id,day_of_course) is required by the existing Predict ON CONFLICT upsert. The schema snapshot preserves it.

The exact existing ledger below is keyed by full filename. Historical application order is retained, including lecture-library after oral-grounding on October 1. New work uses sorted filenames and fails for a new earlier pending filename. No renumbering or 009/013 invention.

| Filename | Existing applied_at |
|---|---|
| 001_core.sql | 2026-09-27T12:11:29.931001+00:00 |
| 002_gateway_state.sql | 2026-09-27T12:11:29.931001+00:00 |
| 003_clock_commands.sql | 2026-09-27T12:11:29.931001+00:00 |
| 004_pin_format.sql | 2026-09-27T12:11:29.931001+00:00 |
| 005_oral_exam.sql | 2026-09-28T19:40:07.032129+00:00 |
| 006_lecture_tools.sql | 2026-09-29T20:45:24.169706+00:00 |
| 007_oral_exam_connection.sql | 2026-09-30T17:33:53.28405+00:00 |
| 007_oral_exam_conversation.sql | 2026-09-30T17:33:53.28405+00:00 |
| 008_oral_exam_connection_attempt.sql | 2026-09-30T17:33:53.28405+00:00 |
| 010_scenario_applications.sql | 2026-10-01T06:17:28.622424+00:00 |
| 011_oral_exam_evaluation.sql | 2026-10-01T16:54:29.134449+00:00 |
| 012_lecture_library.sql | 2026-10-01T22:10:55.228256+00:00 |
| 012_oral_exam_grounding.sql | 2026-10-01T19:15:36.690899+00:00 |

## Tables, columns, keys and indexes

### academic_clocks

KEEP. Explicit admin/current-day writer only; preserve is_running/speed and existing time semantics. Observed rows: 22. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('academic_clocks_id_seq'::regclass) |
| course_presentation_id | bigint | NO | — |
| current_day | integer | NO | 0 |
| max_day | integer | NO | — |
| is_running | boolean | NO | false |
| speed_minutes_per_day | integer | NO | 5 |
| last_tick_at | timestamp without time zone | YES | — |
| updated_at | timestamp without time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `academic_clocks_check`: `CHECK ((current_day <= max_day))`
- `academic_clocks_course_presentation_id_fkey`: `FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id) ON DELETE CASCADE`
- `academic_clocks_course_presentation_id_key`: `UNIQUE (course_presentation_id)`
- `academic_clocks_current_day_check`: `CHECK ((current_day >= 0))`
- `academic_clocks_max_day_check`: `CHECK ((max_day > 0))`
- `academic_clocks_pkey`: `PRIMARY KEY (id)`

Indexes:

- `academic_clocks_course_presentation_id_key`: `CREATE UNIQUE INDEX academic_clocks_course_presentation_id_key ON public.academic_clocks USING btree (course_presentation_id)`
- `academic_clocks_pkey`: `CREATE UNIQUE INDEX academic_clocks_pkey ON public.academic_clocks USING btree (id)`

### admin_actions

KEEP / investigate consumers. No automatic backfill or runtime DML grant. Observed rows: 0. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('admin_actions_id_seq'::regclass) |
| admin_user_id | bigint | YES | — |
| action_type | character varying(100) | NO | — |
| target_table | character varying(100) | YES | — |
| target_id | character varying(100) | YES | — |
| details | jsonb | YES | — |
| created_at | timestamp without time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `admin_actions_admin_user_id_fkey`: `FOREIGN KEY (admin_user_id) REFERENCES app_users(id) ON DELETE SET NULL`
- `admin_actions_pkey`: `PRIMARY KEY (id)`

Indexes:

- `admin_actions_pkey`: `CREATE UNIQUE INDEX admin_actions_pkey ON public.admin_actions USING btree (id)`

### app_users

KEEP. Existing staff identity/status/role constraint; canonical identity remains Phase 3. Observed rows: 1. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('app_users_id_seq'::regclass) |
| username | character varying(100) | NO | — |
| password_hash | text | NO | — |
| role | character varying(20) | NO | — |
| is_active | boolean | NO | true |
| created_at | timestamp without time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `app_users_pkey`: `PRIMARY KEY (id)`
- `app_users_role_check`: `CHECK (((role)::text = ANY (ARRAY[('student'::character varying)::text, ('admin'::character varying)::text, ('advisor'::character varying)::text])))`
- `app_users_username_key`: `UNIQUE (username)`

Indexes:

- `app_users_pkey`: `CREATE UNIQUE INDEX app_users_pkey ON public.app_users USING btree (id)`
- `app_users_username_key`: `CREATE UNIQUE INDEX app_users_username_key ON public.app_users USING btree (username)`

### assessments

KEEP protected source. No runtime/provider DML. Observed rows: 206. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id_assessment | integer | NO | — |
| course_presentation_id | bigint | NO | — |
| assessment_type | character varying(20) | NO | — |
| date | integer | YES | — |
| weight | numeric(6,2) | YES | — |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `assessments_course_presentation_id_fkey`: `FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id) ON DELETE CASCADE`
- `assessments_pkey`: `PRIMARY KEY (id_assessment)`

Indexes:

- `assessments_pkey`: `CREATE UNIQUE INDEX assessments_pkey ON public.assessments USING btree (id_assessment)`

### chat_sessions

KEEP / legacy investigate. Separate from owner-key chat history; no session redesign. Observed rows: 0. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| session_id | character varying(150) | NO | — |
| user_id | bigint | YES | — |
| id_student | integer | YES | — |
| created_at | timestamp without time zone | NO | now() |
| expires_at | timestamp without time zone | YES | — |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `chat_sessions_id_student_fkey`: `FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE`
- `chat_sessions_pkey`: `PRIMARY KEY (session_id)`
- `chat_sessions_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE`

Indexes:

- `chat_sessions_pkey`: `CREATE UNIQUE INDEX chat_sessions_pkey ON public.chat_sessions USING btree (session_id)`

### course_presentations

KEEP protected course reference; existing PK/unique/length check. Observed rows: 22. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('course_presentations_id_seq'::regclass) |
| code_module | character varying(10) | NO | — |
| code_presentation | character varying(10) | NO | — |
| module_presentation_length | integer | NO | — |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `course_presentations_code_module_code_presentation_key`: `UNIQUE (code_module, code_presentation)`
- `course_presentations_module_presentation_length_check`: `CHECK ((module_presentation_length > 0))`
- `course_presentations_pkey`: `PRIMARY KEY (id)`

Indexes:

- `course_presentations_code_module_code_presentation_key`: `CREATE UNIQUE INDEX course_presentations_code_module_code_presentation_key ON public.course_presentations USING btree (code_module, code_presentation)`
- `course_presentations_pkey`: `CREATE UNIQUE INDEX course_presentations_pkey ON public.course_presentations USING btree (id)`

### demo_enrollments

KEEP / investigate. No PK/FK currently; do not invent or remove rows. Observed rows: 150. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| enrollment_id | bigint | YES | — |
| id_student | integer | YES | — |
| course_presentation_id | bigint | YES | — |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- None.

Indexes:

- None.

### edufusion_chat_history

KEEP. owner_key + session_id; provenance filtering remains in merged gateway logic. Observed rows: 5. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| owner_key | text | NO | — |
| session_id | text | NO | — |
| messages | jsonb | NO | '[]'::jsonb |
| expires_at | timestamp with time zone | NO | — |
| updated_at | timestamp with time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `edufusion_chat_history_pkey`: `PRIMARY KEY (owner_key, session_id)`

Indexes:

- `edufusion_chat_expiry_idx`: `CREATE INDEX edufusion_chat_expiry_idx ON public.edufusion_chat_history USING btree (expires_at)`
- `edufusion_chat_history_pkey`: `CREATE UNIQUE INDEX edufusion_chat_history_pkey ON public.edufusion_chat_history USING btree (owner_key, session_id)`

### edufusion_clock_commands

KEEP command idempotency JSON and existing owner isolation. Observed rows: 1. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| owner_key | text | NO | — |
| request_key | text | NO | — |
| command | jsonb | NO | — |
| result | jsonb | NO | — |
| created_at | timestamp with time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `edufusion_clock_commands_pkey`: `PRIMARY KEY (owner_key, request_key)`

Indexes:

- `edufusion_clock_commands_pkey`: `CREATE UNIQUE INDEX edufusion_clock_commands_pkey ON public.edufusion_clock_commands USING btree (owner_key, request_key)`

### edufusion_lecture_jobs

KEEP. Gateway job JSON is not a full backup of provider files/state. Observed rows: 11. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| owner_key | text | NO | — |
| job_id | text | NO | — |
| job | jsonb | NO | — |
| created_at | timestamp with time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `edufusion_lecture_jobs_pkey`: `PRIMARY KEY (owner_key, job_id)`

Indexes:

- `edufusion_lecture_jobs_job_idx`: `CREATE INDEX edufusion_lecture_jobs_job_idx ON public.edufusion_lecture_jobs USING btree (job_id)`
- `edufusion_lecture_jobs_pkey`: `CREATE UNIQUE INDEX edufusion_lecture_jobs_pkey ON public.edufusion_lecture_jobs USING btree (owner_key, job_id)`
- `edufusion_lecture_jobs_saved_idx`: `CREATE INDEX edufusion_lecture_jobs_saved_idx ON public.edufusion_lecture_jobs USING btree (created_at DESC)`

### edufusion_lecture_quizzes

KEEP. Existing owner/job cache and retention logic. Observed rows: 6. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id | uuid | NO | — |
| owner_key | text | NO | — |
| job_id | text | NO | — |
| language | text | NO | — |
| questions | jsonb | NO | — |
| created_at | timestamp with time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `edufusion_lecture_quizzes_pkey`: `PRIMARY KEY (id)`

Indexes:

- `edufusion_lecture_quizzes_owner_idx`: `CREATE INDEX edufusion_lecture_quizzes_owner_idx ON public.edufusion_lecture_quizzes USING btree (owner_key, job_id, created_at DESC)`
- `edufusion_lecture_quizzes_pkey`: `CREATE UNIQUE INDEX edufusion_lecture_quizzes_pkey ON public.edufusion_lecture_quizzes USING btree (id)`

### edufusion_lecture_transcripts

KEEP. Existing global cache key/visibility rules unchanged; no reindex/backfill. Observed rows: 5. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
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

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `edufusion_lecture_transcripts_kind_check`: `CHECK ((kind = ANY (ARRAY['raw'::text, 'cleaned'::text])))`
- `edufusion_lecture_transcripts_pkey`: `PRIMARY KEY (job_id, kind)`

Indexes:

- `edufusion_lecture_transcripts_pkey`: `CREATE UNIQUE INDEX edufusion_lecture_transcripts_pkey ON public.edufusion_lecture_transcripts USING btree (job_id, kind)`
- `edufusion_lecture_transcripts_reuse_idx`: `CREATE INDEX edufusion_lecture_transcripts_reuse_idx ON public.edufusion_lecture_transcripts USING btree (video_id, format_version, mode, updated_at DESC)`
- `edufusion_lecture_transcripts_video_idx`: `CREATE INDEX edufusion_lecture_transcripts_video_idx ON public.edufusion_lecture_transcripts USING btree (video_id, updated_at DESC)`

### edufusion_oral_exam_sessions

KEEP. Preserve owner XOR/check, leases, feedback/evaluation and fixed exam timing. Observed rows: 23. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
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

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `edufusion_oral_exam_sessions_check`: `CHECK (((id_student IS NULL) <> (user_id IS NULL)))`
- `edufusion_oral_exam_sessions_check1`: `CHECK ((owner_key = CASE WHEN (id_student IS NOT NULL) THEN ('student:'::text || id_student) ELSE ('user:'::text || user_id) END))`
- `edufusion_oral_exam_sessions_check2`: `CHECK ((((started_at IS NULL) AND (expires_at IS NULL)) OR (expires_at = (started_at + '00:10:00'::interval))))`
- `edufusion_oral_exam_sessions_check3`: `CHECK (((status <> 'active'::text) OR ((started_at IS NOT NULL) AND (ended_at IS NULL))))`
- `edufusion_oral_exam_sessions_check4`: `CHECK (((ended_at IS NULL) OR (started_at IS NULL) OR ((ended_at >= started_at) AND (ended_at <= expires_at))))`
- `edufusion_oral_exam_sessions_evaluation_status_check`: `CHECK ((evaluation_status = ANY (ARRAY['pending'::text, 'ready'::text, 'failed'::text])))`
- `edufusion_oral_exam_sessions_id_student_fkey`: `FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE`
- `edufusion_oral_exam_sessions_language_check`: `CHECK ((language = ANY (ARRAY['en'::text, 'ar'::text])))`
- `edufusion_oral_exam_sessions_owner_key_request_key_key`: `UNIQUE (owner_key, request_key)`
- `edufusion_oral_exam_sessions_pkey`: `PRIMARY KEY (id)`
- `edufusion_oral_exam_sessions_status_check`: `CHECK ((status = ANY (ARRAY['ready'::text, 'active'::text, 'completed'::text, 'timed_out'::text, 'aborted'::text, 'failed'::text])))`
- `edufusion_oral_exam_sessions_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE`

Indexes:

- `edufusion_oral_exam_expiry`: `CREATE INDEX edufusion_oral_exam_expiry ON public.edufusion_oral_exam_sessions USING btree (expires_at) WHERE (status = 'active'::text)`
- `edufusion_oral_exam_one_active`: `CREATE UNIQUE INDEX edufusion_oral_exam_one_active ON public.edufusion_oral_exam_sessions USING btree (owner_key) WHERE (status = 'active'::text)`
- `edufusion_oral_exam_owner`: `CREATE INDEX edufusion_oral_exam_owner ON public.edufusion_oral_exam_sessions USING btree (owner_key, created_at DESC)`
- `edufusion_oral_exam_sessions_owner_key_request_key_key`: `CREATE UNIQUE INDEX edufusion_oral_exam_sessions_owner_key_request_key_key ON public.edufusion_oral_exam_sessions USING btree (owner_key, request_key)`
- `edufusion_oral_exam_sessions_pkey`: `CREATE UNIQUE INDEX edufusion_oral_exam_sessions_pkey ON public.edufusion_oral_exam_sessions USING btree (id)`

### edufusion_oral_exam_turns

KEEP. Preserve grading criteria JSON array, sequence and session FK. Observed rows: 87. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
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

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `edufusion_oral_exam_turns_category_check`: `CHECK ((category = ANY (ARRAY['core'::text, 'follow_up'::text, 'bonus'::text])))`
- `edufusion_oral_exam_turns_difficulty_check`: `CHECK ((difficulty = ANY (ARRAY['foundation'::text, 'application'::text, 'analysis'::text])))`
- `edufusion_oral_exam_turns_pkey`: `PRIMARY KEY (id)`
- `edufusion_oral_exam_turns_question_type_check`: `CHECK ((question_type = ANY (ARRAY['initial'::text, 'next_topic'::text, 'follow_up'::text, 'bonus'::text])))`
- `edufusion_oral_exam_turns_sequence_check`: `CHECK ((sequence > 0))`
- `edufusion_oral_exam_turns_session_id_fkey`: `FOREIGN KEY (session_id) REFERENCES edufusion_oral_exam_sessions(id) ON DELETE CASCADE`
- `edufusion_oral_exam_turns_session_id_sequence_key`: `UNIQUE (session_id, sequence)`
- `oral_exam_grading_criteria_array`: `CHECK (((grading_criteria IS NULL) OR (jsonb_typeof(grading_criteria) = 'array'::text)))`

Indexes:

- `edufusion_oral_exam_turns_pkey`: `CREATE UNIQUE INDEX edufusion_oral_exam_turns_pkey ON public.edufusion_oral_exam_turns USING btree (id)`
- `edufusion_oral_exam_turns_session_id_sequence_key`: `CREATE UNIQUE INDEX edufusion_oral_exam_turns_session_id_sequence_key ON public.edufusion_oral_exam_turns USING btree (session_id, sequence)`

### edufusion_scenario_applications

KEEP immutable historical evidence. Two rows, no undo/delete/reapply; deny both runtime roles DML. Observed rows: 2. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| revision | uuid | NO | — |
| id_student | integer | NO | — |
| enrollment_id | integer | NO | — |
| applied_at | timestamp with time zone | NO | clock_timestamp() |
| before_data | jsonb | NO | — |
| scenario | jsonb | NO | — |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `edufusion_scenario_applications_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)`
- `edufusion_scenario_applications_id_student_fkey`: `FOREIGN KEY (id_student) REFERENCES students(id_student)`
- `edufusion_scenario_applications_pkey`: `PRIMARY KEY (revision)`

Indexes:

- `edufusion_scenario_applications_pkey`: `CREATE UNIQUE INDEX edufusion_scenario_applications_pkey ON public.edufusion_scenario_applications USING btree (revision)`

### edufusion_schema_migrations

KEEP + MODIFY via new 014 only. Add checksums/provenance/verification timestamp, preserve 13 names and applied_at. Observed rows: 13. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| name | text | NO | — |
| applied_at | timestamp with time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `edufusion_schema_migrations_pkey`: `PRIMARY KEY (name)`

Indexes:

- `edufusion_schema_migrations_pkey`: `CREATE UNIQUE INDEX edufusion_schema_migrations_pkey ON public.edufusion_schema_migrations USING btree (name)`

### edufusion_student_scenarios

KEEP. Hypothetical create/evaluate/delete only; no authoritative apply operation. Observed rows: 2. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id_student | integer | NO | — |
| enrollment_id | integer | NO | — |
| data | jsonb | NO | — |
| updated_at | timestamp with time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `edufusion_student_scenarios_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE`
- `edufusion_student_scenarios_id_student_fkey`: `FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE`
- `edufusion_student_scenarios_pkey`: `PRIMARY KEY (id_student, enrollment_id)`

Indexes:

- `edufusion_student_scenarios_pkey`: `CREATE UNIQUE INDEX edufusion_student_scenarios_pkey ON public.edufusion_student_scenarios USING btree (id_student, enrollment_id)`

### enrollments

KEEP protected source; no public onboarding or bulk modification. Observed rows: 32606. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('enrollments_id_seq'::regclass) |
| id_student | integer | NO | — |
| course_presentation_id | bigint | NO | — |
| gender | character varying(5) | YES | — |
| region | character varying(100) | YES | — |
| highest_education | character varying(100) | YES | — |
| imd_band | character varying(50) | YES | — |
| age_band | character varying(50) | YES | — |
| num_of_prev_attempts | integer | YES | — |
| studied_credits | integer | YES | — |
| disability | character varying(5) | YES | — |
| final_result | character varying(30) | YES | — |
| date_registration | integer | YES | — |
| date_unregistration | integer | YES | — |
| created_at | timestamp without time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `enrollments_course_presentation_id_fkey`: `FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id) ON DELETE CASCADE`
- `enrollments_id_student_course_presentation_id_key`: `UNIQUE (id_student, course_presentation_id)`
- `enrollments_id_student_fkey`: `FOREIGN KEY (id_student) REFERENCES students(id_student) ON DELETE CASCADE`
- `enrollments_pkey`: `PRIMARY KEY (id)`

Indexes:

- `edufusion_enrollments_student_idx`: `CREATE INDEX edufusion_enrollments_student_idx ON public.enrollments USING btree (id_student)`
- `enrollments_id_student_course_presentation_id_key`: `CREATE UNIQUE INDEX enrollments_id_student_course_presentation_id_key ON public.enrollments USING btree (id_student, course_presentation_id)`
- `enrollments_pkey`: `CREATE UNIQUE INDEX enrollments_pkey ON public.enrollments USING btree (id)`

### predictions

KEEP. Existing real-prediction upsert and numeric(6,4) semantics; secured Predict sole configured result writer. Observed rows: 768. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('predictions_id_seq'::regclass) |
| enrollment_id | bigint | NO | — |
| day_of_course | integer | NO | — |
| risk_probability | numeric(6,4) | NO | — |
| risk_level | character varying(20) | NO | — |
| at_risk | boolean | NO | — |
| threshold_used | numeric(6,4) | NO | — |
| recommended_action | text | YES | — |
| explanation | jsonb | YES | — |
| model_confidence | jsonb | YES | — |
| data_completeness | jsonb | YES | — |
| source | character varying(30) | NO | 'model'::character varying |
| created_at | timestamp without time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `predictions_enrollment_id_day_of_course_key`: `UNIQUE (enrollment_id, day_of_course)`
- `predictions_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE`
- `predictions_pkey`: `PRIMARY KEY (id)`
- `predictions_risk_level_check`: `CHECK (((risk_level)::text = ANY (ARRAY[('LOW'::character varying)::text, ('MEDIUM'::character varying)::text, ('HIGH'::character varying)::text])))`

Indexes:

- `edufusion_predictions_current_idx`: `CREATE INDEX edufusion_predictions_current_idx ON public.predictions USING btree (enrollment_id, day_of_course, created_at DESC)`
- `idx_predictions_enrollment_day`: `CREATE INDEX idx_predictions_enrollment_day ON public.predictions USING btree (enrollment_id, day_of_course DESC)`
- `predictions_enrollment_id_day_of_course_key`: `CREATE UNIQUE INDEX predictions_enrollment_id_day_of_course_key ON public.predictions USING btree (enrollment_id, day_of_course)`
- `predictions_pkey`: `CREATE UNIQUE INDEX predictions_pkey ON public.predictions USING btree (id)`

### student_assessments

KEEP protected source; score/FK checks retained. Observed rows: 847. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('student_assessments_id_seq'::regclass) |
| enrollment_id | bigint | NO | — |
| id_assessment | integer | NO | — |
| date_submitted | integer | NO | — |
| is_banked | boolean | YES | false |
| score | numeric(5,2) | YES | — |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `student_assessments_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE`
- `student_assessments_enrollment_id_id_assessment_key`: `UNIQUE (enrollment_id, id_assessment)`
- `student_assessments_id_assessment_fkey`: `FOREIGN KEY (id_assessment) REFERENCES assessments(id_assessment) ON DELETE CASCADE`
- `student_assessments_pkey`: `PRIMARY KEY (id)`
- `student_assessments_score_check`: `CHECK (((score >= (0)::numeric) AND (score <= (100)::numeric)))`

Indexes:

- `edufusion_assessments_enrollment_day_idx`: `CREATE INDEX edufusion_assessments_enrollment_day_idx ON public.student_assessments USING btree (enrollment_id, date_submitted)`
- `idx_student_assessments_enrollment_day`: `CREATE INDEX idx_student_assessments_enrollment_day ON public.student_assessments USING btree (enrollment_id, date_submitted)`
- `student_assessments_enrollment_id_id_assessment_key`: `CREATE UNIQUE INDEX student_assessments_enrollment_id_id_assessment_key ON public.student_assessments USING btree (enrollment_id, id_assessment)`
- `student_assessments_pkey`: `CREATE UNIQUE INDEX student_assessments_pkey ON public.student_assessments USING btree (id)`

### student_vle_events

KEEP protected source; nonnegative clicks/FKs retained. Observed rows: 49578. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id | bigint | NO | nextval('student_vle_events_id_seq'::regclass) |
| enrollment_id | bigint | NO | — |
| id_site | integer | NO | — |
| date | integer | NO | — |
| sum_click | integer | NO | — |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `student_vle_events_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE`
- `student_vle_events_id_site_fkey`: `FOREIGN KEY (id_site) REFERENCES vle_sites(id_site) ON DELETE CASCADE`
- `student_vle_events_pkey`: `PRIMARY KEY (id)`
- `student_vle_events_sum_click_check`: `CHECK ((sum_click >= 0))`

Indexes:

- `edufusion_vle_enrollment_day_idx`: `CREATE INDEX edufusion_vle_enrollment_day_idx ON public.student_vle_events USING btree (enrollment_id, date)`
- `idx_student_vle_enrollment_day`: `CREATE INDEX idx_student_vle_enrollment_day ON public.student_vle_events USING btree (enrollment_id, date)`
- `idx_student_vle_site`: `CREATE INDEX idx_student_vle_site ON public.student_vle_events USING btree (id_site)`
- `student_vle_events_pkey`: `CREATE UNIQUE INDEX student_vle_events_pkey ON public.student_vle_events USING btree (id)`

### students

KEEP. Existing legitimate PIN upgrade only; no mapping/reset. students.user_id reconciliation belongs Phase 3. Observed rows: 28798. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id_student | integer | NO | — |
| user_id | bigint | YES | — |
| student_name | character varying(150) | YES | — |
| email | character varying(150) | YES | — |
| pin_hash | text | YES | — |
| created_at | timestamp without time zone | NO | now() |
| pin_format | text | NO | 'legacy'::text |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `students_pkey`: `PRIMARY KEY (id_student)`
- `students_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE SET NULL`
- `students_user_id_key`: `UNIQUE (user_id)`

Indexes:

- `students_pkey`: `CREATE UNIQUE INDEX students_pkey ON public.students USING btree (id_student)`
- `students_user_id_key`: `CREATE UNIQUE INDEX students_user_id_key ON public.students USING btree (user_id)`

### system_settings

KEEP / investigate. No runtime write privilege or new product settings. Observed rows: 0. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| key | character varying(100) | NO | — |
| value | text | NO | — |
| updated_at | timestamp without time zone | NO | now() |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `system_settings_pkey`: `PRIMARY KEY (key)`

Indexes:

- `system_settings_pkey`: `CREATE UNIQUE INDEX system_settings_pkey ON public.system_settings USING btree (key)`

### vle_sites

KEEP protected reference; retain week fields and course relationship. Observed rows: 6364. Owner: edufusion_db_user; no RLS.

| Column | SQL type / size | Nullable | Default |
|---|---|---|---|
| id_site | integer | NO | — |
| course_presentation_id | bigint | NO | — |
| activity_type | character varying(100) | NO | — |
| week_from | integer | YES | — |
| week_to | integer | YES | — |

Keys and checks (named NOT NULL definitions are in the JSON catalog):

- `vle_sites_course_presentation_id_fkey`: `FOREIGN KEY (course_presentation_id) REFERENCES course_presentations(id) ON DELETE CASCADE`
- `vle_sites_pkey`: `PRIMARY KEY (id_site)`

Indexes:

- `vle_sites_pkey`: `CREATE UNIQUE INDEX vle_sites_pkey ON public.vle_sites USING btree (id_site)`

## View, sequences and privileges

`prediction_base_view` joins enrollments, students, course_presentations and academic_clocks, exposes 13 columns, and is consumed by Predict feature loading. The exact definition is in catalog.json; no materialization, replacement, feature reordering or precision change. All eight sequences are bigint, start/min 1, max 9223372036854775807, increment/cache 1 and NO CYCLE. Exact textual bounds avoid JavaScript integer rounding; current last_value/is_called are evidence, never bootstrap seed values. Original sequence OWNED BY relationships are retained in production-baseline.sql; isolated upgrades preserved all eight states.

Public schema grants USAGE/CREATE only to the owner; PUBLIC schema CREATE was not observed. PUBLIC database defaults allow CONNECT/TEMPORARY; the login owner can CREATE. There were no observed role memberships. Relation ACLs are null: the owner has inherent privileges, not a least-privilege runtime group. Do not mistake current-owner has_schema_privilege for PUBLIC privileges. Runtime role provisioning is only tested under explicit SET ROLE in synthetic databases; secure real LOGIN provisioning and existing-object ownership transfer remain a separate staging gate.

## Missing FK indexes

- admin_actions.admin_user_id (`admin_actions_admin_user_id_fkey`).
- assessments.course_presentation_id (`assessments_course_presentation_id_fkey`).
- chat_sessions.id_student (`chat_sessions_id_student_fkey`).
- chat_sessions.user_id (`chat_sessions_user_id_fkey`).
- edufusion_oral_exam_sessions.id_student (`edufusion_oral_exam_sessions_id_student_fkey`).
- edufusion_oral_exam_sessions.user_id (`edufusion_oral_exam_sessions_user_id_fkey`).
- edufusion_scenario_applications.enrollment_id (`edufusion_scenario_applications_enrollment_id_fkey`).
- edufusion_scenario_applications.id_student (`edufusion_scenario_applications_id_student_fkey`).
- edufusion_student_scenarios.enrollment_id (`edufusion_student_scenarios_enrollment_id_fkey`).
- enrollments.course_presentation_id (`enrollments_course_presentation_id_fkey`).
- student_assessments.id_assessment (`student_assessments_id_assessment_fkey`).
- vle_sites.course_presentation_id (`vle_sites_course_presentation_id_fkey`).

## Existing writer/dependency inventory

| Existing component/file | Permitted behavior / preservation boundary |
|---|---|
| backend/src/db/queries.js | Reads academic/staff data. registerStudentWithEnrollment remains a legacy academic writer, unreachable from current public routes; runtime role grants deny its student/enrollment inserts. Keep disabled, do not revive through PR37. |
| backend/src/lib/studentPin.js | Conditional existing legacy PIN upgrade only, pin_hash/pin_format column UPDATE retained. No reset/bulk identity change. |
| backend/src/db/clocks.js | Admin-authorized current-day update and command idempotency storage; source clock configuration unchanged. |
| backend/src/db/scenarios.js | Hypothetical JSON CRUD only. Historical applications are immutable; no source-table apply path restored. |
| backend/src/db/appStore.js | Owner-scoped chat history/job cache writes and callback merge; existing scoped provenance retained. |
| backend/src/db/lectureCache.js | Transcript and quiz cache writes; no provider-file export or new PDF business logic. |
| backend/src/oralExam/store.js | Session/turn/lease/evaluation/feedback writes; exact constraints retained (see current source inventory for path). |
| EduPredict deliverable/api/prediction_store.py | Authenticated actual prediction upsert, unique enrollment/day contract and numeric(6,4) retained. No DELETE privilege. |
| EduPredict deliverable/api/admin_data.py | Secured admin current-day update; no grades/activity/enrollment modifications. |
| backend/src/lectureStudy/store.js | Separate optional learning database/jobs/chunks/usage; no main-schema adoption claim. Keep optional runtime disabled until its catalog/provider/recovery gates pass. |
| Explicit migration runner | Only trusted operator connection may apply reviewed SQL/ledger metadata, under transaction/advisory lock. Not installed into runtime command. |

The migration/test path introduces no academic DML, scenario repair, provider calls or automatic job processing. Production audits selected only metadata and aggregate counts. Existing JSONB and all ownership columns are retained. Additional invariant constraints, supporting indexes, canonical identity/session changes and tenant scopes require separate phases/approval.

References: [PG18 ALTER TABLE](https://www.postgresql.org/docs/18/sql-altertable.html), [locks](https://www.postgresql.org/docs/18/explicit-locking.html), [GRANT](https://www.postgresql.org/docs/18/sql-grant.html).
