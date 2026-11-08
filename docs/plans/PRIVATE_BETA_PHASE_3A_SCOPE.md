# Phase 3A assessment and PR sequence

## Baseline and boundary

The initial assessment shipped in PR 69, on PR 68 and unmerged PRs 67 and 66.
Phase 3A-2 is PR 70 on PR 69. Phase 3A-3 is PR 71 with provider PR 65.
Phase 3A-4 is PR 72 with provider follow-up PR 66. Phase 3A-5 is PR 73 on PR 72.
Phase 3A-6 is PR 74 on PR 73. Phase 3A-7A is PR 75 on PR 74.
Phase 3A-7B stacks on PR 75; it does not authorize deployment or 7C.
Later slices remain proposals, not implemented or
authorized for rollout by this PR.
The reviewed activation gate, admission, mail and AI switches stay default off.
No deployed settings or provider deployments are changed by these PRs.

The complete scope is larger than a single safe integration. It spans primary
PostgreSQL, independent learning PostgreSQL, synchronous HTTP services, persistent
provider jobs, local workers and oral WebSockets. Each slice must retain all
existing-user behavior and keep every unfinished beta work route closed.

## Independently reviewable slices

| Slice | Endpoint/implementation boundary | Quota and acceptance |
| --- | --- | --- |
| 3A-1, PR 69 | POST /api/question-generator/generate; primary ledger and result receipt | Two lifetime generations, 1–10 combined questions each; validated multipart fingerprint; one durable dispatch winner; atomic result/debit; owner-only replay; uncertain outcomes hold their credit |
| 3A-2, PR 70 | routes/chatbot.js; academicAssistant boundary; canonical chatbot app/api.py | General 15 messages; document ingestion 1 including from-lecture import; document chat 6; mode and ownership validated before academic/provider branches; immutable source revocation rules for cached answers |
| 3A-3, PR 71 | routes/lectureScribe.js jobs; routes/lectureVisual.js requests/retry/open; LectureScribe api.py and visual_notes worker/media ingestion | One Scribe source <=3600 seconds; one independent Visual source <=900 seconds; trusted metadata and measured duration before inference; reject live/unknown/oversized media; cache and source binding cannot bypass caps |
| 3A-4, PR 72 | lectureScribe jobs/:id/chat and /quizzes; lectureTools/index.js | Six lecture messages and one <=10-question lecture quiz, shared with Study; provider/Groq variants use the same primary buckets and source entitlement; atomic native history/quiz/receipt/debit, single-send permits and fenced unknown outcomes |
| 3A-5, PR 73 | routes/betaStudy.js; beta/study*.js; scripts/betaStudyWorker.js; Python IPC; primary and learning migrations | One canonical source derivation; exact shared 6-message/1-quiz buckets. Primary transactional dispatch outbox; separate learning journal and publication outbox; per-inference dual fencing; receipt visibility after primary settlement; no automatic inference replay after uncertainty |
| 3A-6, PR 74 | beta/oral.js; routes/betaOral.js; oralExam/betaRealtime.js; existing examiner/voice/store; primary 029 | One durable session, exactly 600 server seconds; atomic ledger start; stable reconnect deadline and paid actions; bounded speech/model liabilities with default-off pricing approval/kill switches; no automatic retry of uncertain outcomes or Beta background reports |
| 3A-7A, this PR | Admin reconciliation API; restricted functions/audit; primary 030 and learning 006; existing-result adapters; monitor | Version-bound signed evidence, retained holds/fences, provable result recovery, conservative no-work release, terminal paid-invalid resolution and explicit one-time compensation; permanent uncertainty stays held |
| 3A-7B, this PR | Global cost controls and launch safety | One $50 fund across all campaigns, durable operation envelopes, independent signed dispatch witness protocol, provider/feature/participant ceilings, cost observations, fenced financial settlement, alerts and a signed five-user checkpoint. No production tariffs/witness/billing caps are installed; activation remains blocked. The $5 Oral counter is not an invoice cap. |
| 3A-7C, proposed | Client integration, bilingual UX and acceptance | Stable client operation keys, recovery/history UX, cross-feature bypass and fault acceptance, Arabic/English launch rehearsal. Not started by 7A. |

