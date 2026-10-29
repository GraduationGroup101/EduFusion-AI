# Data architecture ownership and lifecycle

## Domains and source of truth

The main connection contains academic records consumed by the gateway and gateway-owned application state. 001_core.sql bootstraps a fresh development database with the columns this application consumes. Existing deployments may use an imported academic schema with additional columns and different identifier types; CREATE TABLE IF NOT EXISTS does not reconcile every pre-existing definition. 017_auth_runtime_compatibility.sql explicitly widens three application-account references to BIGINT for this case. A fresh replay is not proof of the live catalog.

The separately configured learning database contains study content, memberships, jobs, chunks, messages, quizzes, attempts, daily usage and worker heartbeats. Its enrollment_id is an application-level reference only. No foreign-key line in the diagrams crosses the database boundary.

![Academic database relationships](../diagrams/academic-erd.svg)

![Gateway database relationships](../diagrams/gateway-erd.svg)

![Learning database relationships](../diagrams/learning-erd.svg)

Relationship figures show declared constraints in the fresh migration catalog. owner_key is a namespaced textual identifier, not an SQL foreign key. A transcript job ID similarly provides a logical connection between saved entitlements, cache rows and quizzes without a declared database relationship. The full dictionary and constraint appendix retain all columns, primary keys, unique constraints, checks and indexes produced by the replay.

## Ownership and isolation

| Data | Authority and isolation rule |
| --- | --- |
| learner_profiles | Main application-account profile; FK app_user_id; no academic enrollment |
| email_verifications | Hashed browser-flow/code, counted attempts, verification/consumption and expiry |
| students and enrollments | Main academic identity and enrollment; queries use authenticated student ID |
| predictions | Actual enrollment/day result; current selection matches academic clock day |
| edufusion_student_scenarios | Composite student/enrollment key, JSON revision and evidence snapshots |
| edufusion_chat_history | Composite owner_key/session_id; reserved lecture namespace separated |
| edufusion_lecture_jobs | Composite owner_key/job_id entitlement; admins may inspect all saved jobs |
| edufusion_lecture_transcripts | Shared job/kind content; route checks entitlement before reading |
| edufusion_oral_exam_sessions | Exactly one student or application account; owner expression check and one active session per owner |
| study_members | Composite owner_key/lecture_id, optional logical enrollment and removed_at membership history |
| study_messages and attempts | Owner, lecture and version scoping; quiz/job references remain in learning database |

## Transaction behavior

The main query helper retries declared safe reads after recognized transient connection failures. It does not automatically replay writes. transaction checks out one pool client and wraps the callback with BEGIN, COMMIT or ROLLBACK. Migration runners sort complete filenames lexicographically, take a transaction advisory lock and record each filename in a migration ledger. Duplicate numeric prefixes 007 and 012 are intentional distinct filenames; never collapse them into one migration or assume missing 009/014 files are an error.

Google completion creates a learner application account/profile, consumes pending OAuth state and links identity in one transaction. Email-verified student signup consumes its verification and links the email identity alongside new student/enrollment creation. Migrations 019 and 021 define narrow SECURITY DEFINER registration functions with a fixed search_path, no PUBLIC execute and conditional runtime execute grants; they do not grant arbitrary academic inserts or modify existing students. Session creation follows the relevant transaction. Clock command keys prevent repeated changes. Scenario prediction uses before/after evidence checks and a conditional revision update to avoid attaching a delayed result to replaced evidence.

Worker claims use FOR UPDATE SKIP LOCKED and rotating leases. Completion is checked against the lease and active membership. An interrupted job can be reclaimed without trusting an old worker's later response. Oral session writes use a comparable token fence and persist assessment before recovering a malformed next-question proposal.

## Migration procedure and recovery boundary

For an authorized disposable local database, use npm run migrate --prefix backend. For an authorized separate learning database use npm run migrate:learning --prefix backend. Review the filenames in the migration appendix before an existing-environment upgrade. The migration ledger is edufusion_schema_migrations for main and study_schema_migrations for learning. These runner-created tables are separate from the 36 tables created directly by SQL migration files.

No live database or migration was used in this documentation task. The isolated replay constructs fresh catalogs without application records. Operational migrations require the existing protected backup, isolated restore and compatibility process in the staging runbook; do not use a documentation validation command as authorization to upgrade a host.

## Retention and deletion

Legacy general chat expires after 24 hours and is bounded by owner/session/message limits in appStore.js. Lecture chat can be marked persistent; a generic 24-hour statement does not apply to every conversation. Canonical chatbot history is owned by the external service and must be assessed under its contract. Transcript caches preserve completed text and do not expose a universal automatic deletion deadline.

Lecture Study message reads select up to 500 messages from the last 90 days; worker context takes the most recent five exchanges. Read-window filtering is not proof that every older row has been physically erased. Removing a lecture membership deletes that owner's attempts, quizzes, messages and jobs and sets removed_at; shared content and membership history may remain. Cleanup scripts implement additional policies; schedules and actual deletion execution must be confirmed per environment.

Oral session deletion cascades to turns through a declared foreign key. Source text, transcripts, rubric evidence and evaluations are sensitive study data. Raw speech is forwarded through the voice transport; long-term audio recording is not established by the repository. Provider retention remains outside the local schema. Backups can retain removed data; a formal privacy retention schedule and verified erasure process are not evidenced.

Evidence: [backend/src/db/index.js](../../backend/src/db/index.js), [backend/src/db/queries.js](../../backend/src/db/queries.js), [backend/src/db/appStore.js](../../backend/src/db/appStore.js), [backend/src/db/scenarios.js](../../backend/src/db/scenarios.js), [backend/src/db/clocks.js](../../backend/src/db/clocks.js), [backend/src/lectureStudy/store.js](../../backend/src/lectureStudy/store.js), [backend/scripts/migrate.js](../../backend/scripts/migrate.js), [backend/scripts/migrateLearning.js](../../backend/scripts/migrateLearning.js), [backend/scripts/cleanupLearning.js](../../backend/scripts/cleanupLearning.js).

[Documentation index](../README.md)
