# Technical readiness report

> **Historical readiness review at the recorded revisions.** Preserve its findings and NO-GO evidence; it does not establish today's deployment state. [Current architecture](../current-architecture.md) supersedes the old Witness/local-model requirements with the owner's hosted-API/PostgreSQL replacement decision, while explicitly retaining the incomplete/unmerged status. This update grants no launch approval.

**NO-GO for five participants.** Development integration has extensive mocked and
disposable-database coverage, but launch prerequisites remain unfulfilled. There
is also a newly reproduced client-session defect and a fresh failing provider UI
acceptance check. Twenty-person expansion is independently unapproved.

## Scope and trust boundaries

The reviewed chain is EduFusion #66–#79 and LectureScribe provider #65–#66, at the
commits in the [dependency manifest](PRIVATE_BETA_DEPENDENCIES.json). The current
audit branch adds documentation and an observation probe only. Prior phase reports
are design context; the code, SQL, tests and fresh observations are the evidence.

The React browser is not an entitlement authority. EduFusion's session-authenticated
Express API identifies the current participant from the primary database, validates
ownership and headers, admits a durable operation and reserves quota and money
before dispatch. Participant IDs or request IDs from the browser do not grant
access. Ordinary authenticated legacy users follow their existing paths.

The primary PostgreSQL database owns campaign, entitlement, quota, durable results,
financial reservation, recovery and feedback authority. Lecture Study has a
**separate Learning Database** and a Python inference worker. Its outboxes, staged
results, worker tokens and producer markers coordinate with primary authority;
there is no cross-database transaction or foreign key. LectureScribe has its own
operation table and artifact storage. External Chatbot and Question Generator
implementations are additional producer dependencies, not covered by the provider
PR stack. See the exact revisions and remaining credential assumptions below.

Oral Exam's realtime server, OpenRouter transport, ElevenLabs transport and
background evaluation are distinct paid boundaries. The Beta path binds them to
one primary session, call ledger and original deadline. A WebSocket connection is
not another session allowance.

Two further independent authorities are required but **not provisioned or
certified**: the financial spend witness outside both database restore domains,
and an independently retained audit/deletion anchor. An immutable table controlled
by the same database owner is insufficient evidence against owner tampering or
restoring an older snapshot.

## Reviewed invariants

| Area | Implementation and practical limit |
| --- | --- |
| Invitation/onboarding | Campaign-gated applications, protected Admin review, hashed one-time 72-hour invitation and encrypted mail outbox, verified Google identity binding. Existing Google users are handled before new Beta activation. Mocked SMTP/OAuth evidence does not certify real delivery, DNS or Google configuration. |
| Activation | `backend/src/beta/invitations.js` checks launch gates; `spend.assertActivation()` unconditionally throws `beta_spend_external_guarantee_unverified`. Synthetic tests overriding that function are not activation authorization. The client activation route is inert. |
| Trial | Seven days from atomic activation; server time and participant state authorize new work. Expiry, revocation, disabled accounts, quota and financial gates are independent. A browser countdown never extends admission. |
| Quota | Primary reservation plus operation binding serializes duplicate/concurrent admission; completion settles once. Uncertain dispatch retains liability and cannot become another paid retry. Operation IDs are account-scoped. |
| Ownership | Document/history, lecture jobs, quizzes, Study sources, Oral materials and feedback links are checked against current ownership. `X-Beta-Participant` mismatch rejects a stale browser identity. It is not a replacement for session authentication. |
| Readability | Existing owned durable outputs are read separately from paid admission. Trial/budget closure does not itself delete saved results. Missing, evicted, inaccessible or uncertain provider artifacts cannot be fabricated as completed results. |
| Recovery | Protected operator evidence, producer fencing, immutable read/mutation audit and CAS updates support provable recovery. Time elapsed, an empty provider lookup or a missing result does not prove no charge. Compensation does not silently release financial liability. |
| Spending | One paused, lifetime internal fund includes all campaigns, in-flight and uncertain reservations; signed profiles bind configuration and conservative bounds. No production pricing profiles or independently verified account caps are supplied. |
| Feedback | Explicit structured consent, bounded optional text, no automatic learning-content attachment, participant-only ownership capabilities, separate request identities, withdrawal and 90/180-day retention. Feedback does not reopen AI. |
| Analytics/triage | Separate capability roles, per-Admin grants/purposes, suppression, bounded manual review, CAS triage and content-free audit. These capabilities do not authorize processing data collected under the narrower v1 notice. |

## Exact entitlement map

