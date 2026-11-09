# Phase 3A-7C: Private Beta client integration and recovery

Review-only slice dated 2026-11-09 (Asia/Hebron). Stacked on Draft PR #76,
`codex/private-beta-cost-controls`, exact base
`621b0baa7203bab3db7faf10cdd2be2671c73d64`. Canonical main was refreshed;
no main or earlier stacked PR was merged. This completes development of the
7C slice for review, not launch authorization.

## Architecture and route audit

The existing React Router dashboard, visual theme, sidebar, language provider,
quiz renderer and Oral voice/resume hook are retained. A server-issued optional
participant marker from `/auth/me` selects a Beta-only route boundary inside that
shell. Ordinary accounts retain their original pages, service options, roles,
quotas and login response shape. Session restoration checks optional schema
existence before querying participants: an installation approved only through
021 still restores ordinary learner login. Actual database outages propagate.

The marker is presentation metadata, never authentication or launch approval.
Backend authentication rechecks the participant identity in the optional
`X-Beta-Participant` header before accepting requests from these views. Switching
accounts remounts the context and discards in-flight client responses. All new
Beta transports use canonical same-origin `/api`, including Oral WebSockets;
legacy provider override configuration is unchanged for non-Beta users.

| View | Canonical new-work endpoint | Saved/recovery reads |
| --- | --- | --- |
| Question Generator | `POST /question-generator/generate` multipart, existing two generations and combined max 10 questions | owned operation receipt, saved quiz renderer |
| General/Document Chat | `POST /chatbot/chat`, stable owned `private-beta` conversation | owned history, documents and operation receipt |
| Upload/import | raw `POST /chatbot/documents?filename=...`; `POST /chatbot/documents/from-lecture/:job` | owned documents, receipt; both paths share `document_ingest` intent/allowance |
| LectureScribe | `POST /lecture-scribe/jobs` | canonical committed source, transcript and operation receipt; 60-minute server bound retained |
| Visual Notes | `POST /lecture-scribe/visual/requests` | operation lookup then existing authenticated reader; 15-minute server bound retained |
| Lecture chat/quiz | `POST /lecture-scribe/jobs/:canonicalJob/chat` and `/quizzes` | existing owned histories and saved quizzes |
| Study | `POST /lecture-study/import` for the committed source only; bound `/lectures/:id/messages` and `/quizzes` | bound lecture/messages/quizzes/attempts and operation reads |
| Oral | journaled `POST /oral-exam/sessions`; existing same-session start/end/evaluation and canonical socket | owned sessions, turns, feedback and operation receipt |

Lecture Study's preparation is the sole derivation of the existing canonical
source, not a second source operation. Request recovery resolves that participant's
sole preparation work record. Lecture chat and Study chat use exactly the same
six-message allowance; both quiz surfaces use the same one-quiz/max-10 allowance.
No worker, provider protocol, paid transport, quota, settlement or duration policy
is rewritten by this slice.

## Durable client identity and recovery

`betaJournal.js` commits an IndexedDB readwrite transaction before dispatch.
Overlapping transactions serialize claims across tabs. A slot retains one active
intent, UUID, SHA-256 payload fingerprint and optional canonical operation ID.
Fingerprints include endpoint, sorted payload fields and full file bytes/name/
type/size. Prompts, files, source text, answers, cookies and resume credentials
are never stored in this journal. Account/role/participant scope isolates records.

Normal duplicates, refreshes and recovery buttons perform owned GET lookups;
they do not POST again. A completed record reads its existing receipt. Pending,
uncertain and unknown outcomes retain their key, including network failures,
pricing/budget holds and missing acknowledgements. No timeout grants credit or
frees a reservation. A different unresolved payload cannot replace the key.

Only the explicit **Resume the original request with the same inputs** action
may repeat a POST, using exactly the persisted key/fingerprint, after the owned
server lookup returns 404. It cannot substitute a new key, and a 503/outage never
counts as missing. Canonical server reservations, witness grants and provider
fencing remain authoritative even if an earlier HTTP request is still arriving.
A terminal intent can be deliberately cleared using **Start a separate request**;
that is a new admitted request, never a refund or promised replacement result.
One-unit source/import/Oral records do not offer that reset in the server list.

IndexedDB/WebCrypto failure blocks new paid actions, with no memory-only fallback.
Supported secure contexts are required. Oral also requires Web Locks and working
session storage for its existing private per-tab resume capability. Browser
eviction or manual site-data clearing cannot preserve a client-only key: owned
server operation pages remain the recovery source. Users are not instructed to
clear storage or create another intent for an uncertain operation. Retention and
provider reconciliation remain server/operator responsibilities.

