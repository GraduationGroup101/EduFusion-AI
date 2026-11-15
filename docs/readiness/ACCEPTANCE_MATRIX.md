# Formal readiness and bilingual acceptance matrix

> **Historical readiness review at the recorded revisions.** Preserve its findings and NO-GO evidence; it does not establish today's deployment state. [Current architecture](../current-architecture.md) supersedes the old Witness/local-model requirements with the owner's hosted-API/PostgreSQL replacement decision, while explicitly retaining the incomplete/unmerged status. This update grants no launch approval.

Read with the [status definitions](README.md) and [test record](TEST_EVIDENCE.md).
PASS applies only to the evidence named in the row. Tests use synthetic accounts,
mocked external services and disposable databases. No production/staging migration
or real provider was used. BLOCKED and NOT TESTED are not implied passes.

Evidence families:

- **DB:** `backend/test/beta{Foundation,Applications,QuestionGenerator,Chatbot,Video,LectureTools,Study,Oral,Operator,Spend,Client,Feedback,FeedbackAdmin}.test.js`.
  CI's beta-postgres job runs these against PGlite **and** PostgreSQL 18;
  Study's helper creates a second independent disposable Learning Database.
- **WEB:** `frontend/e2e/beta-client.spec.js`, `beta-feedback.spec.js`,
  `feedback-admin.spec.js` with API interception, actual React, Chromium and axe.
- **UNIT:** `frontend/src/test/Beta*.test.*`, feedback Admin tests, auth/session
  tests, Python Study tests and protected controller tests; exact totals in the
  test record. Existing unrelated regression tests remain enabled.
- **PROVIDER:** provider `tests/test_beta_video.py`,
  `tests/test_canonical_transition.py` and the complete CI test suite at its pinned
  head. The fresh failing UI case is explicitly separated from passing assertions.
- **STATIC:** pinned source/SQL/PR metadata inspection, not runtime certification.
- **PROBE:** `probes/client-isolation.cjs` and `OBSERVATIONS.json`.

## Stack, authorization and lifecycle

| ID | Requirement / scenario | Status | Evidence and limit |
| --- | --- | --- | --- |
| D01 | Exact primary PR #66–#79 and provider #65–#66 base/head ancestry | PASS | GitHub metadata and local merge-base checks; DEPENDENCIES.md/JSON. All Draft/unmerged. |
| D02 | Exact three-database migration order and digests | PASS | 33 primary, 6 Learning, 1 provider SQL enumerated and SHA-256 pinned. |
| D03 | Promotion compatible with protected migration approval | BLOCKED | Controller allows through 021; image readiness requires all bundled SQL. No 022–033 approval. |
| D04 | All feature/activation flags default off; unconditional financial hold | PASS | STATIC .env examples, `spend.assertActivation`; DB Spend all-flags rejection and WEB inert activation. |
| D05 | Actual least-privilege runtime/Study/operator/analytics credentials | BLOCKED | SQL capability tests exist; proposed operational logins and grants are not certified. |
| J01 | Campaign-aware application entry; closed campaign hidden | PASS | Applications routes/tests and frontend request-entry tests. |
| J02 | Admin-only approval and one-time 72-hour invitation | PASS | DB Applications mocked SMTP, token hash, outbox, duplicate/concurrent acceptance and expiry scenarios. |
| J03 | Google binding and atomic seven-day allowances | PASS | DB Applications mocked OAuth, verified identity, transaction rollback and existing Google regression. Real activation remains held. |
| J04 | Real DNS/mail/OAuth callback configuration and delivery | BLOCKED | No email, real exchange or account configuration tested; explicit operational approval required. |
| J05 | Expiry/revocation, server clock, no new AI, saved owned reads | PASS | Foundation/Client/feature DB expiry cases; WEB financially blocked archives. Account disable still denies authentication. |
| J06 | Existing non-Beta auth/roles/rate limits remain on legacy paths | PASS | Auth and legacy regression suites plus feature ordinary-account cases. No deployed behavior certification. |

## AI feature and recovery journeys

