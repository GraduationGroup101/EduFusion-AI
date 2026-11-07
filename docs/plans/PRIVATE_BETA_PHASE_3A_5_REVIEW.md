# Phase 3A-5 — Lecture Study integration

## Verified architecture and scope

Stack: EduFusion PR #72 (`c08a39302b1fdc286df229922d4026d2b2db0c6e`). Main was
refreshed and remains `c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1`. Existing provider
PRs 65/66 remain unmerged dependencies for eventual canonical admission; this slice
requires no additional provider repository changes.

The actual Study implementation is in this repository: Express routes,
`lectureStudy/database.js` using a separate PostgreSQL URL, learning migrations,
`lectureStudy/store.js`, the Node worker, and `services/lecture-study/engine.py`.
The worker has a five-minute visibility lease and can reclaim/retry legacy jobs;
transcript preparation may resubmit LectureScribe. Python speaks JSONL over stdio,
uses local E5 embeddings and Ollama HTTP, performs section summaries, a relevance
decision plus chat answer, and type/section-specific quiz batches. These calls
have no external durable operation lookup contract. They cannot safely use the
legacy replay/retranscription paths for Beta work.

The bounded change adds Beta records beside the legacy learning queue instead of
rewriting its membership, retry, sharing, daily-quota, grading or cleanup behavior.
The existing Python algorithms and output contracts are reused. Only Beta runs
require inference admission and disable Arabic summary repair retries. Legacy
accounts keep their existing routes, roles, limits, enrollment checks and workers.
An old/forged legacy queue row owned by a Beta participant is refused before
transcription or local inference. New Beta records never enter that queue.

No Phase 3A-6 or later implementation, deployment, production migration, activation,
email or paid AI operation is included. All flags remain default off.

## Entitlement and quota map

| Study operation | Authority and units |
| --- | --- |
| URL creation / import | Participant's owned, committed, successful `lecture_source` receipt and exact native `beta-UUID` job/transcript. One private Study binding and one derived preparation outbox, regardless of aliases, retry keys or delete/re-add. No second source, transcription, source allowance or replacement lecture. |
| Study chat | Existing primary `lecture_message` bucket, six lifetime units shared with native Ask This Lecture. |
| Study quiz | Existing primary `lecture_quiz` bucket, one lifetime generation shared with native Lecture Quiz; at most ten combined questions and only known sections. |
| Read/grade/recommend | Owned saved material only; no inference or additional units. Deterministic quiz attempts can be submitted after expiry/closed Beta flags. |

Client text, foreign jobs, legacy shared cache, another video/language, and course
links cannot establish a Beta source entitlement. The exact canonical transcript
digest and source operation ID bind the workspace and every queued operation.
All AI-bearing Study POSTs have an exact server allowlist. Other Study routes do
not fall through to legacy execution for a Beta participant; Oral Exam stays blocked.
Existing rate limits still apply.

The existing learning storage headroom limit also precedes new Beta transfer and
result writes. A full learning database cannot authorize new inference; existing
durable publications remain eligible for recovery without another model call.
The existing frontend loads a saved library only when status `enabled` is true.
For retained Beta material that read capability survives closed AI gates; separate
`ai_enabled` and worker status never grant paid admission. Existing client service
keys, queued-job polling, quiz DTO and archive contracts were checked directly.

## Cross-database protocol

1. Primary transaction: reserve shared quota and immutable logical key, and insert
   `beta_study_work` through the ledger's internal transactional callback. If the
   outbox insert fails, the reservation/key/operation roll back. Preparation has
   a separate, unique derivation intent tied to the already-debited source; it
   does not reserve another source unit.
2. Transfer: an idempotent learning manifest uses the same work UUID. Owner,
   binding, source digest, payload and visibility epochs are fingerprinted.
   Repeated delivery verifies existing content rather than overwriting it.
3. Claim: primary participant/row locking produces a unique worker token and
   lease; the learning row is fenced to that token. A lease can be replaced only
   before any inference admission. Secondary evidence of prior inference blocks
   replacement even if an independently restored primary row lost that evidence.