Oral preparation never starts an exam on page load. Reconnect reads the existing
session, retains its original server deadline and native resume key/attempts,
and never creates a replacement session. The displayed countdown cannot increase
for the same session. Beta socket error messages stop capture and automatic
reconnect, including erroneous retryable paid-error envelopes. Legacy reconnect
behavior remains unchanged. End/read/available feedback remain accessible after
admission closes; the server determines whether a feedback action is safe/free.
Saved Study attempts expand their original explanation, model answer and rubric without a new request.\nDeterministic grading of a saved Study quiz uses a stable attempt key and grants
no AI allowance.

## Read models, Admin surface and UX decisions

`GET /beta/me` adds actual allowance/counter/limit data, server time, source and
Study/Oral bindings, sanitized admission categories and hardcoded false launch
readiness. `GET /beta/client/operations` pages 100 owned records with a UUID cursor;
all pages must be loaded before new work is offered. `GET /beta/client/requests/:key`
resolves owned journal keys. Neither endpoint dispatches providers or mutates
quota/money. A recorded receipt does not prove that an artifact remains available.
Opening results still uses the existing typed ownership-aware readers, which can
report artifact loss. Oral's parent quota commitment is not displayed as a
completed exam; active actions appear pending/uncertain. Contradictory native
ownership after restore holds the client projection and refuses receipt recovery.

Arabic/English status and recovery panels distinguish pending, completed record,
terminal failure, uncertain, budget/financial block, exhaustion, revocation and
expiry. Remaining quota and campaign money are displayed separately. Counts come
only from server records. No price, refund, successful output or launch readiness
is inferred. Trial time uses server timestamps and monotonic elapsed time.
Owned archives stay visible independently of paid button admission. Slow/missing
records show unavailable guidance rather than invented empty allowances.

Beta-only shell/navigation labels and control names are translated; native
language/direction, explicit form labels, keyboard focus, wrapping and responsive
cards preserve the existing visual structure. Recovery is user-triggered; loading
or refreshing a page never automatically submits new AI work. Generated text is
rendered as text, not injected HTML.

Existing protected Admin application review remains connected. New
`/dashboard/admin/beta-reports` uses `GET /admin/beta-client/{spend,queue,cases,alerts}`.
The API requires an active database-resolved Admin, retains the existing dedicated
operator/spend service authorization and applies no-store/rate limiting. It
whitelists operational metadata and numeric fund totals. No signing material,
privileged evidence, raw prompt/result, provider credential or pricing profile is
returned. The frontend makes no financial or reconciliation mutation.

### Intentionally unconnected routes

- Reconciliation open/probe/plan/apply/compensate/ack and financial commands,
  evidence signing, provider lookup details, expansion approval, pause/resume or
  launch controls are not generalized into browser forms. Their existing
  protected operator procedures and independently retained proof remain required.
- Independent Study URL/source creation, material extraction, arbitrary lecture
  import, provider direct URLs, public paid Visual admission, job restart/retry,
  and Oral replacement/deletion are not offered to Beta participants. Recovery
  uses the canonical recorded operation instead.
- Beta conversation/document/Study destructive editing, shared-library curation,
  full native Study analytics and document-original download are not added to
  these compact Beta views. Existing non-Beta pages/routes remain unchanged.
- Operator alerts are read-only summaries here; installation of external paging,
  scheduling, delivery and monitor credentials remains an operational blocker.

## Migration and rollout dependencies

No SQL migration, grant, migration approval or provider repository change is added.
The full stacked primary bundle through **031**, separate learning bundle through
**006**, prior provider PRs and reviewed restricted-role/witness contracts remain
dependencies before any future synthetic staging rehearsal. Controller approvals
remain through 021. Source merge cannot approve those migrations or promote an
unready backend. Follow `PRIVATE_BETA_MIGRATION_ROLLOUT.md`; this PR does not
perform any part of that production rollout.

`PRIVATE_BETA_CLIENT_ENABLED=false` is a new default-off paid-client admission
switch. Readable Beta archives remain visible when it is false. Every existing
application, delivery, activation, AI, feature, operator and spending switch
remains default off. `spend.assertActivation()` remains an unconditional hold,
even with all flags set true. The invitation page has no activation button.
Closing client admission is not provider cancellation; contain using existing
server gates and producer fencing, preserving journals and results. Do not roll
back to a pre-Beta sender that ignores the existing holds.

## Acceptance evidence and limitations

Automated providers, SMTP, OAuth, witness, prices and billing are synthetic.
Browser tests intercept every API and abort external origins. Fresh ephemeral
PostgreSQL/PGlite databases are the only migration targets; temporary servers
are stopped. The PR CI is the exact-head authority for final suite counts.