| ID | Requirement / scenario | Status | Evidence and limit |
| --- | --- | --- | --- |
| A01 | QG max 2 generations, 10 questions, admission before paid work | PASS | DB QuestionGenerator duplicate/concurrent/invalid input/provider-failure tests. |
| A02 | QG file contract PDF/DOCX/TXT/PPTX, DOC rejected | PASS | BetaFilePicker regression + WEB canonical form tests. |
| A03 | QG timed-out or permanently invalid paid output has provable finality | BLOCKED | No universal provider lookup/billing proof; retain uncertain reservation, no blind retry. |
| A04 | General Chatbot 15 / Document Chat 6, ownership and retry safety | PASS | DB Chatbot concurrency, owned session/document binding and alternate route cases. |
| A05 | Document ingestion 1, including lecture import/index boundaries | PASS | DB Chatbot ingestion/import aliases, foreign ownership and duplicate tests. |
| A06 | Lost Chatbot reply recovery when history/provider artifact unavailable | BLOCKED | Durable gateway receipt cannot reconstruct unavailable/evicted upstream content; no second dispatch. |
| A07 | Scribe one canonical source <=60 min; Visual one independent <=15 min | PASS | DB Video and PROVIDER duration boundaries reject unknown/live/untrusted/oversize before expensive dispatch. |
| A08 | Duplicate/cache/retry/alternate video endpoints cannot create Beta work | PASS | DB Video and provider operation/claim/fencing cases. Actual replica ingress policy still D05. |
| A09 | Public Visual status, both languages, old results available | FAIL | Fresh provider canonical-transition UI test races document creation (S-05). Historical pass does not erase fresh failure. |
| A10 | Anonymous queued/running transition rules at server/worker boundaries | PASS | Provider transition mocked tests; held queue and paid-stage fence reviewed. No live cutover performed. |
| A11 | Actual queued/running mixed-version cutover and artifact restore | NOT TESTED | Requires isolated multi-worker/mock rehearsal; real production jobs not accessed. |
| A12 | Lecture chat 6 / quiz 1, <=10 questions, canonical ownership | PASS | DB LectureTools native and alternate Groq/provider endpoint tests. |
| A13 | Reopen transcript, saved replies/quizzes without another debit | PASS | DB LectureTools/Client read tests and WEB owned archive fixtures. |
| A14 | Study reuses committed Scribe source, no independent source grant | PASS | DB Study rejects foreign/incomplete/legacy/alternate imports. |
| A15 | Native/Study exact shared lecture_message and lecture_quiz buckets | PASS | DB Study actual native endpoints share credits and reject cross-endpoint key reuse. |
| A16 | Primary/Learning outages, crashes, partial publication and lost ACK | PASS | DB Study dual-database staged/private publication, lost COMMIT/ACK, rollback-marker and stale-worker scenarios; Python worker admission tests. |
| A17 | Lost inference before durable Study staging can be safely rerun | BLOCKED | Cannot prove no paid work; remain uncertain and fenced. This is intentionally not a retry path. |
| A18 | Study saved results/attempts after closed AI gates | PASS | DB Study quiz grading/reads and WEB saved explanations/model-answer fixtures. |
| A19 | Exactly one Oral session; 600-second server deadline/reconnect | PASS | DB Oral duplicate creation, HTTP/WS lease, expiry/reconnect and original-deadline tests; BetaOralClient tests. |
| A20 | Opening/model/STT/TTS/evaluation/retry all remain fenced | PASS | DB Oral action/call/spend ceilings and mocked transports; legacy automatic evaluation exclusion. |
| A21 | Oral saved answers/transcript/available feedback remain readable | PASS | DB Oral closed-session read/ownership cases; WEB archives. Unavailable feedback is not invented. |
| A22 | Uncertain Oral calls never auto-repeat; durable result recovery | PASS | DB Oral confirmed-action replay versus pending call fencing tests. External finality remains F07. |
| A23 | Real audio/reconnect latency and mobile device microphone behavior | NOT TESTED | No paid STT/TTS, live audio or physical device acceptance. |

## Security, concurrency and financial boundaries