4. Each embedding/model call requests an increasing sequence over JSONL. Before
   acknowledging, the parent verifies primary gates, active account, campaign,
   expiry/revocation, source ownership/digest, operation status, epochs and lease;
   commits the primary inference marker; commits the secondary marker; then
   checks primary admission again. Duplicate sequences fail. Bounded Beta budgets
   are 90 preparation calls, three chat calls and ten quiz calls. This preserves
   multi-stage algorithms without authorizing replay of an uncertain stage.
5. Heartbeats renew both leases. Lost renewal stops the Python process. Shutdown
   stops new dispatches. Stale tokens cannot infer or publish. Once inference may
   have happened, a crash/timeout/invalid output is quarantined; neither the normal
   worker nor `/retry` resets the fence or refunds the unit.
6. Learning transaction: validate and whitelist complete output, insert its
   fingerprinted publication outbox record, and mark the local job staged. Partial
   output is never a readable answer/quiz. No primary debit is committed yet.
7. Primary transaction: validate the owned source and staged result, and atomically
   commit the ledger receipt/debit/event with primary publication state. Preparation
   publishes its receipt without changing an allowance. Concurrent settlement and
   lost COMMIT acknowledgements read the same durable state. Reconciliation refreshes
   its primary snapshot after observing a secondary publication.
8. Acknowledge the learning outbox, then record the acknowledgement in primary.
   A lost acknowledgement is retried idempotently. Reads require primary publication
   plus the matching learning result digest; they can read an acknowledged or still
   staged result after primary settlement. They never initiate inference.

The dedicated entry point is `node backend/scripts/betaStudyWorker.js`. It exits
without connecting when disabled. `--reconcile --once` settles existing evidence
with **no** inference, even if AI gates are open. It is not added to any deployed
service or automatic migration command by this PR. Canonical source preparation
uses the stored transcript and never calls `prepareTranscript` or LectureScribe.

## Recovery and visibility

| Boundary/failure | Safe outcome |
| --- | --- |
| Primary reservation acknowledged/lost; learning unavailable | Durable primary intent survives. Same ID transfers when learning returns. |
| Worker dies before the first inference marker | Expired lease can be reclaimed; old token cannot obtain its first permit. |
| A permit may have been delivered; provider/result unknown | Retain reservation and quarantine. No blind inference retry or TTL refund. |
| Learning publication transaction fails | No partial visible result; paid work stays held if its valid result was not persisted. |
| Learning COMMIT acknowledgement lost | Read its publication and settle without another model call. |
| Primary unavailable/COMMIT acknowledgement lost | Staged result remains private until an authoritative receipt exists; read back before settling again. |
| Primary commit succeeded; learning acknowledgement lost | Receipt/digest allow recovery and free reads; acknowledgement is replayed without charging again. |
| Gates close/trial expires after completed inference | Valid output may finish settlement; no further inference is admitted. |
| Clear/remove races with generation | Primary visibility epochs hide the old private result while preserving its debit/fence. Re-import reuses prepared canonical content and cannot resurrect cleared messages or create another quiz allowance. |
| Learning content/manifest/digest mismatch or conflicting restored journals | Fail closed and quarantine. No inference to repair a database discrepancy. |

The source and original operation journals remain intact. Outboxes do not use
automatic TTL deletion/refunds. Existing legacy cleanup cannot delete these Beta
fences. Reviewed retention/erasure cleanup must keep immutable deduplication and
visibility tombstones; hiding private results is not a claim of physical erasure.

Permanently invalid output is not proof of no work. The `terminal` receipt contract
supports a reviewed operator committing a sanitized 4xx/5xx failure atomically with
the primary ledger, consuming paid work once (or releasing only with affirmative
no-work evidence and all producers fenced). Synthetic evidence tests cover a
paid-invalid terminal 502, idempotent resolution and no invalid answer exposure.
No browser/operator reconciliation endpoint is shipped. Real operator evidence,
provider fencing and compensation policy remain launch blockers. Preparation
uncertainty likewise cannot automatically create a second derivation or lecture.

## Migrations and future rollout prerequisites

- Primary `028_beta_study_outbox.sql` depends on the existing foundation/receipts
  and source binding through 027. It adds `beta_study_bindings`, transactional
  dispatch/settlement journal `beta_study_work`, uniqueness/FKs/state constraints
  and narrow runtime mutable-column grants. No UPDATE on keys, owner, source,
  payload or visibility scope of an existing work operation. No existing rows,
  accounts, roles, user data or allowance sizes are modified.
