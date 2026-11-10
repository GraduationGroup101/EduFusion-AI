# Phase 3A-6 — Oral Exam integration

## Verified scope and architecture

Stacked on PR #73, `codex/private-beta-study-integration` at
`25f166631e053c3f09e4f51fe20faa73ef859a4e`. Refreshed main remains
`c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1`. No other repository change is needed
for this slice. Earlier LectureScribe provider PRs #65/#66 remain unmerged launch
dependencies. This PR includes no Phase 3A-7 implementation or rollout approval.

Oral Exam is implemented here: authenticated Express routes, primary PostgreSQL
session/turn storage, a leased WebSocket controller, OpenRouter structured output,
ElevenLabs speech, speculative opening generation, and a final-evaluation sweep.
Legacy generation has nested retries and next-question repair. Speculative
preparation and the sweep can spend without a connected browser. Reusing that
execution flow for Beta would let preparation, reconnects and reports escape
session-level accounting.

The smallest isolated change uses the existing material contracts, native
session/turn tables, lease capabilities, grounded assessment/scoring and report
reader. A Beta router and WebSocket controller select the durable execution
path before any legacy generation. Existing non-Beta routes, retry policy,
daily budgets, permissions, scoring, speech and background reports remain intact.
No frontend workflow or provider implementation is rewritten.

## Session and paid-boundary contract

- One `oral_session` lifetime unit and one immutable participant/session binding.
  Creation atomically reserves the primary ledger unit and stores the bounded
  material plus native ready session. There is no paid precompute. New keys,
  repeated preparation and delete/re-add cannot obtain another session.
- Start atomically commits the ledger receipt/debit and sets the native start
  and expiry to database statement time plus exactly 600 seconds. At least ten
  trial minutes must remain. A repeated start, including a lost COMMIT response,
  returns the original session/deadline. An abandoned ready/ended session does
  not automatically refund its reservation or create a replacement.
- Every paid boundary rechecks the committed primary receipt, participant,
  campaign, active learner, trial, original exam deadline, immutable material,
  pricing profile and current connection token where applicable. The trial and
  exam clocks continue while disconnected, waiting for a provider or recovering.
- Canonical Scribe material requires the participant's committed source receipt
  and owned native job/cache. Study material requires the owned, prepared Beta
  binding to that same source; it introduces no Study transcription/processing
  path. Existing bounded pasted-text input is reused. Beta extraction/upload
  and provider transcript fetching are blocked. Source removal or modification
  denies further inference; saved exam copies follow existing private-read rules.
- An action key plus request hash binds each opening, answer, speech utterance,
  STT turn and evaluation. A participant row lock serializes admission; durable
  call intent and liability are committed before sending. At most one unresolved
  action may exist in the session. Retries return confirmed `done` results, or
  stop on pending/uncertain/terminal state. No automatic paid repair or refund.
- Native leases still order reconnect attempts and fence old writers. A newer
  connection cannot replay in-flight generation. Confirmed decisions/audio can
  resume without inference; lost native progression acknowledgements recover
  from the same action and persisted turns. A disconnect never extends expiry.

| Boundary | Beta admission / recovery |
| --- | --- |
| HTTP create/preparation; `opening.prepare` | Reserve/create only. Direct legacy create/start refuses participants. Ready opening preparation cannot enter inference. |
| Opening / next question / answer / alternate examiner helpers | Durable action scope; current session identity must match. OpenRouter transport reserves liability before each call. One attempt; no Groq or alternate model/endpoint in the reviewed profile. |
| OpenRouter schema/grounding checks | Existing validators/scoring are reused. Any transport/validation uncertainty poisons the action, preventing nested repair calls and subsequent automatic spending. A valid saved decision is replayable. |
| Question TTS | Durable key hashes exact language/text; bounded to 1,200 characters, validated MP3 saved as base64 within the action's 4 MiB result bound. Cached playback does not call ElevenLabs again. |
| ElevenLabs STT / WebSocket audio | Durable turn/exchange key and full stream liability before opening. Stream closes on final output, disconnect, failure, 90-second stream timeout or exam deadline. Transcript and action result commit together under the live lease. An interrupted stream remains held; reconnect cannot open a second stream for that turn. |
| Client audio / reconnect | 6,400-byte PCM frames, existing 100 kB/s connection limit, persistent aggregate PCM budget at 32,000 bytes/second, at most 600 seconds and no faster than elapsed exam time plus two seconds. Counters span all connections and use the live token. |
| End / expiry / deterministic grading | No paid call. Native `ensureCore` keeps existing scoring. Saved answers, transcripts and available feedback remain privately readable after trial expiry or closed Beta flags. |
| Explicit final commentary | One durable action, while the original trial/exam clock is still live, after ending the exam. Reuses existing report validation. A lost feedback COMMIT acknowledgement reads the confirmed report; cached feedback is free after expiry. No extension of the ten-minute paid window. |
| Background evaluation / retry | Beta bindings excluded before the sweep's LIMIT, preserving legacy report progress. No automatic Beta report generation/retry. |