Local evidence: 610 backend tests; 317 frontend tests; 20 Chromium/Chrome browser acceptance tests;
20 Study Python tests; 75 controller tests (two Windows-specific local skips);
lint/build and both production dependency audits pass. New owned-client tests
pass 26/26 across PGlite and real PostgreSQL 18, covering concurrent reads, active Admin authorization,
redaction, restore ownership skew, pre-022 login compatibility and the immutable
activation hold. Complete backend and PostgreSQL-service CI counts are recorded
in the Draft PR. Browser scans cover five Beta views in each language at 360px
and 1280px, WCAG A/AA automated rules, keyboard focus and archives with budget
admission closed. This is not a manual screen-reader or real-device certification.
Journal tests cover competing claims, reload, uncertain acknowledgements, exact
same-key resubmission, file hashing, account switches and storage failure. Native
voice and Beta UI tests cover reconnect/error fencing and the non-resetting clock.

Production dependency audits report zero vulnerabilities. A full development
dependency audit reports six advisories in existing Vite, Vitest/mocker, source-map-js,
PostCSS selector parsing and jsdom's undici chain; these require a separate
dependency-maintenance review. No test or development server is exposed publicly.

## Remaining launch blockers

7C acceptance does not remove any 7A/7B financial or recovery blocker. The external
spending bound is still **unknown**, with no verified finite `$50 + X` exposure.
The $50 fund and $5 Oral counter are internal liability policies, not external
billing caps. Required work remains: independently certified non-rollback witness;
verified immutable tariffs and deployed producer envelopes; enforceable dedicated
provider billing controls including in-flight/late work, shared accounts, delayed
invoices, routing drift, metered compute, rounding/fees/taxes/FX; complete provider
recovery/billing journals and fencing; and evidence/key provisioning.

Permanently uncertain provider outcomes, permanently invalid paid output and
missing/partially published artifacts cannot be repaired by browser retries or
invented refunds. Retain 7A holds until verified recovery or evidence-backed,
fenced operator resolution. Rehearse database/witness restore skew, outages,
shutdown/monitor escalation, all migration/provider dependencies and the five-user
checkpoint. Full twenty-person allowance affordability at $50 remains unproven;
fifteen additional participants still require explicit signed review. Human
Arabic/English acceptance, microphone/device and assistive-technology checks in an
approved isolated environment remain required. No real participants were activated,
emails sent, paid inference performed, billing changed, production migrations
approved/applied, merge or deployment performed. Stop for review; no launch work.

## PR #77 final acceptance corrections

This follow-up keeps PR #77 Draft and preserves the unconditional launch hold.

- Match the authoritative Question Generator readForm contract: nonempty PDF,
  DOCX, TXT or PPTX; maximum 4 * 1024 * 1024 bytes. The Beta picker advertises
  those extensions with accessible Arabic/English guidance and local validation.
  Unsupported DOC, empty and oversized selections cannot create a journal entry
  or submit an AI request. Backend validation remains authoritative. Non-Beta
  pickers and provider behavior are unchanged.
- Replace the corrupted document-selector placeholder with explicit U+2014.
  Its empty value and required selection remain. Browser tests verify its text
  and code point in both languages at 360px and 1280px.
- The recovery review reproduced a stale-response race: a completed operation's
  result GET could resolve after an account switch. Canonical Beta GETs now
  verify the original account scope before returning data. The best-effort
  post-dispatch lookup also rechecks scope before returning its response. Tests
  cover late paid responses and late saved-result recovery. No retry, replacement
  operation, credit release or provider dispatch is introduced.
- Native Oral public responses support failed as a terminal status. The metadata
  projection and Beta view now recognize that failure and retain readable saved
  transcripts/feedback. Unresolved paid-action holds still take precedence.
  Deadline, scoring and settlement policies are unchanged.

| Focused review | Contract and regression evidence |
| --- | --- |
| Request identity | Metadata-only IndexedDB intents retain their original key after reload/refresh. Competing tabs dispatch once. Switching accounts 7 -> 8 -> 7 isolates account 8 and recovers account 7's original key with no second POST. Late responses are discarded after an identity change. |
| Closed admission archives | Owned result GETs, transcripts, quizzes, Study attempts/model answers/rubrics and Oral answers stay readable with feature admission disabled and campaign budget blocked. Archive opening submits no new AI work. |
| Oral reconnect/deadline | Native resume keys/attempts, uncertain-error socket fencing and server timestamps remain authoritative. Reconnect/refresh cannot increase the countdown; terminal failed sessions do not offer reconnect. |
| QG/chat shapes | Multipart counts/language/difficulty map to the backend validator; QG consumes quiz.questions or saved text. Chat reads messages[].content; documents use owned documents[].id/title. |
| Lecture/Study shapes | Lecture history uses message content and saved quizzes contain questions. Study messages use question/answer; quiz lists resolve through the owned quiz GET. Attempts expose score/total and feedback prompt/explanation/answer/rubric. Existing typed readers remain the access boundary. |
| Oral/Admin shapes | Oral reads session, server_now/expires_at, public turns/exchanges and evaluation score/commentary. Admin consumes existing redacted spend/list projections. No privileged evidence or provider body is generalized into the UI. |