| ID | Requirement / scenario | Status | Evidence and limit |
| --- | --- | --- | --- |
| S01 | API current-session role, ownership and participant-header mismatch | PASS | Auth/feature DB tests, middleware inspection; no reliance on client IDs. |
| S02 | CSRF / WebSocket Origin and session authorization | PASS | Existing auth/realtime regression and STATIC CSRF/WS checks. Real reverse-proxy policy remains D05/J04. |
| S03 | Durable account-scoped IndexedDB keys across refresh/tabs | PASS | BetaJournal tests and WEB concurrent tabs/reload original-key assertions. |
| S04 | General AI delayed 401 cannot clear new account; A→B→A fenced | FAIL | PROBE confirms missing revision, clears new identity, accepts old success; S-01. No demonstrated server ownership bypass. |
| S05 | Feedback/Admin immediate clear, remount, delayed errors and ABA | PASS | WEB feedback rapid switches, old recovery, stale 401, foreign withdrawal; Admin delayed review and switch-back cases. |
| S06 | Atomic quota reservation/settlement under concurrent operations | PASS | DB Foundation and all feature concurrency suites. PGlite serialization alone is not concurrency proof; PG job provides independent connections. |
| S07 | Operator Admin roles, proof, CAS, audit rollback and producer fence | PASS | DB Operator and feature recovery tests. Actual signed producer/billing proof remains F07. |
| F01 | One shared $50 internal campaign ledger, all in-flight liabilities | PASS | DB Spend cross-campaign races, exhaustion and alternate SQL admission tests. Does not prove invoice cap. |
| F02 | Pricing drift/expired profile, outage, lost ACK, restore skew stop work | PASS | DB Spend synthetic witness and signed fixture tests. No real prices used. |
| F03 | Global/feature/participant/provider kill, warning and hard stop logic | PASS | DB Spend and Oral meter tests; monitor alert dedup assertions. Actual scheduler/alert delivery remains P06. |
| F04 | Independent witness installed/certified outside restore domains | BLOCKED | Client + contract + test fixture only. No independent service/keys/operational evidence. |
| F05 | Verified tariffs, deployed producer bounds and enforceable billing cap | BLOCKED | Public docs do not establish project limits; exact exposure not finitely quantified. Financial report. |
| F06 | $5 Oral counter correctly described as internal liability | PASS | Source, tests and UI disclaimers; no external guarantee asserted. |
| F07 | Unknown paid outcomes resolved by sufficient proof and fencing | BLOCKED | Some providers lack final operation/billing proof. No TTL release, blind retry or unsupported refund allowed. |
| F08 | Five-person checkpoint; expansion requires explicit review | PASS | DB Spend cohort/signed expansion checks. No five-to-twenty approval exists. |
| F09 | All twenty full allowances proven affordable within $50 | BLOCKED | No verified complete cost envelope; internal budget may block while quotas remain. |

## Feedback, privacy and operations

| ID | Requirement / scenario | Status | Evidence and limit |
| --- | --- | --- | --- |
| P01 | Participant-only feedback, after trial, bounded structured answers | PASS | DB Feedback validation/ownership/idempotency tests and WEB expired-trial fixture. No AI reopening. |
| P02 | Explicit owned operation linking; no automatic learning payload | PASS | DB input whitelist/link authorization; WEB opt-in and no answer drafts in storage. Optional free text still needs participant minimization guidance. |
| P03 | Submission recovery/withdrawal/dedup across concurrent tabs | PASS | DB Feedback transaction/receipt tests and WEB lost-ack/reload/foreign recovery scenarios. |
| P04 | 90-day answers/180-day receipts, no expired or withdrawn resurrection | PASS | DB Feedback/Admin SQL read filtering and redaction/maintenance failure tests. Backup resurrection still P07. |
| P05 | Admin analytics purposes are authorized by current participant consent | BLOCKED | v1 notice explicitly excludes analytics. New version, explicit consent and SQL eligibility needed; S-02. |
| P06 | Restricted maintenance scheduling/heartbeats/alerts actually operated | BLOCKED | Default dry-run script, stale heartbeat closure and immutable alerts exist; scheduler, recipients and incident ownership not certified. |
| P07 | Independent audit/deletion anchor and backup replay rehearsal | BLOCKED | No installed external sink or successful combined primary/Learning/provider restore rehearsal. |
| P08 | Admin vs participant DB/API privileges, separate capabilities | PASS | DB FeedbackAdmin session/grant/role/table-privilege/TLS/binding tests; 032 preserved. Operational credentials D05. |
| P09 | Five-user aggregates suppressed, denominator and missing ratings correct | PASS | DB FeedbackAdmin five-user suppression, ten-answer means/counts, retained receipt denominator and missing-cell tests. |
| P10 | No differencing/trend fabrication; conservative release thresholds | PASS | DB FeedbackAdmin contributor-batch changes/complements; 3 disjoint weeks x20 makes pilot trends unavailable. |
| P11 | Audited purpose-bound structured/text review and CAS triage | PASS | DB FeedbackAdmin read/mutation audit, rollback, duplicate command and concurrent triage/withdrawal tests. |
| P12 | Withdrawal/audit outage never resurrects text or notes | PASS | DB FeedbackAdmin redaction receipts and expiry tests; API no-store and UI timed clearing. |

