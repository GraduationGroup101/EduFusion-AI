# Phase 3A-7A — Protected operator reconciliation and recovery

## Scope and verified baseline

This review-only slice stacks on unmerged PR #74 at
`3aa15c606d7621a2f33aa6fff7504a589eacc2af`, branch
`codex/private-beta-oral-exam`. Refreshed main remains
`c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1`. The feature branch is
`codex/private-beta-operator-reconciliation`.

The Admin workflow is an authenticated REST API and this operator runbook. No
tool-client or bilingual UX integration is included. There is no retry-inference
endpoint, automatic compensation, SMTP delivery, webhook delivery or deployment.
No production operations were inspected; the audit below covers code-defined
states and synthetic isolated databases. All launch/operator flags default off.

Provider PR #66 was inspected at `42ac7011e1baa2645df15361765fd377d0c0a999`.
Its owned video operation/transcript GET endpoints recover existing output.
Visual lookup can assemble an existing reader on a CPU thread; the inspected
`visual_notes/api.py::_run` assembles saved notes and does not run inference.
The operator never calls inspect/admit, POST, requeue, transcription, indexing or
model endpoints. No provider repository change is required by this slice;
earlier provider PRs #65/#66 remain separate rollout dependencies.

## Audit of every operation family

| Family | Unresolved/partial state | Provable recovery and limits |
| --- | --- | --- |
| Question Generator | Primary reserved/dispatched/reconciling; missing committed receipt; paid-invalid response | Existing primary receipts replay. There is no verified remote UUID/result lookup. A similar question, document hash or HTTP failure cannot recover or refund a dispatched call. |
| General/Document Chat; ingestion/import | Same ledger states; missing safe history/document; indexing/publication loss | Existing receipts use canonical GET-only safe-history/document authorization without workspace provisioning. No remote operation-UUID journal; absent/deleted history and vector existence are insufficient. Unsupported pending results stay held. |
| LectureScribe | Primary pending versus provider queued/processing/failed/done; missing transcript files/cache | Owned GET binds operation, feature, video, duration and canonical job. Pending operations can settle both transcripts/native source/receipt atomically; different existing content fails closed. Already committed archives must still pass native ownership/material checks; missing/revoked native archives are not recreated. No second source or paid retry. |
| Visual Notes | Same provider journal; saved result but lost/unfinished reader | Owned GET binds stable operation/reader IDs and duration. Existing publication recovery only; failed/processing/missing output is not no-work evidence. Previously saved readers retain existing access rules. |
| Lecture chat/quiz | Missing receipt/history/quiz; clear/delete or source revocation | Committed receipts recheck canonical source and native history/quiz. Atomic native publication means an ambiguous uncommitted provider result has no separate result journal. No fabricated history or new quiz generation. |
| Lecture Study | Queued/running/uncertain preparation or message/quiz; staged learning publication; primary settled but secondary acknowledgement missing | Exact manifest, participant, source, token, payload, visibility epoch and result digest are checked. A retained secondary fence blocks late producers. Primary settlement/audit creates a durable learning acknowledgement outbox. Acknowledgement is repeatable without inference. Restore disagreement stays quarantined. |
| Oral Exam | Pending/uncertain action or call; validated result not projected to native progress; missing commentary | Transport completion alone is insufficient. Confirmed action output can produce an owned sanitized archive, visible only after the original exam ends. Raw rubrics, core plans and provider bodies are stripped. Uncertain calls retain the one session, original timer and full liability. No regrading, countdown reset or second STT/TTS/model call. |

Queue scanning includes every primary feature, preparation without a ledger debit,
and uncertain/unpublished Oral actions. Queue/case/alert pagination uses stable
UUID cursors and bounded 100-record pages; it does not silently stop at page one.
Completed/terminal cases and their evidence remain inspectable separately.

## Protected workflow and evidence

Base route: `/api/admin/beta-reconciliation`. Every endpoint authenticates the
existing session cookie and current Admin role. Writes retain same-origin/AJAX
CSRF checks and a dedicated shared PostgreSQL rate limiter. Responses are
`no-store`; raw candidate results never appear in the queue or case summary.
The database functions independently verify the live Admin session token hash,
active account and role. A caller-supplied Admin ID grants nothing.

1. `GET /status`, then page through `GET /queue`, `/cases`, `/alerts` using
   `?cursor=UUID`. Classify the target; age is an alert threshold, never proof.