The focused file/journal/Oral suite passes 51 tests. Browser acceptance passes
20 tests, including unsupported DOC rejection, PPTX submission using mocked
admission, Unicode/ARIA guidance, account switching and closed-admission archives.
Full final-commit CI results are linked in PR #77. This review adds no migration,
grant, provider contract, dependency or launch flag.

## Proposed next separate phase (not implemented)

**Private Beta Feedback, Admin Feedback Analytics and End-to-End Readiness Review**
should use three bounded, independently reviewable changes:

1. **Participant feedback intake**: propose additive storage and an authenticated,
   CSRF-protected, rate-limited/idempotent API; bilingual accessible forms with
   structured ratings/tags and bounded optional notes. Allow post-trial feedback
   without reopening AI admission. Link only owned operation IDs by participant
   choice; never automatically attach prompts, documents, recordings, transcripts,
   tokens or privileged evidence. Review consent, retention and access/deletion
   policy before implementation.
2. **Protected Admin analytics and triage**: cohort/feature summaries, recovery
   friction and structured failure categories; protected review and audited
   triage. Minimize identities/free text and review exports separately. Use
   database aggregation without paid AI summarization. Feedback cannot authorize
   compensation, quota changes, expansion or launch.
3. **Readiness review and acceptance evidence**: mocked end-to-end journeys for
   all features, feedback and Admin roles, Arabic/English/mobile/accessibility,
   expiry/revocation, duplicates, reconnects and cross-database recovery. Review
   migration/provider dependencies, restore/fencing, budgets, kill switches,
   escalation and the five-user checkpoint. Deliver an explicit pass/blocker
   matrix and human/device acceptance plan.

Keep every launch switch default off and retain the unconditional financial
hold throughout. External billing certification, the independent witness and
permanently uncertain provider outcomes remain separately evidenced launch
blockers. This proposal grants no merge, migration approval/application,
deployment, enrollment, email, paid request, production billing change or launch
authorization. No next-phase code is included.

## Exact changed files

44 files relative to the exact PR #76 base:

- .github/workflows/ci.yml
- backend/.env.example
- backend/src/app.js
- backend/src/beta/client.js
- backend/src/beta/questionGenerator.js
- backend/src/middleware/auth.js
- backend/src/routes/auth.js
- backend/src/routes/beta.js
- backend/src/routes/betaClientAdmin.js
- backend/src/routes/betaOral.js
- backend/test/betaClient.test.js
- docs/plans/PRIVATE_BETA_PHASE_3A_7C_REVIEW.md
- frontend/e2e/beta-client.spec.js
- frontend/package-lock.json
- frontend/package.json
- frontend/playwright.config.js
- frontend/src/App.jsx
- frontend/src/components/beta/BetaContext.jsx
- frontend/src/components/beta/BetaLecture.jsx
- frontend/src/components/beta/BetaOperations.jsx
- frontend/src/components/beta/BetaOral.jsx
- frontend/src/components/beta/BetaQuestionChat.jsx
- frontend/src/components/beta/BetaRoutes.jsx
- frontend/src/components/beta/BetaSummary.jsx
- frontend/src/components/layout/DashboardLayout.jsx
- frontend/src/components/layout/Sidebar.jsx
- frontend/src/context/AuthContext.jsx
- frontend/src/hooks/useOralExamVoice.js
- frontend/src/i18n/betaClient.js
- frontend/src/i18n/index.jsx
- frontend/src/index.css
- frontend/src/pages/BetaAdminReports.jsx
- frontend/src/pages/BetaPages.jsx
- frontend/src/services/betaClient.js
- frontend/src/services/betaJournal.js
- frontend/src/services/oralExam.js
- frontend/src/test/BetaContext.test.jsx
- frontend/src/test/BetaFilePicker.test.jsx
- frontend/src/test/BetaJournal.test.js
- frontend/src/test/BetaOralClient.test.jsx
- frontend/src/test/BetaPages.test.jsx
- frontend/src/test/BetaWorkspace.test.jsx
- frontend/src/test/OralExamVoice.test.jsx
- frontend/vite.config.js
