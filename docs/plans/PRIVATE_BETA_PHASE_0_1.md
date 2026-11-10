# Private beta foundation review

## Phase 0 baseline

Canonical repository is GraduationGroup101/EduFusion-AI, default branch main.
Fetched origin/main and verified FETCH_HEAD equals c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1.
Work branch is codex/private-beta-foundation. Refreshed source matches the
2026-11-06 audit baseline. Implementation and validation completed on 2026-11-07.

Account review covered backend/src/routes/auth.js, authGoogle.js, authSignup.js,
backend/src/lib/session.js, backend/src/db/identities.js, backend/src/middleware/auth.js,
backend/src/middleware/limits.js and migrations 015 through 021.
Canonical students have the student owner namespace. App users include admin,
advisor, student and learner. Staff is an umbrella term in the code.
Google identities retain their existing subject binding and account permissions.
Beta participant references require a learner profile and are never backfilled.
Application routes do not import the beta modules in this phase.

Existing daily Learner defaults remain AI 40/shared 2000, lectures 3/shared 100,
oral 3/shared 100, uploads 20/shared 1000, plus the existing request burst controls.
Institutional student PIN registration and ordinary Google signup keep their
existing configuration. Invitation-only signup awaits a later reviewed phase.

## Finalized enforcement map

All paths below are gateway paths. These are the required future integration
points, verified against backend/src/routes at the baseline above. Foundation
policy uses the same feature names for both lecture interfaces.

| Feature | Lifetime units | Required work admission points |
| --- | --- | --- |
| lecture_source | 1 distinct canonical YouTube video, maximum 3600 seconds | POST /api/lecture-scribe/jobs; POST /api/lecture-study/lectures; POST /api/lecture-study/import; study preparation retries and worker transcription recovery |
| visual_source | 1 distinct canonical YouTube video, maximum 900 seconds | POST /api/lecture-scribe/visual/requests; requests/:rid/retry; /open and provider worker new processing |
| general_message | 15 | POST /api/chatbot/chat in general mode, including local academic and legacy/canonical branches |
| document_ingest | 1 | POST /api/chatbot/documents and /documents/from-lecture/:jobId |
| document_message | 6 | POST /api/chatbot/chat in documents mode |
| lecture_message | 6 combined | POST /api/lecture-scribe/jobs/:jobId/chat and /api/lecture-study/lectures/:id/messages, including study retries |
| lecture_quiz | 1 combined, maximum 10 total questions | POST /api/lecture-scribe/jobs/:jobId/quizzes and /api/lecture-study/lectures/:id/quizzes, including study retries |
| document_generation | 2, maximum 10 total questions per generation | POST /api/question-generator/generate |
| oral_session | 1, maximum 600 seconds | POST /api/oral-exam/sessions before opening precompute; /start; /api/oral-exam/realtime; auxiliary extraction and evaluation follow the session lineage |
| EduPredict | Existing Learner informational access | Student/admin prediction, scenario, demo and clock paths retain existing role guards |

Lecture Study uses the same canonical source slot as LectureScribe. A different
language, mode, study version or request key cannot create another source slot.
First acquisition occupies that slot even on a cache hit. Reopening the same
source reuses the operation. Visual Notes has an independent source slot.
Quiz caps sum MCQ, TF and essay counts. Per-type caps alone are insufficient.

Owned history, transcript, note, asset, PDF, quiz and attempt reads retain their
existing access rules. Status and service warm-up do not spend credits.
Source callbacks, reconciliation and legitimate retries settle the original
operation. Deleting user-facing history must never delete accounting records.
Admin shared-document management and prediction operations remain privileged.

## Phase 1 files and migration

| File | Change |
| --- | --- |
| backend/migrations/022_beta_foundation.sql | Six additive tables, constraints, indexes and restricted runtime grants |
| backend/src/beta/policy.js | Immutable nine-feature policy, seven-day trial and ten-minute oral constants, opt-in flag |
| backend/src/beta/store.js | Explicit participant lookup, atomic reservation, replay aliases, lifecycle accounting |
| backend/test/betaFoundation.test.js | Synthetic migration, legacy account snapshots, limits, replay, rollback, concurrency and runtime privilege tests |
| .github/workflows/ci.yml | Dedicated PostgreSQL 18 service and foundation tests |
| deploy/staging-cicd/test_backend_migrations.py | Verifies existing digests and explicitly requires controller review for migration 022 |
| docs/plans/PRIVATE_BETA_PHASE_0_1.md | Enforcement contract, validation and remaining release gates |

Migration 022 creates beta_campaigns, beta_participants, beta_allowances,
beta_operations, beta_operation_keys and beta_usage_events in primary PostgreSQL.
It creates no campaign or participant rows. Campaign work_enabled defaults false.
PRIVATE_BETA_ENABLED must equal the literal true for internal beta operations.
Both gates are required for new reservations and dispatch.

The runtime can read beta data, reserve/commit allowance counters, insert
operations/keys/events and update operation state. It can lock campaign and
participant rows through column-level UPDATE(id) privilege. Provisioning
participants, enabling campaigns, changing base/extra credits, and modifying or
deleting historical events require a privileged future workflow.
No historical migration or academic/auth/role/rate-limit table is altered.