2. Pause the campaign and close AI/spend gates. `POST /cases` with
   `{target_kind,target_id,reason}` and an `Idempotency-Key` UUID. The operation
   must belong to the canonical participant. This creates a retained hold,
   fences native Oral leases and expires primary Study leases. All new paid
   admission/settlement for that participant is blocked while any case is held.
   Archives remain readable. Secondary fencing failure leaves the primary hold.
3. `POST /cases/:id/probe` with `{reason}` performs supported existing-result
   reads only. It stores an immutable deduplicated candidate and returns its
   classification, probe ID, target version and signing challenge. Unsupported,
   unavailable, unrecoverable and inconsistent outcomes are distinct. A probe
   does not publish transcripts, settle units, refund or invoke inference.
4. An independently registered service owner verifies the factual evidence and
   fences **all** local senders, worker revisions and remote work/publication.
   A row lock, timeout, killed browser, expired lease or empty history is not
   proof that a suspended process or remote request cannot later execute.
   Archive the sanitized evidence packet and fencing manifest immutably, record
   their SHA-256 digests and an opaque reference, and sign the bounded claim.
   If the records do not establish the outcome, use `retain_unknown`.
5. `POST /cases/:id/plan` with `{action,probe_id?,evidence,reason}` checks the
   signature, feature-scoped key, authority UUID, case/target/version, action,
   candidate digest, evidence/fence digests, verdict and short expiry. Plans last
   at most five minutes. The server never fetches an arbitrary evidence URL or
   accepts a result body supplied by the browser.
6. Review `GET /cases/:id`. `POST /cases/:id/apply` requires
   `{plan_id,confirm:"RESOLVE CASE_UUID",reason}` and a new command UUID. It
   verifies evidence and current recovery data again, locks the participant and
   paused campaign, checks ledger counts, then commits the decision, balances,
   terminal receipt/publication, immutable audit and command response together.
   Stale plans, restored/mismatched ownership or inconsistent balances fail closed.
7. For Study, `POST /cases/:id/acknowledge` with `{reason}` drains the retained
   acknowledgement outbox. A secondary outage, lost acknowledgement or a primary
   outage after secondary acknowledgement can be retried without inference or
   another debit. The outbox is not discarded on failure.
8. Optional compensation requires its separate gate and
   `POST /cases/:id/compensate` with
   `{authorization_ref,confirm:"COMPENSATE CASE_UUID",reason}`. Only a resolved,
   consumed paid-invalid operation qualifies. Exactly one extra unit can be
   granted for its original general/document/lecture message, lecture quiz or
   document-generation feature. It never changes the original receipt, trial,
   source, journal, Oral session or spend counter. Source, ingestion and Oral
   replacement entitlements are forbidden. Unknown or no-work cases cannot be
   compensated through this endpoint.

Every mutation uses a UUID command key. Repeating the same authenticated request
returns its immutable response, including after a lost COMMIT reply, evidence
expiry or signing-key removal. Changed input conflicts. It does not re-execute
provider work or re-authorize a new decision. Revoked Admin sessions still fail.

### Resolution policy

| Action | Required evidence/effect |
| --- | --- |
| `recover` | Current owned, validated durable output plus signed candidate/fencing evidence. Settle once or archive confirmed Oral public fields. Never regenerate. |
| `release_no_work` | A fenced **never-dispatched reservation** and consistent journals, plus signed factual evidence. For Study, no primary/secondary inference/publication may exist. Current provider contracts cannot prove post-dispatch no-work; even a valid signature cannot refund those operations. The original key remains terminal. |
| `terminal_paid_failure` | Operation-specific signed paid-invalid/unrecoverable evidence and all producers fenced. Consume held work once and retain sanitized terminal failure; no retry. A currently valid recoverable result cannot be discarded through this path. |
| `retain_unknown` | Signed observation that the outcome remains unknown. Retain reservations, liabilities and participant hold. It works even when a secondary database cannot be reached/fenced. No invented success/failure, refund, compensation or timeout replay. Later genuinely new durable evidence may permit recovery. |

The signature authenticates a registered owner's attestation and immutable record
digests; it does not independently prove the truth of external facts or perform
remote process termination. Evidence ownership, verified packet retention,
producer shutdown and restore continuity require operational rehearsal. Missing
or contradictory evidence must never be replaced by checking a box or signing an
unsupported no-work claim. Post-dispatch refund support remains unavailable until
an independently reviewed provider journal/fencing contract can prove it.
Restoring missing material for an already committed source/history needs a
separately reviewed ownership-preserving recovery contract; this workflow never
recreates a deleted ownership link or silently resurrects cleared history.