Beta uses deterministic conversational controls, cached question speech, no paid
welcome/closing speech and no regeneration fallback. These deliberately smaller
Beta behaviors require bilingual product acceptance before launch. Legacy users
retain the full existing conversation and speech behavior.

## Spend ceiling and kill switches

All additional settings are default off/empty in `.env.example`:
`PRIVATE_BETA_ORAL_ENABLED`, `PRIVATE_BETA_ORAL_SPEND_ENABLED`,
`PRIVATE_BETA_ORAL_PRICING_APPROVED`, and
`PRIVATE_BETA_ORAL_PRICING_PROFILE_SHA256`. Foundation, AI and existing Oral Exam
configuration are also required. The approval hash must equal `oral.profile()`
for the exact reviewed server configuration. It fingerprints model, endpoint,
voice IDs, credential hashes, speech models and liability constants. No key or
approval hash is exposed through public status/routes. Configuration changes
invalidate approval and old session profiles; do not repair that by resetting
their binding, timer or credit.

The database enforces a fixed **5,000,000 micro-USD ($5) admitted-liability ceiling
per session**. Reservations are monotonic and survive failures/reconnects; they
are never refunded automatically. Each transport must atomically fit before it
can send. Runtime roles cannot raise/reset the ceiling, change the profile or
rebind identity/material/action keys. Closing the spend switch stops new call
admission; shared campaign pause/revocation is checked under the participant
lock. The live socket rechecks every five seconds and aborts held transports;
expiry uses the original stored deadline. Already admitted remote work is not
proof of cancellation and retains its full liability.

| Call | Conservative reserved liability and hard local bounds |
| --- | --- |
| OpenRouter | $0.15/request; exact `openai/gpt-oss-120b` at the canonical HTTPS endpoint; input JSON at most 128,000 UTF-8 bytes, output at most 4,096 tokens, 25-second request deadline bounded by exam/trial. Routing requires parameters, disables fallback, caps prompt/completion at $1 per million tokens and per-request fee at zero. |
| ElevenLabs TTS | $1 per 1,000 UTF-16 characters, at most 1,200 characters/request; Flash v2.5, pinned reviewed voices, 20-second deadline bounded by exam/trial. |
| ElevenLabs STT | $0.10 per stream, assuming a reviewed maximum $0.60/hour and no minimum/extra session fees; Scribe v2 realtime; 90-second local stream and ten-minute aggregate session audio bounds. |

