# Phase 3A-4 — Lecture chat and quiz review

## Scope and stack

Based on EduFusion PR #71 (`27007b0`) on the accepted, unmerged stack. Canonical
main was refreshed and remains `c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1`.
Provider follow-ups are separately reviewable in
[LectureScribe PR #66](https://github.com/GraduationGroup101/LectureScribe-AI/pull/66),
stacked on provider PR #65. No prior PR is merged by this work.

This slice admits only native Ask This Lecture and Lecture Quiz. Study and Oral
Exam remain blocked. No Phase 3A-5 enqueue, worker, learning DB, or schema changes.
No deployed configuration, database, email, OAuth enrollment, or paid AI operation
is touched. Applications, delivery, activation and AI flags remain default off.

## Admission and settlement

| Work | Lifetime bucket | Boundary |
| --- | --- | --- |
| Ask This Lecture | `lecture_message`: 6 | Native chat POST, canonical JWT target, direct Groq send |
| Lecture Quiz | `lecture_quiz`: 1, at most 10 combined questions | Native quiz POST, service-key quiz HTTP target, direct Groq send |
| Saved material | No debit | Owned transcript, chat history, saved quiz and operation receipt reads |

These are the existing Phase 1 buckets; Study must reuse them in 3A-5. No parallel
Study allowances or second source entitlement is created. Existing 3600-second
Scribe and independent 900-second Visual limits remain unchanged.

New work requires a committed successful `lecture_source` operation, its exact
`beta-<operation UUID>` native job, the participant's native saved-job ownership,
and the stored transcript. A shared legacy cache, foreign job, Visual source,
pending source, or supplied transcript cannot establish that entitlement.
The operation binds the source operation UUID and server-computed transcript
digest. Every outbound call rechecks the binding, gates, campaign, expiry,
revocation, account activation, and durable dispatched status.

A private WeakMap permit carries the exact provider input and single-send state.
Request JSON/headers cannot mint it. Both configured transports preserve their
existing provider contracts. A real Beta learner cannot call the low-level tools
or canonical lecture-answer helper without the same admission. Canonical chatbot
JWTs and quiz service keys remain server-only; the existing external services
authenticate those credentials. Their routes do **not** independently query the
primary quota database: EduFusion's private transport is the enforcing trust
boundary. No unrelated external Chatbot or Question Generator repository changes
are required for this boundary. Their lack of durable provider operation lookup
remains a launch blocker, rather than a claimed exactly-once provider guarantee.

The primary participant lock reserves quota and the immutable logical key. One
dispatch winner may send once. Beta Groq output repair/retry is disabled; legacy
attempts remain unchanged. An identical retry reads the receipt. Changed source,
question, counts or language conflicts; changing endpoints cannot change the
bucket. Different logical message keys intentionally represent different replies.

Validated answer/history or deterministic quiz ID, response receipt, usage event,
and committed debit persist in one PostgreSQL transaction. A failed commit leaves
no half-saved chat or quiz. Lost commit acknowledgement reads the durable receipt.
Receipt delivery rechecks current source ownership/digest and saved result
existence. Clearing chat cannot resurrect an answer through the operation route.
Expired trials and closed flags can read retained archives without new provider
work. Provider configuration is not needed for these Beta archive reads.

## Failures and reconciliation

Proven pre-send configuration/signing/provisioning/admission failures release the
reservation with a terminal sanitized failure receipt; their original key cannot
dispatch later. Once paid send is possible, HTTP errors, timeouts, malformed or
permanently invalid output, and local publication failures retain the reservation
and return pending. There is no blind paid retry, timeout refund, or background
redispatch. Provider results are never exposed before validation and settlement.

Before launch, the operator workflow in PRIVATE_BETA_OPERATION_RECONCILIATION.md
must identify/fence old dispatches, recover trustworthy owned results, and either
commit success atomically with history/quiz or settle a paid-but-unrecoverable
operation with a terminal sanitized failure debit. Invalid output is not proof
of no work. The protected operator queue, provider evidence, telemetry, and
fault rehearsal are still required. This PR does not ship that operator system.

## Migration and release sequencing

`027_beta_lecture_tool_source.sql` adds nullable `source_operation_id` to
`beta_operations`, a participant-scoped self-FK, and a check limiting non-null
bindings to lecture messages/quizzes. Existing rows and data stay unchanged.
INSERT/SELECT grants already cover additive columns; runtime receives no UPDATE
on source identity or any primary key. The existing source-option protections
and role restrictions remain intact. The migration runs only in isolated tests.

The protected migration approval manifest remains unchanged. Pending-bundle tests
explicitly reject unapproved 027. Follow PRIVATE_BETA_MIGRATION_ROLLOUT.md:
separate controller digest approval, backup/restore rehearsal and full migration
bundle receipt must precede a separately authorized staging promotion. Merging
this disabled foundation cannot authorize its own protected migration.

The new `PRIVATE_BETA_LECTURE_TOOLS_ENABLED` flag defaults false and additionally
requires foundation, AI and canonical-admission gates. Provider cutover requires
the pause/drain/consistent-worker sequence in provider PR #66; do not enable the
web policy alone while old workers can claim anonymous work.

## Verification and remaining blockers

Tests use PGlite, isolated local PostgreSQL, synthetic RSA/service credentials,
mocked provider HTTP/Groq calls, real session authorization, and transactional
fault injection. Coverage includes identical/distinct concurrency, six/one caps,
ten combined questions, ownership, bypass permits, both transports, uncertain
outcomes, permanent invalid output, atomic rollback, lost acknowledgement,
source changes, free archives, runtime privileges, and keyless legacy behavior.
Exact final counts and CI results are recorded in the Draft PR.

Launch remains blocked on protected migration approval and staging rehearsal;
provider reconciliation/history recovery and permanently invalid output handling;
provider canonical-admission cutover; client stable operation keys and recovery UI;
Study outboxes/shared allowances (3A-5); Oral Exam (3A-6); complete endpoint/fault,
cost, spend-ceiling and bilingual launch acceptance (3A-7). All launch gates stay
off. Stop for review after 3A-4; 3A-5 is the proposed next separately authorized slice.

## Exact changed files

- `.github/workflows/ci.yml`
- `backend/.env.example`
- `backend/migrations/027_beta_lecture_tool_source.sql`
- `backend/src/beta/access.js`
- `backend/src/beta/store.js`
- `backend/src/beta/lectureSource.js`
- `backend/src/beta/lectureAdmission.js`
- `backend/src/beta/lectureTools.js`
- `backend/src/db/appStore.js`
- `backend/src/lectureTools/index.js`
- `backend/src/lib/chatbotIdentity.js`
- `backend/src/oralExam/examiner.js`
- `backend/src/routes/beta.js`
- `backend/src/routes/lectureScribe.js`
- `backend/test/betaLectureTools.test.js`
- `deploy/staging-cicd/test_backend_migrations.py`
- `docs/plans/PRIVATE_BETA_PHASE_3A_SCOPE.md`
- `docs/plans/PRIVATE_BETA_MIGRATION_ROLLOUT.md`
- `docs/plans/PRIVATE_BETA_PHASE_3A_4_REVIEW.md`