### Signing registry

`BETA_OPERATOR_EVIDENCE_KEYS_FILE` contains only public Ed25519 keys and explicit
feature scopes, for example:

```json
{"video-owner":{"public_key":"-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n","features":["lecture_source","visual_source"]}}
```

The signed claim has strict fields: `v:1`, `kid`, `authority`, `feature`, `case_id`,
`target_kind`, `target_id`, `target_version`, `action`, nullable `candidate_digest`,
`verdict`, `producer_fenced`, `scope:"all_local_and_remote_senders"`, `reference`,
`evidence_sha256`, nullable `fence_sha256`, `nonce`, `issued_at`, `expires_at`.
The signature is base64url Ed25519 over UTF-8 JSON with recursively sorted object
keys. Validity is at most ten minutes; known-outcome resolutions need a non-null
fencing digest. Retaining an unknown outcome does not claim producer fencing.
Use an offline/service-owner signer with separately controlled private keys.
The backend has no private signing key, signing endpoint or evidence-authoring
shortcut. Ordinary runtime cannot insert plans or operator evidence.

## Monitoring and alerts

`betaReconciliationMonitor.js` is a bounded one-shot scheduler entry point.
Default off, it exits without connecting. When independently configured it uses
the monitor-only login, checks the primary authority and appends a scan plus
deduplicated alerts. It emits sanitized local JSON, never SMTP/webhooks or paid
provider requests. Scheduling and escalation destinations are future operational
installation steps; none is enabled by this PR.

Alerts cover stuck primary operations/preparation, missing request keys/receipts,
unacknowledged publications, uncertain speech/model operations, missing Oral
projections, recorded provider/artifact/source failures, permanent uncertainty and
reserved/committed counts inconsistent with operation states. Read failures feed
bounded incident codes without storing prompts or provider bodies. Candidate
reads can expose missing/revoked artifacts; providers without a lookup cannot be
fully inventoried remotely. Missing history/source access is never repaired by
granting access or recreating data.

`POST /cases/:id/alerts/:alert/acknowledge` records Admin review with a reason;
it cannot hide an active condition. Historical alerts and acknowledgements stay
immutable. Latest scans distinguish active conditions from resolved history.
An alert or acknowledgement never performs a ledger transition.

## Database privileges, migrations and rollout hold

- Additive primary `030_beta_operator_reconciliation.sql` depends on 022–029 and
  existing auth/native Oral/lecture tables. It adds authority, cases, immutable
  probes/plans/commands/hash-chained audit, one-time compensation, acknowledgement
  outbox, private recovered archives, incidents and alerts/scans.
- Separate learning `006_beta_operator_fences.sql` follows learning 005. It adds
  a database identity, retained job fencing tombstones and narrow owned functions
  for journal reads/fencing/acknowledgement. Existing learning queues are untouched.
- Provision dedicated nonprivileged login credentials independently. The optional
  roles `edufusion_beta_operator` and `edufusion_beta_monitor` must exist before
  applying the grant bundle. No role/login or membership is created in production
  by these migrations. The ordinary runtime gets only new hold/authority/archive
  reads and bounded incident inserts. It cannot call operator functions.
- The operator role gets only approved SECURITY DEFINER functions, with fixed
  search paths, qualified objects, live Admin checks and no arbitrary SQL. It gets
  no direct table DML, quota-reset, audit-update, native-user or DDL privilege.
  The monitor role can only check identity/append monitoring output. Learning
  operator credentials likewise get only the three approved learning functions.
  Configure the existing Beta learning worker's SELECT on new fences/identity
  under separate role review; no broad grants are installed here.
- Dedicated operator/learning/monitor URLs never fall back to `DATABASE_URL`.
  Superuser/CREATEDB/CREATEROLE/BYPASSRLS or ordinary-runtime credentials are
  rejected. Primary and learning authority UUIDs must match the actual application
  databases. A cloned/restored identity alone is not proof of journal continuity.
- Protected controller approval remains through 021. Tests require 030 to be
  rejected until independently approved. Apply the approved primary bundle and
  reviewed learning 006 before the matching Beta API/worker image. Default-off
  flags do not waive schema readiness. Old images remain serving until that
  approved promotion; merging source must not trigger automatic promotion.
