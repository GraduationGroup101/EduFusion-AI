# Phase 3A-7B — Global Beta cost controls and launch safety

## Scope and baseline

This review-only branch, `codex/private-beta-cost-controls`, stacks on Draft PR
#75 at `8d5e85425577034e7aa90ce84a34e6a11c71704e`. Refreshed canonical main remains
`c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1`. Neither parent nor this slice is
approved for merging, deployment, migrations or launch. 7C is not started.

Previously the entitlement journals bounded lifetime operations, and Oral Exam
retained an internal $5 admitted-liability counter. They did not provide a global
financial budget. This slice adds a **single lifetime $50 internal fund across
all campaigns**, financial operation envelopes, signed pricing evidence, a
restore-independent witness client, financial reconciliation, protected reports,
alerts and an explicit five-person checkpoint. It changes only Beta paths.

**It does not establish a genuine $50 external billing guarantee.** No production
price profile, independent witness service, provider billing account/cap, key,
scheduler or rollout is provisioned. Real activation has an unconditional
server-side hold, including when all environment flags are true. Readiness
reports always return `launch_ready:false` until separately reviewed certification
and 7C acceptance can replace that hold. Applications, mail, AI, activation and
all new switches remain default off.

## Paid-boundary audit

This is a source/state audit, not an inspection of real participants, provider
accounts or production operations. Automated provider requests are mocked.

| Feature/boundary | Financial admission and paid descendants | Recovery/financial limitation |
| --- | --- | --- |
| Question Generator | Primary operation dispatch before the multipart provider POST; envelope must cover extraction when metered, all section generations/count repairs, retries, input/output/reasoning and fees | Remote provider has no operation-specific billing journal. API errors and malformed output retain the full financial liability. Logs alone cannot prove aggregate final billing. |
| General/Document Chat | Same dispatch gate before generation; document mode retains canonical document ownership. Envelope includes query embedding, generation and allowed provider repair attempts | Canonical safe-history GETs and reads do not spend. Missing history is not no-work evidence. Remote usage logs lack reviewed canonical operation billing linkage. |
| Document ingestion/import | Shared `document_ingest` dispatch before indexing, including lecture-to-document aliases | Bound every extraction/chunk/batch embedding/retry path. A vector/document ID is not evidence of total billed cost. No extra ingest entitlement. |
| LectureScribe | `scribe_video` reservation before the signed provider admission; source remains one canonical <=3600-second video | Metadata inspection is unpaid admission work. Transcription, cleanup, internal calls, minimum billing units and queued-worker restarts must be covered by a verified producer envelope and external controls. Existing owned results are read without a new grant. |
| Visual Notes | `visual_video` reservation before new provider admission; <=900-second independent video; prior public canonical-authorization policy retained | Include transcription, frame/vision analysis and every paid retry. Existing estimate/approval/worker `--max-cost` values are not full billing caps. Public/readable archived results remain governed by prior access rules. Provider policy cutover remains unmerged. |
| Lecture chat/quiz | Shared lifetime 6/1 buckets; financial envelopes `lecture_chat`/`lecture_quiz` before either native Groq or canonical Chatbot/QG route; private one-send permit rechecks finance immediately before send | Quiz max10 unchanged. Local model attempts remain single-send for Beta. Reopening answers/quizzes does not reserve money. Remote aggregate-cost proof remains a dependency. |
| Lecture Study preparation/chat/quiz | Primary reserves a whole bounded job envelope before its witness/worker claim; preparation has no second source entitlement; chat/quiz retain shared lecture buckets | Every Python generation/embedding permit rechecks the primary financial hold before the existing dual-database fences acknowledge inference. Existing maxima are prepare90/chat3/quiz10 inference admissions. Local e5 embeddings/Ollama inference may still have metered compute cost; no zero hosting price is assumed. Secondary publication/ack recovery never reserves another envelope or runs another inference. |
| Oral preparation/start/opening | Material resolution remains CPU/bounded/owned. Session start reserves one `oral_session` financial envelope before the existing atomic quota/session start | One session/600 server seconds/reconnect deadline unchanged. Opening cannot run through legacy preparation. Cached confirmed actions remain free reads. |
| Oral OpenRouter, ElevenLabs TTS/STT, WebSocket and recovery generation | Each transport consumes verified per-call worst-case meters inside the same campaign/session envelope; existing internal counter remains independent | New distinct Beta-only credentials required at real transports. $5 internal counter is not invoice pricing. Reconnect cannot reset either ledger. No Beta background paid re-evaluation/report retry; saved feedback reads are unchanged. |
| Workers, retries, aliases, caches, background tasks | Database guards reject quota dispatch, Study inference-count advancement and Oral call inserts without their financial reservation/meter. Existing source ownership, worker tokens and producer fences still apply | A new gateway ledger cannot stop unmodified remote/old workers, unrelated credentials or public endpoints by itself. Witness certification must reject unsupported producer revisions and late/unfenced senders. Rollout remains blocked. |

