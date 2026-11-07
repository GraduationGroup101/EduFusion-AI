# Phase 3A-1 review: Question Generator admission

This review-only slice stacks on the launch follow-ups in PR 68, then PRs 67
and 66. The complete Phase 3A scope and seven proposed review slices are in
PRIVATE_BETA_PHASE_3A_SCOPE.md. Only Question Generator is integrated here.

## Behavior and accounting

An authenticated server-resolved beta participant must pass three independent
default-off AI switches and the existing campaign, expiry and revocation checks.
The generator requires a stable Idempotency-Key and at most ten questions
combined across all types. Its existing two lifetime document_generation units
are reserved under the participant lock before dispatch. A fingerprint binds
the uploaded bytes, filename, MIME type, counts, language and difficulty.

Only the durable dispatch winner can issue the provider POST. No automatic POST
retry is enabled. Concurrent identical keys return the result or pending state;
changed payloads conflict. Different keys cannot overdraw the last credit.
Browser disconnect does not cancel persistence. Parsed, validated output is
bounded and whitelisted before an atomic primary-database result/debit commit.
GET /api/beta/operations/:id provides owner-only recovery, including after trial
expiry or closed launch gates. Existing rate limits still apply to POST retries.

Timeout, malformed output, lost acknowledgement or storage failure never
refunds an unknown outcome or redispatches it. Its credit stays reserved in
dispatched/reconciling state. A lost successful settlement acknowledgement can
recover its committed receipt. There is no TTL refund or automatic replay of
an ambiguous provider request. Successful provider processing whose result was
not persisted requires future operator/provider reconciliation.

Ordinary accounts retain their existing authentication, keyless requests,
provider response shape, per-type counts and rate limits. The existing-role and
Google regressions also run on this stacked branch. All other beta AI work,
including Oral WebSockets, remains blocked. No external provider code changes.

## Migration

024_beta_operation_results.sql adds one table with a UUID operation primary
key, participant/operation composite foreign key, successful HTTP status,
bounded object JSONB response and creation timestamp. Runtime has SELECT and
INSERT only; no UPDATE, DELETE or identity mutation grants. Existing data and
022/023 are unchanged. Result insertion and allowance settlement share the
existing ledger transaction. The protected controller approval list remains
through 021; tests reject unapproved 022/023/024. The updated rollout document
requires independent approval and rehearsal of the complete bundle.

## Changed files relative to PR 68

- .github/workflows/ci.yml
- backend/.env.example
- backend/migrations/024_beta_operation_results.sql
- backend/src/beta/access.js
- backend/src/beta/questionGenerator.js
- backend/src/beta/store.js
- backend/src/middleware/auth.js
- backend/src/routes/beta.js
- backend/src/routes/questionGenerator.js
- backend/test/betaQuestionGenerator.test.js
- deploy/staging-cicd/test_backend_migrations.py
- docs/plans/PRIVATE_BETA_MIGRATION_ROLLOUT.md
- docs/plans/PRIVATE_BETA_PHASE_3A_SCOPE.md
- docs/plans/PRIVATE_BETA_PHASE_3A_1_REVIEW.md

## Verification

- npm run check: lint passed, 426 backend tests passed, 270 frontend tests
  passed, and production build passed.
- Focused foundation/application/generator run: 76 checks passed across PGlite
  and disposable local PostgreSQL 18, including 20 parallel same-key requests
  and 20 distinct requests racing for the final credit.
- Security/fault checks: default-off gates, other-feature denial, owner isolation,
  missing/conflicting keys, trial expiry, revocation, campaign pause, malformed
  output, lost provider reply, result-storage rollback, lost settlement reply,
  immutable receipts and preserved legacy daily upload limits.
- Staging Python suite: 75 run, 73 passed, 2 intentional skips.
- Lecture Study Python suite: 15 passed.
- Production dependency audits: zero reported vulnerabilities.

All provider calls, SMTP and OAuth in automated tests are mocked. SQL runs
against disposable local test databases only. No production migration,
deployment, merge, real email or paid AI operation was performed.

## Remaining blockers and next review

Real activation and all deployed beta switches must stay closed. This slice
does not make the complete product ready for beta AI launch. The next proposed
PR is 3A-2 Chatbot general/document admission with stable operation keys and
durable recovery. Subsequent reviews must complete authoritative 60-minute
Scribe and 15-minute Visual checks before inference; shared lecture source/chat/
quiz entitlements; safe primary/learning outboxes and worker fencing; Oral Exam
session/deadline accounting; browser retry keys; provider replay/reconciliation,
public admission, internal retry/cost ceilings and cross-feature fault tests.

The generator provider currently exposes no durable operation lookup. A
process crash after dispatch may require manual resolution and can strand a
credit. Do not enable the adapter for real participants until the reviewed
recovery contract and the complete Phase 3 launch checklist are implemented.

Stop here for review. This PR does not authorize the remaining slices or an
operational rollout.