Source: `backend/src/beta/policy.js`; no values changed by this review.

| Feature | Lifetime allowance | Related restrictions |
| --- | --- | --- |
| Question Generator (`document_generation`) | 2 generations | At most 10 questions per generation; file types PDF, DOCX, TXT, PPTX. |
| General Chatbot (`general_message`) | 15 messages | Each new AI reply requires admission. |
| Document ingestion (`document_ingest`) | 1 upload/import | Includes lecture-to-document and alternate ingestion routes. |
| Document Chat (`document_message`) | 6 messages | Owned document/history authorization remains required. |
| LectureScribe (`lecture_source`) | 1 canonical YouTube source | Trusted authoritative duration at most 3,600 seconds; unknown/live/untrusted/oversize rejected before expensive work. |
| Visual Notes (`visual_source`) | 1 independent video | At most 900 seconds; provider admission and worker duration validation. |
| Ask This Lecture / Study Chat (`lecture_message`) | 6 messages **shared** | Must use the owned, committed LectureScribe source. Study does not create another bucket. |
| Lecture Quiz / Study Quiz (`lecture_quiz`) | 1 generation **shared** | At most 10 questions. Saved quiz reads and deterministic attempts are not new generation. |
| Lecture Study preparation | No second source entitlement | Imports only the existing committed canonical source; separate bounded preparation spend admission still required. |
| Oral Exam (`oral_session`) | 1 session | 600-second server deadline, reconnect to same session, bounded calls/audio, spend guard and kill switch. |

## Cross-service review conclusions

1. Backend classification and admission fail closed for Beta; unfinished/alternate
   AI routes cannot fall through to legacy handlers. Scoped credentials and network
   isolation are still essential: a directly reachable upstream with reusable
   provider credentials can defeat a gateway-only assumption.
2. Canonical Visual Notes admission is default off. Before any future activation,
   the separate provider policy must cover **all API and worker instances**.
   Existing completed guest results retain their access rules. Previously queued
   anonymous work is held; already processing work may publish completed stages
   without beginning a new paid stage. This transition needs a controlled rehearsal.
3. Study's double-journal protocol recovers staged outputs and lost acknowledgements
   without inference. A worker crash after inference but before durable staging
   remains uncertain. Tests use isolated databases but do not certify the eventual
   deployed Learning runtime grants, worker topology or backup cutover.
4. Oral confirmed `action.done` results can be reused; a transport `call.done`
   alone does not prove a complete published action. Deadline/reconnect tests and
   mocked WebSockets do not prove live audio latency or provider invoice limits.
   The legacy evaluation sweep excludes Beta uncertain/retry paths.
5. Authentication, ownership, CSRF and database privileges have synthetic regression
   coverage. The general Beta client has weaker identity fencing than feedback and
   Admin clients: [S-01](SECURITY_PRIVACY.md#s-01-general-ai-client-stale-session-fencing-fail).
   No server-side cross-account result read or extra credit was demonstrated.
6. Feedback analytics remains blocked by the explicit v1 consent exclusion, even
   when a capability role and Admin purpose are valid. Consent and database
   authorization are separate requirements.

## Evidence coverage and limitations

The [test record](TEST_EVIDENCE.md) distinguishes fresh CI, historical base CI,
host resource/dependency failures and runtime observations. Browser tests render
the actual React UI with intercepted API fixtures. Backend tests run actual routes
and SQL against PGlite and disposable PostgreSQL. Study tests include a separate
disposable database. They are **not** a single browser-to-Express-to-Python-to-
provider mock deployment. That complete wire-level rehearsal, screen-reader use,
Safari/Firefox/mobile-device checks, real operational credential verification and
backup/deletion replay remain untested or blocked. No real AI output or account
billing was obtained to fill those gaps.

The fresh provider run is not all green: 802 passed, one failed, three skipped,
209 subtests passed. A navigation-readiness race in the canonical-transition test
prevents a clean acceptance gate; it must be fixed and rerun in its own provider
change. The failure is not evidence that anonymous paid admission became possible.

## Decision

Preserve every launch and activation hold. The minimum independent follow-ups are:
client identity fencing, provider acceptance-race repair, consent versioning and
data eligibility, operational least-privilege provisioning and migration proposal,
independent financial witness/cap verification, audit/deletion custody and restore
rehearsal, then full mocked cross-service acceptance. Each has explicit evidence
requirements in the [unapproved remediation plan](ROLLOUT_AND_REMEDIATION.md).
Passing those changes would justify another readiness review, not automatic launch.