Provider source references inspected without paid calls:

- `nezarYousef/question-generator-ai` main `c3cd03b5f0898a5b6d86ab15aa4dc56bd0d829bd`:
  `core/question_generator.py`, `core/model_provider.py`. Section retries and
  explicitly configured Ollama/OpenAI-compatible/free-OpenRouter paths remain
  external cost-bound dependencies; a `:free` name is not a promise of capacity.
- `GraduationGroup101/EduFusion-Chatbot` default branch at
  `12af18293abac62382351e2e9d6cf9faaf754cf9`: `app/settings.py`, `app/providers.py`.
  Query/document embeddings, batching, generation and answer attempts need one
  verified envelope. Reported usage is logged, not a canonical final-billing API.
- `GraduationGroup101/LectureScribe-AI` provider PR #66 at
  `42ac7011e1baa2645df15361765fd377d0c0a999`: Visual worker and retained 7A contracts.
  Comments describing approximate transcription prices are not verified tariffs
  and are not used as prices here. Earlier provider PRs #65/#66 remain rollout
  dependencies. No provider repository is changed by 7B; certification and any
  necessary provider financial contracts require independent review before launch.

## Ledger, bounds and accounting

`031_beta_campaign_spend.sql` follows primary030; separate learning006 remains
required, with no new learning migration. The additive schema contains the fund,
immutable pricing profiles/provider allocations, durable reservations, immutable
reported/final billing evidence, immutable paid-boundary witness receipts,
per-call meters/provider observations, Admin
command receipts and audit. It installs no login, membership or source backfill.

The fund starts paused with ceiling50,000,000 micro-USD ($50), participant
ceiling5,000,000 ($5) and low-budget threshold5,000,000. These are **policy ceilings,
not invented prices**. The global ceiling can only decrease through the protected
API; it never resets or replenishes for campaign two, time, trial expiry, new keys
or a database restore. Every campaign shares the same fund lock and total.

Profiles require an independently registered Ed25519 service-owner signature,
official tariff references, immutable bound/control packet digests, exact producer
revision/configuration/credential fingerprint, explicit rational unit prices and
maxima, provider/feature ceilings and at most24 hours validity. Integer/BigInt
calculation rounds each component upward; zero requires verified zero-priced
components. No production rates or approved profiles are bundled. The registry
authenticates evidence ownership; it does not itself prove its factual truth.

Each financial reservation binds the canonical participant, campaign, operation
or Study preparation ID, boundary and immutable profile. It is committed **before**
the independent witness request. A fund lock serializes global/participant/
provider/feature checks, including in-flight and unknown liabilities. Provider
allocations support multi-provider envelopes; their headroom remains conservative
even after a partial final settlement. Changing endpoint/model/credential/key-file
contents invalidates the runtime manifest. Pricing expiry blocks new continuation.

Only one matching signed witness grant can atomically advance the primary head
and quota dispatch/worker claim. Lost replies, primary rollback, witness outage,
invalid signatures or restore disagreement leave the durable liability held.
There is no automatic network retry, paid retry, timeout refund or reconciliation
by negative evidence. The independent witness must retain money even if the
primary transaction/entitlement rollback loses its dispatch acknowledgement.
See [the exact protocol](PRIVATE_BETA_SPEND_WITNESS_CONTRACT.md).

The initial envelope is insufficient for restored continuation counters. Each
actual HTTP dispatch, Oral model/STT/TTS call and Study inference therefore also
requires a one-time, independently journaled `spend` child. Child receipts advance
the same global witness head and bind the parent/canonical call. Oral calls
delegate verified meters inside the parent amount; HTTP/Study children authorize
their already reserved aggregate envelope without another financial debit.
Stale restored heads/counters cannot resume spending merely because their parent
row still says dispatched. Remote worker rollback/late execution still requires
certified provider-side fencing/controls; gateway receipts alone cannot prove it.

Successful output marks a reservation completed but retains its maximum financial
exposure. Quota release/cancel and 7A compensation do not free money. New
compensated work still requires financial admission. OpenRouter `usage.cost`
observations from the Beta model transport are retained by call ID even when the
output is invalid; decimal USD is rounded upward to micro-USD without binary
floating-point multiplication. Duplicate observations cannot charge twice.
An observation above a verified meter/envelope pauses the fund and raises an
alert. Missing usage retains the full bound; tokens/characters are not invented
dollar costs. Remote and ElevenLabs final charges need verified billing evidence.

