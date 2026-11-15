# Provider and financial risk matrix

> **Historical readiness review at the recorded revisions.** Preserve its findings and NO-GO evidence; it does not establish today's deployment state. [Current architecture](../current-architecture.md) supersedes the old Witness/local-model requirements with the owner's hosted-API/PostgreSQL replacement decision, while explicitly retaining the incomplete/unmerged status. This update grants no launch approval.

**Launch BLOCKED.** The $50 fund is an internal lifetime liability ledger, not an
external invoice cap. The $5 Oral counter is an internal per-session liability
bound, not an ElevenLabs/OpenRouter billing guarantee. No real tariff, account
balance, billing setting or provider cap was read or changed in this review.

## Controls and missing evidence

Migration 031 uses integer micro-USD, serializes the shared fund, and includes
reserved, dispatched and uncertain liabilities before admitting more work. It
starts paused with a 50,000,000 ceiling. Profiles expire and bind configuration,
credential digests and worst-case components; synthetic test prices are not
production prices. Separate quota units do not imply affordability. The internal
participant ceiling is not a promise to spend that amount on every participant.
Twenty full sets of allowances must fit the single fund; there is no verified
cost model proving that they do.

Witness grants serialize reservations and child calls against an independent
sequence/head. A lost grant acknowledgement is not permission to ask for another
paid dispatch. Actual reported costs are observations, not final settlement proof.
Only independently verified final all-provider billing and producer fencing can
release unused liability. Permanently unknown charges remain held indefinitely.
Quota compensation and financial settlement are separate privileged actions.

The witness client/contract and fake test witness exist; the required independent
service, credential custody, durable journal and certified producer registry do
not. Source: `docs/plans/PRIVATE_BETA_SPEND_WITNESS_CONTRACT.md`. Configuration
hashes cannot independently attest the code actually running at an unchanged
upstream URL. Pin and verify producer revisions, retry policy and worker topology.

| Paid boundary | Admission/bound in reviewed code | Uncertainty / required evidence | Readiness |
| --- | --- | --- | --- |
| QG extraction/generation | `question_generator` envelope, 2 lifetime generations, max 10 questions; one gateway dispatch | Upstream section attempts can repeat within a job. Prove all extraction/models/retries in the bound; no universal operation billing lookup or invalid-output finality. Pin QG revision and scoped key. | BLOCKED |
| General / document Chatbot | Separate `general_chat`, `document_chat` envelopes; 15/6 messages and owned context | Configurable provider attempts, prompt/context bounds and durable history retention must match pricing profile. Lost/evicted history is not proof of no call. | BLOCKED |
| Document upload / import | `document_ingest` envelope, 1 shared ingestion including lecture import | Extraction, chunking, embeddings, index retries and hosted storage/compute require an explicit cost/control scope; cannot assume embeddings free. | BLOCKED |
| LectureScribe | `scribe_video`, one canonical source, <=3,600 seconds; signed provider operation binding, worker duration checks | Audio/STT, cleaning, cache behavior and optional processing stages must all fit a certified envelope. Provider status does not establish final external billing. | BLOCKED |
| Visual Notes | `visual_video`, one independent source, <=900 seconds; canonical authorization and one-time claim | Frame/image inference, transcription, analysis, retries and export resources; public/worker bypass closed on every replica. Rehearse held queued and already-processing anonymous jobs. | BLOCKED |
| Lecture chat / quiz | `lecture_chat`, `lecture_quiz`; owned canonical source, shared 6/1 quota, <=10 questions | Bound Groq tokens/context/attempts, including fallback routes. Quiz reopening is free; malformed output cannot automatically start another paid generation. | BLOCKED |
| Study prepare / chat / quiz | `study_prepare`, `study_chat`, `study_quiz`; primary reservations, separate Learning outboxes and fenced inference sequence | Preparation sequence bound 90, chat 3, quiz 10; exact work/configuration must be priced and certified. Local Ollama/embedding hosting is not assumed free. Pre-staging inference loss remains uncertain. | BLOCKED |
| Oral preparation/opening/model | `oral_session` parent, per-action model children and original 600-second deadline | OpenRouter routing, tokens, automatic transport retries, final evaluation and reconnect must remain in the same envelope; missing action result cannot authorize spending again. | BLOCKED |
| Oral STT/TTS and realtime | Same parent; bounded audio/characters/calls and meter-specific child permits, internal $5 ceiling, kill switch | ElevenLabs endpoint scope, credit-to-USD conversion, subscription/overage, live audio and external enforcement unverified. | BLOCKED |
| Worker/background tasks | Beta markers and spend checks on Study workers; Beta Oral excluded from legacy automatic evaluation | Prove all replicas/retry queues/old binaries stop or fence before resolution. A database flag cannot revoke an already dispatched provider request. | BLOCKED |
| Feedback / Admin review | SQL and manual processing; no paid AI summaries or provider dispatch | Infrastructure costs still exist; no paid feedback processing added. Consent blocks enabling analytics independently. | PASS (no AI path) |