- Separate learning `005_beta_study_outboxes.sql` follows learning 001–004. It adds
  isolated source/job/inference journals, publication outbox, deterministic
  attempts, and dedicated worker heartbeat tables. No legacy table is altered.
  Both databases require approved service-role privileges; no broad credential
  change or production grant is performed here.
- The protected primary approval manifest stays unchanged. Tests require 028 to
  be rejected until separately reviewed. Apply the complete approved primary
  bundle before promoting the matching API image; apply reviewed learning 005
  before any Beta worker/fixture rehearsal. Merging additive SQL does not approve
  its execution.
- Keep applications, delivery, activation and all AI flags closed throughout the
  separately approved migration/backup/restore and synthetic staging rehearsal.
  New `PRIVATE_BETA_STUDY_ENABLED=false` additionally requires foundation, AI and
  canonical-admission gates, plus the existing learning-service configuration.
- Drain/fence old workers before any authorized cutover. Rehearse independent
  database outages and restore skew with both journals retained. Restoring both
  journals to before external work loses evidence: never automatically resume
  after such a restore; keep gates closed and reconcile external evidence first.
- Existing provider PRs 65/66 require their separately reviewed public-admission
  pause/drain sequence before launch. Ollama/worker IPC must remain private;
  this PR exposes no provider credentials or public model route.

This is a future approval sequence, not deployment authorization. See also
PRIVATE_BETA_MIGRATION_ROLLOUT.md and PRIVATE_BETA_OPERATION_RECONCILIATION.md.

## Verification and remaining blockers

Tests use two genuinely separate PGlite instances or two disposable PostgreSQL
databases, real session ownership, fault-injected transaction boundaries, mock
processors, and the actual JSONL/Python engine against a synthetic loopback HTTP
model with embeddings disabled. No paid service/model download runs. Coverage
includes concurrent aliases/claims/messages, mixed native/Study quotas, ten-question
caps, staged privacy, primary/secondary acknowledgement loss, lease expiry,
per-call revocation, cross-database rollback evidence, tampering, source ownership,
clear/remove epochs, synthetic terminal resolution, default-off and reconcile-only
workers, and legacy behavior. Exact final counts are recorded in the Draft PR.

Launch blockers: protected migration and service-role approval; provider public
admission and worker cutover; protected operator evidence/terminal compensation,
monitoring, alerting and retention; recovery of an inference result lost before
durable staging; complete backup/restore/fault rehearsal; cohort spend/cost caps;
remaining native client keys/recovery UX and full bilingual launch acceptance;
Oral Exam integration in 3A-6. The next proposed slice is 3A-6 only after review.
No 3A-6 or later code is included. Stop for review.

## Exact changed files

- `.github/workflows/ci.yml`
- `backend/.env.example`
- `backend/migrations/028_beta_study_outbox.sql`
- `backend/learning-migrations/005_beta_study_outboxes.sql`
- `backend/scripts/betaStudyWorker.js`
- `backend/scripts/lectureStudyWorker.js`
- `backend/src/beta/access.js`
- `backend/src/beta/lectureSource.js`
- `backend/src/beta/lectureTools.js`
- `backend/src/beta/store.js`
- `backend/src/beta/study.js`
- `backend/src/beta/studyLearning.js`
- `backend/src/beta/studyWorker.js`
- `backend/src/routes/beta.js`
- `backend/src/routes/betaStudy.js`
- `backend/src/routes/lectureStudy.js`
- `backend/test/betaStudy.test.js`
- `backend/test/helpers/betaStudyDatabase.js`
- `backend/test/lectureStudy.test.js`
- `services/lecture-study/engine.py`
- `services/lecture-study/test_beta_admission.py`
- `deploy/staging-cicd/test_backend_migrations.py`
- `docs/plans/PRIVATE_BETA_MIGRATION_ROLLOUT.md`
- `docs/plans/PRIVATE_BETA_OPERATION_RECONCILIATION.md`
- `docs/plans/PRIVATE_BETA_PHASE_3A_SCOPE.md`
- `docs/plans/PRIVATE_BETA_PHASE_3A_5_REVIEW.md`