## Arabic/English, mobile/desktop and whole-system acceptance

| ID | Requirement / scenario | Status | Evidence and limit |
| --- | --- | --- | --- |
| U01 | English LTR and Arabic RTL at 360px and 1280px: AI workspaces | PASS | WEB loops for QG, Chatbot/documents, Scribe/Visual/Study/tools, Oral and account; keyboard, no clipping, axe WCAG2/2.1 AA tags. Fixture APIs. |
| U02 | English/Arabic feedback consent, confirmation, recovery, withdrawal | PASS | WEB four viewport/language combinations, keyboard and axe; actual v1 notice, not approval for analytics. |
| U03 | English/Arabic protected Admin suppression/triage | PASS | WEB four viewport/language combinations, queue/review/notes, keyboard and axe. Synthetic permitted capabilities. |
| U04 | Unicode file guidance and em dash placeholder | PASS | WEB .pptx/.doc regression and code point U+2014 assertion in both languages/mobile. |
| U05 | Pending/uncertain/failure/quota/trial/revocation/budget distinctions | PASS | BetaContext/Pages/Workspace unit cases, DB Client response contract tests and WEB blocked archives; no invented credits/refunds/success. |
| U06 | Browser → real API → Study/provider mock wire-level full journey | NOT TESTED | Existing suites test layers separately; no complete ephemeral multi-service harness or fresh combined run. |
| U07 | Screen reader, zoom/reflow and physical mobile browser acceptance | NOT TESTED | Axe/keyboard/viewport emulation is useful but does not replace assistive-technology/device review. |
| U08 | Firefox/WebKit and Arabic pedagogical/linguistic human acceptance | NOT TESTED | No new browser engines or independent language reviewer acceptance obtained. |

No row certifies production behavior or permission to enable a flag. The five-user
pilot remains **NO-GO** until blocking evidence, demonstrated failures and required
untested acceptance have been reviewed in independent follow-ups.

## Bilingual browser coverage index

This indexes the evidence above; it does not add requirements to the 70-row matrix.
PASS here means the stated **fixture-driven UI scenario** ran in Chromium at the
specified viewport. It does not mean all provider work or the entire journey ran.

| UI scenario | English 360 | English 1280 | Arabic 360 | Arabic 1280 | Scope |
| --- | --- | --- | --- | --- | --- |
| QG form, file guidance, blocked admission | PASS | PASS | PASS | PASS | U01/U04, actual file acceptance and accessible description. |
| Chat/document chooser and owned saved answer | PASS | PASS | PASS | PASS | U01/U04, U+2014 and archived fixture, no real index. |
| Scribe/Visual forms, canonical source, saved transcript | PASS | PASS | PASS | PASS | U01, financial hold and read-only transcript fixture. |
| Lecture chat/quiz form and archive area | PASS | PASS | PASS | PASS | U01; actual quiz generation contract is DB/English canonical dispatch evidence, not four provider runs. |
| Study saved answer/explanation/model answer | PASS | PASS | PASS | PASS | U01, no worker/inference started by browser tests. |
| Oral preparation form under financial hold | PASS | PASS | PASS | PASS | U01; no microphone or live session. |
| Participant feedback submit/view/withdraw | PASS | PASS | PASS | PASS | U02, synthetic expired participant, consent v1. |
| Admin suppression, permitted triage, keyboard/axe | PASS | PASS | PASS | PASS | U03; no real participant content or processing authorization. |
| Invitation→Google→atomic activation full browser flow | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | J02/J03 have mocked backend evidence; launch hold stays. |
| Full seven-day lifecycle and every error translation in-browser | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | J05/U05 cover individual contracts/units, not every language/error permutation. |
| Oral WebSocket reconnect/deadline in a browser with audio mock | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | A19 has backend WS and client clock-unit evidence; full-wire browser gap U06. |

All four UI columns use viewport emulation on desktop Chromium. They do not
certify physical mobile browsers, screen readers or Arabic learning-content quality.