backend/scripts/migrate.js discovers 022 automatically. Readiness derives its
required migration names from that directory. A release therefore requires 022
to be applied before traffic is directed to that release.
The protected staging controller's APPROVED hashes remain at 021. Its existing
validation rejects 022 with backend_migration_requires_review. Controller
approval and installation require a separate release review.

## Accounting contract

Only server-resolved identities may call findParticipant. Ordinary Learners
without participant rows return null. Participant classification remains
authoritative even when admission is disabled, so disabling the flag cannot
masquerade an enrolled participant as an ordinary account. Database lookup
failures propagate. Current application routes never call this helper.

reserve accepts a participant ID, globally unique-per-participant request key,
canonical payload SHA-256, feature and trusted metadata. Source requests require
a canonical video ID and authoritative duration. Quiz requests require the
combined question count. Counters are lifetime totals and never reset daily.
One logical operation reserves one unit.

Every transaction locks the participant row and shares the campaign lock,
checks database time and updates allowance, operation, key and event atomically.
The conditional balance update and database constraints guard overspending.
Request-key uniqueness is participant-wide. Reusing a key with different feature,
payload, source or question count fails. Alternate keys for an already-held
source persist aliases to the original operation. All keys survive completion.

Reservation responses expose created. Only a new operation may initiate new work.
Transitions expose changed. Only a successful first dispatch transition may
dispatch that operation. A lost dispatch acknowledgement requires reconciliation.
Dispatch is checked again against campaign pause, trial expiry and revocation.
An existing replay remains available after pause, expiry or revocation.

Lifecycle is reserved -> dispatched -> committed, with optional reconciling
between dispatch and commit. commitCached settles a reserved cache hit.
cancel releases only undispatched work. releaseConfirmedFailure requires
affirmative provider evidence of non-completion. A timeout alone cannot release
a credit. Terminal settlement and its event occur exactly once. Opposite
terminal outcomes conflict. An ambiguous operation has no automatic TTL refund.
After disabling campaign work or the process-wide flag, completion and
cancellation remain possible. New reservations and dispatch require both gates.

The participant lock serializes all features for one trial. It is held only
during database work. Network calls never execute inside the quota transaction.
The foundation has no in-memory counters and no distributed transaction claim.
Provider execution replay, result publication, primary/learning-database outboxes,
cost accounting and worker fencing are integration work for later phases.

Initial activation, allowance initialization from policy, seat allocation,
seven-day expiry assignment and verified Google identity binding must eventually
share the invitation activation transaction. Phase 1 exposes no provisioning API.
Capacity is stored with a default of five for that future activation workflow.
Actual duration discovery and oral timers remain future enforcement integrations.

## Validation and review gates

Foundation tests run with PGlite by default. Setting BETA_TEST_PG_PORT also runs
the same suite on 127.0.0.1, database edufusion_beta_test, user postgres, optionally
BETA_TEST_PG_PASSWORD. The suite refuses a nonempty public schema. It applies
migrations and synthetic fixtures only to that dedicated database.
Use a freshly initialized disposable instance or the dedicated CI service.
The loopback test instance used locally was created under the OS temporary
directory and bound to port 55491. Existing application connection settings
were not used for those migrations.

Tests exercise 3600/900-second boundaries, question total limits, all nine
allowances, source reuse, conflicting payloads, repeated settlements, persisted
replay across module reload, twenty simultaneous final-credit attempts, twenty
identical keys, concurrent dispatch, explicit failure release, expiration,
revocation, pause, restricted-role accounting and event-write rollback.
Legacy snapshots compare all account roles/credentials and daily counters
across migration 022. Existing auth/platform/Learner suites cover login,
Google linking/signup, student and advisor/admin permissions and saved data.

Validation completed on 2026-11-07.

| Check | Result |
| --- | --- |
| npm run check | Passed lint, 397 backend tests, 263 frontend tests across 29 files, and production build |
| Latest foundation suite with BETA_TEST_PG_PORT=55491 | 20 passed across PGlite and PostgreSQL 18, including the restricted runtime role |
| Staging controller Python suite | 75 tests, 73 passed and 2 environment-dependent skips |
| Lecture Study Python suite | 15 passed |
| Production dependency audit for backend and frontend | Zero vulnerabilities reported by npm audit --omit=dev --audit-level=high |
| Final lint and staged whitespace check | Passed |

Existing Google identity links and saved lecture fixtures are also compared
before and after migration 022 in the latest foundation suite.

Phase 2 proposal is native applications, Admin review, secure invitation
persistence and activation transactions, with SMTP delivery mocked until a
separate controlled delivery review. Phase 3 must integrate the map above,
primary/learning dispatch and settlement, trusted durations, oral deadlines,
provider replay and cost caps, plus the provider's public Visual Notes admission
boundary. Those remain beta launch blockers.

For this foundation review, live runtime schema/flags, production account
inventory, provider credentials, actual provider costs and production capacity
remain unverified. Source and synthetic regression tests establish compatibility
within their coverage. Deployment and live verification require later approval.