The pricing assumptions were checked against official documentation on
2026-11-07: [OpenRouter routing and price constraints](https://openrouter.ai/docs/guides/routing/provider-selection),
[ElevenLabs API pricing](https://elevenlabs.io/pricing/api), and
[ElevenLabs models](https://elevenlabs.io/docs/overview/models). Published prices
are evidence for review, not a guarantee for this account, voice licensing,
provider fees or remote cancellation. Before any approval, verify the actual
account/voice tariffs, tokenizer/request overhead, price-cap semantics, usage
reporting and a provider-side billing cap/termination guarantee. The local
ceiling bounds admitted liability under that approved profile; it cannot prove
an invoice cap if an external provider bills outside it or continues unknown
work indefinitely. That gap remains a launch blocker. No live pricing probe or
paid request was run.

## Recovery, uncertainty and operator requirements

`beta_oral_calls.done` confirms transport completion, not validated/published
application output. `beta_oral_actions.done` holds validated recoverable output.
Malformed JSON/audio, rejected grounding, timeouts, lost results and disconnects
after dispatch retain all liabilities. Even an HTTP rejection does not trigger
automatic repetition. If the action/result COMMIT acknowledgement is lost, read
the durable result before changing state. If the database is unavailable, stop;
a later retry reads state and cannot authorize another dispatch.

Permanently uncertain work has no TTL retry/refund. Before launch, implement and
rehearse a protected operator queue listing binding/action/call IDs, owner,
original deadline, cost holds, sanitized failure and evidence. Close gates and
fence every possible sender, including remote speech streams, before resolution.
Recover only a validated operation-specific durable result; never call the model
to discover whether a prior call completed. If paid output is permanently invalid
or lost and all producers are fenced, an authorized operator can mark the action
`terminal` with one of the constrained error codes and an opaque evidence
reference. The SQL contract and synthetic test preserve the consumed session,
held spend and original keys. Runtime has no evidence-column grant or operator
endpoint. Unknown work without proof of fencing remains quarantined. A goodwill
replacement is a separate audited product decision, not a replay of this session.
See `PRIVATE_BETA_OPERATION_RECONCILIATION.md`.

Valid model output lost before action staging, unfinished STT whose final text
was not durably saved, and contradictory restored journals require evidence;
they cannot be recovered automatically. Retention/erasure must preserve protected
deduplication tombstones. This slice supplies no production operator automation.

## Migration and future rollout dependencies

- New primary `029_beta_oral_exam.sql` follows the complete bundle through 028
  and existing native Oral Exam migrations. It adds only `beta_oral_sessions`,
  `beta_oral_actions`, `beta_oral_calls`, their indexes/uniqueness, checks, FKs
  and narrow runtime grants. No existing account, role, limit, material or
  session is backfilled/altered; no destructive down migration.
- Participant/session/operation identities, material/profile/cost ceiling and
  action/call identity are immutable to runtime UPDATE. Only counters and
  execution/result states are writable; terminal evidence requires a separately
  authorized operator. Foreign keys retain the fence if native deletion is
  attempted. No runtime DDL or credential changes are required.
- Protected controller approval remains through 021. Tests require 029 and the
  prior pending bundle to be rejected until independently approved. The new
  API/evaluation worker must not start before the approved primary bundle is
  applied: the legacy sweep intentionally reads the new binding table even
  with all feature flags off. Default-off flags do not waive schema readiness.
- No new learning-database/provider migration. Reading Beta Study material
  depends on #73's primary 028 and separately reviewed learning 005. Earlier
  provider migrations/admission and restore/cutover requirements still apply.
- Future rollout must use the backup/restore, old-image compatibility, restricted
  role and controller-approval sequence in `PRIVATE_BETA_MIGRATION_ROLLOUT.md`.
  Rollback retains the additive journals and Beta-aware admission barrier.
  Applications, delivery, activation, campaign work and every AI flag remain off.

## Verification and remaining launch blockers

Automated tests use synthetic accounts, real localhost WebSockets, mocked
OpenRouter/ElevenLabs and isolated PGlite/PostgreSQL databases. Coverage includes
duplicate keys/concurrent starts, lost start/action/report acknowledgements,
pending/uncertain model and speech calls, concurrent reconnect fencing, disconnect
during a pending lease claim without provider work, original
deadline expiry, persistent audio caps, current ownership/source revocation,
spend ceiling races, pricing drift, campaign/kill switches, default-off settings,
runtime privileges, archive reads after trial and legacy repeatable sessions.
Local `npm run check` passed lint, 540 backend tests, 270 frontend tests and the
frontend production build. After the final admission/privilege hardening,
`betaOral.test.js` passed 44/44 across PGlite and disposable PostgreSQL 18, and
lint passed again. Staging-controller tests passed (75, two environment skips),
Study Python tests passed (20), and both production-dependency audits reported
zero vulnerabilities. Final clean-commit CI evidence is recorded in the Draft PR.

Remaining launch blockers: approved primary/learning/provider migration and
deployment sequence; actual provider billing/cancellation caps and approved
pricing profile; protected operator reconciliation, monitoring, retention and
compensation policy; unrecoverable/indefinitely uncertain provider results;
restore-skew and live-provider contractual rehearsal; cohort/provider-wide cost
limits; remaining client keys/recovery UX and full Arabic/English acceptance in
the proposed Phase 3A-7. Earlier slices' recovery/history/public-admission
blockers remain. No real participant may activate or spend yet. Stop for review;
Phase 3A-7 requires a separate instruction.

## Exact changed files relative to PR #73

- `.github/workflows/ci.yml`
- `backend/.env.example`
- `backend/migrations/029_beta_oral_exam.sql`
- `backend/src/beta/access.js`
- `backend/src/beta/oral.js`
- `backend/src/oralExam/betaRealtime.js`
- `backend/src/oralExam/examiner.js`
- `backend/src/oralExam/realtime.js`
- `backend/src/oralExam/store.js`
- `backend/src/oralExam/voice.js`
- `backend/src/routes/beta.js`
- `backend/src/routes/betaOral.js`
- `backend/src/routes/oralExam.js`
- `backend/test/betaOral.test.js`
- `deploy/staging-cicd/test_backend_migrations.py`
- `docs/plans/PRIVATE_BETA_MIGRATION_ROLLOUT.md`
- `docs/plans/PRIVATE_BETA_OPERATION_RECONCILIATION.md`
- `docs/plans/PRIVATE_BETA_PHASE_3A_6_REVIEW.md`
- `docs/plans/PRIVATE_BETA_PHASE_3A_SCOPE.md`