## Public provider documentation checked

These describe products, **not this project's account settings or a verified
price**. Pricing profiles must be reviewed from current primary evidence for the
actual model, region, account, feature and deployed producer at approval time.

| Provider/control | Documented limitation | Required project-specific proof |
| --- | --- | --- |
| OpenRouter routing and key limits | Routing `max_price` filters unit prices. Key/account/workspace controls have eligibility and scope constraints; in-flight estimation does not include every non-token charge. Neither a filter nor a dashboard number proves a complete invoice ceiling. | Isolated Beta credential/account scope, applicable enforceable limit, all charge classes, fallbacks, reset policy, residual in-flight exposure and account read-back. |
| Groq spend limits | Organization/monthly controls have 10–15 minute tracking delay; in-flight requests can finish. A resetting shared monthly control is not a strict lifetime Beta cap. | Dedicated applicable billing scope, bounded request throughput/in-flight liability and isolated legacy behavior. Without that proof, exposure remains unknown. |
| ElevenLabs keys | Keys can restrict endpoints and credit quotas; credit units do not independently prove a USD all-in ceiling. | Scoped STT/TTS key, verified plan/overage/credit conversion and enforcement for all endpoints, retry and concurrency behavior. |
| Hosted/local model services | No account-specific financial control evidence obtained for QG/Chatbot/video inference or Study hosting. | Identify every downstream provider and infrastructure charge, certified pricing/bounds, independent enforcement and credential separation. |

Sources, accessed for this review:
[OpenRouter routing](https://openrouter.ai/docs/guides/routing/provider-selection),
[OpenRouter limits](https://openrouter.ai/docs/api_reference/limits),
[Groq spend limits](https://console.groq.com/docs/spend-limits),
[ElevenLabs authentication](https://elevenlabs.io/docs/api-reference/authentication).
No numerical model/token/video/audio price has been invented or copied into a
profile. Public documentation can change; evidence must be recaptured before launch.

## Exact unresolved exposure

There is **no defensible finite $50 + X bound** from the available evidence.
Missing controls include provider account scopes, actual tariffs/overages,
downstream retry/concurrency ceilings, hosted compute and the independent witness.
Delayed reports, in-flight requests, late adjustments and shared legacy keys can
exceed an internal reservation estimate. An unenforceable or stale profile cannot
be treated as a real external cap. Provider outages can strand the entire internal
fund without proving a refund is safe. This is a launch blocker, not a reason to
release holds or reduce recorded costs.

Proposed evidence package: timestamped official tariffs, model/version and maximum
units, all charge classes and rational rounding; pinned producer digest and retry
policy; isolated credential/account identifiers stored only in restricted evidence;
redacted cap read-back and enforcement documentation; independent review signature;
witness restore/acknowledgement tests; reconciliation and incident procedures.
Never place actual keys, billing secrets or sensitive provider evidence in this PR.

## Five-person checkpoint

Default cohort ceiling stays five and fund stays paused. A future approved pilot
must have explicit stop owners, warning thresholds and a bounded total liability
model before admission. At five, review observed and uncertain liabilities, actual
provider statements, remaining fund, safety incidents, consent/withdrawal operation
and retained artifacts. Expansion to twenty needs separate signed approval after
that review; no dashboard, feedback score or automatic job can grant it. Unspent
quota is not a promise of funded AI availability. The unconditional activation
hold stays until a separately reviewed change and explicit launch authorization.
