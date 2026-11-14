# Data architecture: ownership and lifecycle

## Domains and source of truth

The main database connection holds two domains: the academic records the gateway reads and the application state the gateway owns. `001_core.sql` creates a fresh development database with the academic columns the application uses. An existing deployment can import a richer academic schema with extra columns and different identifier types. `CREATE TABLE IF NOT EXISTS` leaves such pre-existing tables unchanged. For this case, `017_auth_runtime_compatibility.sql` widens three application-account references to `BIGINT`.

The separately configured learning database holds Lecture Study content, memberships, jobs, chunks, messages, quizzes, attempts, daily usage and worker heartbeats. Its `enrollment_id` refers to the main database at the application level only. No foreign-key line in the diagrams crosses the database boundary.

![Academic database relationships](../diagrams/academic-erd.svg)

![Gateway database relationships](../diagrams/gateway-erd.svg)

![Learning database relationships](../diagrams/learning-erd.svg)

The relationship figures show the constraints declared by the migration files on a fresh database. `owner_key` is a namespaced text identifier, not an SQL foreign key. A transcript job ID links saved jobs, cached transcripts and quizzes at the application level, without a declared database relationship. A saved job under a user's owner key is that user's entitlement: the record that grants access to the shared transcript. The schema reference lists every column, primary key, unique constraint, check and index.

## Ownership and isolation

| Data | Authority and isolation rule |
| --- | --- |
| learner_profiles | Main application-account profile; FK app_user_id; no academic enrollment |
| email_verifications | Hashed browser-flow token and code, counted attempts, verification or consumption time, and expiry |
| students and enrollments | Main academic identity and enrollment; queries use the authenticated student ID |
| predictions | Actual result per enrollment and day; the current selection matches the academic clock day |
| edufusion_student_scenarios | Composite student/enrollment key, JSON revision and evidence snapshots |
| edufusion_chat_history | Composite owner_key/session_id; a reserved namespace separates lecture chats |
| edufusion_lecture_jobs | Composite owner_key/job_id entitlement; administrators may inspect all saved jobs |
| edufusion_lecture_transcripts | Shared content per job and kind; the route checks the entitlement before reading |
| edufusion_oral_exam_sessions | Exactly one student or application account per session; a check constraint derives owner_key, and a partial unique index allows one active session per owner |
| study_members | Composite owner_key/lecture_id, optional logical enrollment and removed_at membership history |
| study_messages and attempts | Scoped by owner, lecture and version; quiz and job references stay in the learning database |

## Transaction behavior

The main query helper retries only reads that the caller declares safe, and only after a recognized transient connection failure. It never replays writes. The `transaction` helper checks out one pool client and wraps the callback in `BEGIN`, `COMMIT` or `ROLLBACK`. Both migration runners sort complete filenames lexicographically, take a transaction-scoped advisory lock and record each applied filename in a migration ledger. The prefixes 007 and 012 each belong to two distinct migration files by design, and the numbers 009 and 014 are unused.

Google sign-up creates a learner application account and profile, consumes the pending OAuth state and links the Google identity in one transaction. Email-verified student sign-up consumes its verification, creates the student and enrollment, and links the email identity together. Migrations 019 and 021 define narrow `SECURITY DEFINER` registration functions. These functions use a fixed `search_path`, revoke `PUBLIC` execute rights and grant execute to the runtime role only when that role exists. They allow no arbitrary academic inserts and never modify existing students. Session creation follows the registration transaction. Clock command keys prevent a repeated command from applying twice. Scenario prediction compares evidence before and after the EduPredict call and updates the revision conditionally, so a delayed result never attaches to replaced evidence.

Worker claims use `FOR UPDATE SKIP LOCKED` and rotating leases. A lease is a five-minute claim with a fresh random token. The store accepts a result only from the current lease holder and only while the membership is still active. An interrupted job can be reclaimed, and the late response of an old worker is discarded. Oral session writes use a comparable token fence. They store the assessment before recovering from a malformed next-question proposal.

## Migration procedure and recovery boundary

Run `npm run migrate --prefix backend` to migrate the main database and `npm run migrate:learning --prefix backend` to migrate the separate learning database. Before upgrading an existing environment, review the filenames in the migration appendix. The migration ledger is `edufusion_schema_migrations` for the main database and `study_schema_migrations` for the learning database. These runner-created ledger tables are separate from the 36 tables that the SQL migration files create.

Upgrades of a hosted environment follow the protected backup, isolated restore and compatibility steps in the [staging migration runbook](../operations/BACKEND_STAGING_MIGRATIONS.md).

## Retention and deletion

General chat history expires after 24 hours, within owner, session and message limits set in `appStore.js`. A chat attached to a saved lecture can be marked persistent and then never expires. The university chatbot service, a separately deployed EduFusion service, keeps its own conversation history under its own retention rules. Transcript caches keep completed text with no automatic deletion deadline. The main cleanup script (`npm run cleanup --prefix backend`) removes expired chats, clock commands older than 30 days, sessions that ended more than 7 days ago, expired rate-limit counters, and OAuth flows and email verifications that expired more than one day ago.

Lecture Study shows up to 500 messages from the last 90 days. The worker sends the five most recent exchanges as context. Removing a lecture membership deletes that owner's attempts, quizzes, messages and jobs and sets `removed_at`; shared lecture content and membership history remain. The learning cleanup script (`npm run cleanup:learning --prefix backend`) deletes messages and daily usage records older than 90 days, removes worker heartbeats older than 7 days and purges a lecture 30 days after its last member removed it. The gateway does not start either cleanup script itself; an operator or a scheduled job runs them.

Deleting an oral session cascades to its turns through a declared foreign key. Source text, transcripts, rubric evidence and evaluations are sensitive study data. The gateway streams raw speech to ElevenLabs speech-to-text and stores no audio recordings in its schema. ElevenLabs and the hosted model APIs apply their own retention policies. Database backups can still contain removed rows. EduFusion does not yet have a formal data-retention schedule.

Sources: [backend/src/db/index.js](../../backend/src/db/index.js), [backend/src/db/queries.js](../../backend/src/db/queries.js), [backend/src/db/appStore.js](../../backend/src/db/appStore.js), [backend/src/db/scenarios.js](../../backend/src/db/scenarios.js), [backend/src/db/clocks.js](../../backend/src/db/clocks.js), [backend/src/lectureStudy/store.js](../../backend/src/lectureStudy/store.js), [backend/scripts/migrate.js](../../backend/scripts/migrate.js), [backend/scripts/migrateLearning.js](../../backend/scripts/migrateLearning.js), [backend/scripts/cleanup.js](../../backend/scripts/cleanup.js), [backend/scripts/cleanupLearning.js](../../backend/scripts/cleanupLearning.js).

[Documentation index](../README.md)