## Protected operator workflow

`/api/admin/beta-spend` uses current DB-backed Admin sessions, CSRF, no-store and
a shared PostgreSQL120/hour limiter. Dedicated7A operator credentials and primary
authority checks are reused; there is no ordinary database credential fallback.
Database functions independently authenticate the live Admin token hash. Ordinary
runtime cannot edit fund limits/profiles/reports/audit or execute Admin functions.
All exposed SECURITY DEFINER functions use qualified objects/fixed search paths.

- `GET /`: totals, provider/boundary allocation, remaining headroom, low/hard-stop,
  participant/checkpoint status and explicit launch blockers. Full twenty-person
  base-allowance forecast is unknown if any current profile is missing; shared
  Study/lecture chat/quiz use the larger cost envelope, not two separate quotas.
  Compensation and incomplete external controls are separate forecasting risks.
- `GET /reservations?cursor=UUID`: stable100-record pages of canonical financial
  targets/states; no prompt, answer, audio or provider credential.
- `POST /commands`, UUID `Idempotency-Key`: `pause`, `profile`, `limits`, `report`,
  `settle`, `expand`. Every mutation retains actor/reason and immutable receipt/
  audit. Changed input conflicts; exact retries read the committed response.
- Except emergency `pause`, commands require all campaigns/fund and paid switches
  closed plus short-lived feature-purpose financial-owner evidence. Proof binds
  pilot epoch, command and payload digest, retained evidence reference/digest,
  issuer and validity. Private signing keys never enter the backend.
- `report` is a cumulative whole-envelope cost observation, not a refund. It may
  record a verified overrun greater than $50; the system must retain that real
  exposure and stop, rather than reject reality as exceeding an internal cap.
- `settle` requires a terminal canonical outcome, resolved7A holds, completed/
  terminal Study journal or ended Oral session with terminal actions, final
  aggregate billing covering every producer/provider, and an immutable fencing
  digest for all local/remote senders. It cannot undercut observed costs. The
  witness adjusts first under the same command/fund lock order; then one atomic
  primary command records the billing receipt, retained amount and audit. Pending
  work cannot be refunded merely by signing an unsupported assertion. No quota
  credit, trial deadline, source, Oral timer or internal liability is reset.

The API intentionally has **no production resume/launch endpoint** in this slice.
Fund unpause, certified witness installation, supported provider contracts and
final launch-readiness changes require independent review. All real activation
remains held. Tests unpause only their disposable fixtures.

## Five-user checkpoint and monitoring

Capacity starts at five across canonical invitation activation, including
concurrent campaigns. Campaign capacity cannot be raised above the current
cohort limit. Approval holds are serialized across campaigns; activation inserts
use the same locked fund limit. All twenty share the original $50, never $50 per
cohort. Manual/noncanonical participant rows are not approved activation records
and must be inventoried/quarantined before launch; a row inserted by a DBA is not
launch approval.

Expansion requires five canonical activated participants, no unsettled financial
reservations, no unresolved operator holds, closed producers/gates, and a
separately signed `pilot_review` with the literal confirmation
`APPROVE FIFTEEN ADDITIONAL PARTICIPANTS` and retained review reference. Review
must assess complete costs, remaining cohort affordability, attempted/unused
allowances, provider limits/failures, uncertain outcomes, fees and restored data.
The API may raise5 to20 exactly once after that evidence. It does not activate
anyone, enlarge quotas or replenish the fund.

`betaSpendMonitor.js` is an unscheduled, default-off one-shot monitor using the
restricted monitor login. It writes deduplicated durable alerts and sanitized
local JSON for low/exhausted budget, stuck liabilities, expired/unverified pricing,
reported overruns, unpriced historical work and inconsistent meters. It cannot
resolve operations, send email/webhooks, call paid providers or enable work.
External scheduling/escalation and witness/provider health alerts require a
separately approved operational installation. Local scans cannot independently
certify remote invoices or discover every missing external operation.

## Financial assumptions and unresolved launch risks

Official documentation was checked on2026-11-08, without account queries:

- [OpenRouter limits](https://openrouter.ai/docs/api_reference/limits) describe
  account/key and in-flight controls; this is not evidence that this project's
  keys have the required non-resetting limits or isolated account scope.
- [Groq spending limits](https://console.groq.com/docs/spend-limits) operate at
  organization scope. Applying them to shared legacy credentials could restrict
  existing users. Dedicated Beta scope and actual control read-back are required.
- [ElevenLabs key restrictions](https://elevenlabs.io/docs/api-reference/authentication)
  provide credit quotas, not an established aggregate USD price for this pilot's
  STT/TTS/plan/overage/tax combination. Credit-to-USD and billing-rounding evidence
  must be verified; a monthly reset is not a lifetime pilot cap.
- [Gemini billing](https://ai.google.dev/gemini-api/docs/billing?authuser=1&hl=en)
  documents delayed-cap/long-running-task overages. No Gemini price or zero
  fallback cost is assumed; any future/current separately configured producer
  must be explicitly inventoried rather than silently admitted.

The exact currently provable external bound is **unknown**. There is no verified
finite `$50 + X` allowance to report. Exposure includes unsupported remote
producer maxima/retries and delayed jobs, model/routing/tariff changes, unrelated
work on shared billing accounts, missing cost linkage, delayed invoices, billing
rounding, credit-purchase fees/taxes/FX and any metered Ollama/embedding compute.
Different Beta keys do not prove isolated billing organizations or external caps.
The $5 Oral counter remains an internal policy bound, not a quoted tariff or cap.
Twenty participants' complete allowed use is not proven affordable at $50.

Launch blockers: independently implemented/certified non-rollback witness;
verified immutable tariffs and exact deployed producer envelopes; provider-side
hard controls/dedicated billing scope including in-flight work and all fees;
provider recovery/billing journals and late-job fencing where unsupported; an
inventory of earlier/unpriced operations and noncanonical accounts; retained
evidence/key provisioning; approved031/learning006/provider rollout; restore,
alerting and shutdown rehearsal; the explicit five-user review; and7C acceptance.
No $50 guarantee is claimed and real activation remains blocked until these are
reviewed. Source merge alone cannot approve migrations or promote an image.

## Validation

Automated checks use synthetic rates, Ed25519 keys, a mocked independently
journaled witness, mocked AI/SMTP/OAuth and isolated PGlite/PostgreSQL18 databases.
Existing Beta suites explicitly install synthetic finance fixtures; no fixture
tariff, signer, SQL fixture installer or witness reset is a production mechanism.
Focused financial tests cover concurrent cross-campaign dispatch, duplicate
operations, ownership/cheap-boundary bypass, privilege denial, signed evidence,
lost witness replies, primary rollback, restore skew, pricing drift/expiry,
provider/feature/participant exhaustion, Oral meters/actual overruns, key isolation,
read-only recovery, immutable/idempotent Admin commands, fenced concurrent
settlement, unknown-outcome refund denial, five-user review and legacy accounts.
Study/Oral regressions also assert one financial envelope across acknowledgement
recovery and WebSocket reconnects. Final counts and CI are recorded in the PR.

## Exact changed files

The 35 changed files relative to PR #75 are:

- `.github/workflows/ci.yml`
- `backend/.env.example`
- `backend/migrations/031_beta_campaign_spend.sql`
- `backend/scripts/betaSpendMonitor.js`
- `backend/src/app.js`
- `backend/src/beta/chatbot.js`
- `backend/src/beta/invitations.js`
- `backend/src/beta/lectureAdmission.js`
- `backend/src/beta/operator/database.js`
- `backend/src/beta/oral.js`
- `backend/src/beta/questionGenerator.js`
- `backend/src/beta/spend/admin.js`
- `backend/src/beta/spend/contracts.js`
- `backend/src/beta/spend/credentials.js`
- `backend/src/beta/spend/index.js`
- `backend/src/beta/spend/witness.js`
- `backend/src/beta/store.js`
- `backend/src/beta/studyWorker.js`
- `backend/src/beta/video.js`
- `backend/src/oralExam/examiner.js`
- `backend/src/oralExam/voice.js`
- `backend/src/routes/betaSpend.js`
- `backend/test/betaFoundation.test.js`
- `backend/test/betaLectureTools.test.js`
- `backend/test/betaOperator.test.js`
- `backend/test/betaOral.test.js`
- `backend/test/betaSpend.test.js`
- `backend/test/betaStudy.test.js`
- `backend/test/helpers/betaDatabase.js`
- `backend/test/helpers/betaSpend.js`
- `deploy/staging-cicd/test_backend_migrations.py`
- `docs/plans/PRIVATE_BETA_MIGRATION_ROLLOUT.md`
- `docs/plans/PRIVATE_BETA_PHASE_3A_7B_REVIEW.md`
- `docs/plans/PRIVATE_BETA_PHASE_3A_SCOPE.md`
- `docs/plans/PRIVATE_BETA_SPEND_WITNESS_CONTRACT.md`