Slices 3A-3 and 3A-5 must coordinate a common canonical video/source binding.
Study import, preparation retry, re-transcription and delete/re-add cannot obtain
a second lecture. Language/mode/version changes cannot mint another source.
Source receipt/resource linkage must be reviewed before enabling either slice.
The existing lifetime limits in beta/policy.js and migration 022 retain 3600/900
seconds and the shared ledger feature names.

## Verified endpoint and service evidence

Gateway source at the stacked baseline was inspected across routes/chatbot.js,
questionGenerator.js, lectureScribe.js, lectureVisual.js, lectureStudy.js and
oralExam.js; lectureTools/index.js; lectureStudy/store.js; the study worker;
oralExam/store.js and realtime.js. The full Phase 0/1 endpoint map remains in
PRIVATE_BETA_PHASE_0_1.md.

Related sources were read through GitHub without execution or mutation.
These hashes identify file blobs, not running deployment revisions.

| Repository and file | Inspected blob |
| --- | --- |
| nezarYousef/question-generator-ai, api/api_main.py | 46208f8665f49ae89790c40a6f976be1a5ed135b |
| GraduationGroup101/EduFusion-Chatbot, app/api.py | fd2d4f199fee3dc4eb49d2776480ecee8be43388 |
| GraduationGroup101/LectureScribe-AI, api.py | 4da3a45d20c78a7f2de60156568aa705d77e2a8c |
| GraduationGroup101/LectureScribe-AI, visual_notes/worker.py | c458ad73f0c3555cdeb6dbd62af4ff55a02c75dc |

The quiz generation handler has no durable operation replay/result lookup.
The chatbot has additional upload/indexing, document chat and lecture-answer
paths. Scribe jobs expose duration after processing but have no reviewed
per-beta maximum-duration contract on gateway creation. Visual worker download
limits currently distinguish guests from trusted gateway requests.
The provider's independent public Visual Notes admission remains a launch gate.

## Safety and remaining blockers

A primary ledger transaction cannot atomically commit with a separate provider
or learning database. A timed-out POST may have incurred cost. It must not be
refunded and retried automatically. The first slice guarantees a single gateway
dispatch per logical key and durable successful replay. Unknown outcomes remain
reserved for reconciliation. It cannot recover a lost provider result until
provider operation lookup or a durable idempotent provider adapter is supplied.
There is no automatic TTL-based refund.

The 3A-2 adapter additionally distinguishes confirmed pre-target failure from
target uncertainty, and checks canonical safe-history/document access before
receipt delivery. PRIVATE_BETA_OPERATION_RECONCILIATION.md specifies the review
queue, evidence, fencing and invalid-output terminal resolution required before
launch. That operator/provider recovery work is still a blocker, not shipped
automation. Beta learners have no academic record; their validated requests
enter the quota adapter before the legacy academic classifier can run.

Primary/learning coordination must use outboxes, operation uniqueness and worker
fencing. A crash after primary reserve or before learning settlement must be
recoverable without granting a second credit or running inference twice.
Shared work needs separate participant-entitlement and provider-compute lineage.

Authoritative 3600/900-second admission must precede paid processing inside the
provider/worker as well as the gateway, including unknown YouTube metadata,
cached artifacts and media measured after download. Client duration claims are
insufficient. Unfinished video and Study adapters stay blocked in this slice.

Existing rate limits are retained. Beta lifetime accounting supplements them.
Provider cost accounting, bounded internal retries, cohort spend ceilings,
provider public admission and end-to-end fault recovery remain prerequisites
for opening real activation or AI access.