- Rehearse backup/restore, least-privilege logins, evidence registration, key
  revocation, ownership, alerts, both-database outages and lost acknowledgements.
  Retain both journals/fences and immutable evidence packets. After a restore
  that may predate external spending, keep all producers/gates closed; an older
  reservation is not proof of no work. Do not silently repair counters.
- After a case exists, retain an operator-aware image. Older images ignore these
  holds/fences. Rollback requires all Beta gates/campaigns closed and all relevant
  API/worker/provider senders fenced. Preserve additive tables and existing reads.

New settings default false: `PRIVATE_BETA_OPERATOR_ENABLED`,
`PRIVATE_BETA_OPERATOR_WRITES_ENABLED`, `PRIVATE_BETA_OPERATOR_PROVIDER_LOOKUP_ENABLED`,
`PRIVATE_BETA_OPERATOR_COMPENSATION_ENABLED`, `PRIVATE_BETA_OPERATOR_MONITOR_ENABLED`.
Credential/key paths are empty and TLS verification defaults on. Existing
application, delivery, activation and all AI launch gates remain off.

## Tests and remaining launch blockers

Tests use isolated PGlite or two disposable PostgreSQL databases, real restricted
roles, synthetic Admin sessions/Ed25519 keys and mocked provider GETs. Coverage
includes authorization/CSRF, pagination, concurrent resolution/compensation,
changed/expired/unfenced/scoped evidence, post-dispatch refund rejection, stale
plans, atomic rollback, lost COMMIT replies, source binding, Study fencing/outbox
outages, private Oral archives after expiry, audit immutability/hash chain,
monitor deduplication and unchanged legacy suites. Exact final counts and clean
commit CI are recorded in the Draft PR.

7A is a protected recovery/control path, not launch authorization. Remaining
blockers include real evidence/key/role provisioning and immutable packet
retention, verified remote producer fencing/termination, provider results lost
before durable staging, unsupported operation lookup and post-dispatch no-work
proof, restore-continuity rehearsal, approved migrations/provider cutover and
operational alert scheduling/escalation.

**The $5 Oral admitted-liability counter is not a real provider billing cap.**
Phase **7B** must address the approximately **$50 total pilot budget across all
features**, real tariffs/invoices, in-flight liabilities, cohort/provider caps,
kill switches and launch safety. No such budget/cap is implemented or approved
here. Phase **7C** covers stable client keys, recovery UX, Arabic/English and full
acceptance. Neither 7B nor 7C has begun. Stop for review.

## Exact changed files relative to PR #74

- `.github/workflows/ci.yml`
- `backend/.env.example`
- `backend/learning-migrations/006_beta_operator_fences.sql`
- `backend/migrations/030_beta_operator_reconciliation.sql`
- `backend/scripts/betaReconciliationMonitor.js`
- `backend/src/app.js`
- `backend/src/beta/chatbot.js`
- `backend/src/beta/lectureAdmission.js`
- `backend/src/beta/lectureTools.js`
- `backend/src/beta/operator/database.js`
- `backend/src/beta/operator/evidence.js`
- `backend/src/beta/operator/holds.js`
- `backend/src/beta/operator/recovery.js`
- `backend/src/beta/operator/service.js`
- `backend/src/beta/oral.js`
- `backend/src/beta/questionGenerator.js`
- `backend/src/beta/store.js`
- `backend/src/beta/study.js`
- `backend/src/beta/studyLearning.js`
- `backend/src/beta/studyWorker.js`
- `backend/src/beta/video.js`
- `backend/src/lib/chatbotIdentity.js`
- `backend/src/routes/beta.js`
- `backend/src/routes/betaOperator.js`
- `backend/src/routes/betaOral.js`
- `backend/test/betaOperator.test.js`
- `backend/test/helpers/betaDatabase.js`
- `backend/test/helpers/betaStudyDatabase.js`
- `backend/test/lectureStudy.test.js`
- `deploy/staging-cicd/test_backend_migrations.py`
- `docs/plans/PRIVATE_BETA_MIGRATION_ROLLOUT.md`
- `docs/plans/PRIVATE_BETA_OPERATION_RECONCILIATION.md`
- `docs/plans/PRIVATE_BETA_PHASE_3A_7A_REVIEW.md`
- `docs/plans/PRIVATE_BETA_PHASE_3A_SCOPE.md`
