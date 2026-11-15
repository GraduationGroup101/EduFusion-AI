# Security and privacy findings

> **Historical readiness review at the recorded revisions.** Preserve its findings and NO-GO evidence; it does not establish today's deployment state. [Current architecture](../current-architecture.md) supersedes the old Witness/local-model requirements with the owner's hosted-API/PostgreSQL replacement decision, while explicitly retaining the incomplete/unmerged status. This update grants no launch approval.

Severity describes the consequence **if the relevant feature is later enabled**.
All launch flags remain off. BLOCKED findings are not claims of a current production
incident. No real account or participant data was accessed.

| ID | Severity | Status | Finding |
| --- | --- | --- | --- |
| S-01 | Medium | FAIL | General Beta AI client omits session-revision fencing; stale authorization failures clear a newer client session. |
| S-02 | High | BLOCKED | v1 feedback consent explicitly excludes Admin analytics; current processing has no newly consented version eligibility contract. |
| S-03 | High | BLOCKED | Runtime/maintenance/operator/analytics/Study credential grants and isolation are not operationally certified. |
| S-04 | High | BLOCKED | Independent audit/deletion custody and combined restore replay are not installed or rehearsed. |
| S-05 | Medium | FAIL | Fresh provider canonical-transition UI acceptance fails on navigation readiness. |
| S-06 | High | BLOCKED | Permanently uncertain paid outcomes cannot safely be retried, refunded or financially released without external evidence and producer fences. |
| S-07 | Medium | NOT TESTED | Full cross-service wire acceptance, assistive technology and non-Chromium mobile acceptance have no current evidence. |

## S-01: General AI client stale-session fencing (FAIL)

**Source:** `frontend/src/services/betaClient.js` (`options`, `unchanged`,
`betaGet`, `betaWrite`, `betaAttempt`, `betaOral`),
`frontend/src/services/api.js` (response interceptor and session revision).

**Reproduce:** install the existing frontend lockfile dependencies and Chrome,
then run `node docs/readiness/probes/client-isolation.cjs` from the repository
root. The script starts Vite on loopback port 4189, loads real service modules in
Chrome, replaces Axios's adapter with a deferred in-memory response, and blocks API
and non-loopback network requests. It uses synthetic identities; no server session
or paid request exists. [Recorded observations](OBSERVATIONS.json).

1. Set synthetic account A, begin `betaGet`, switch to B, then reject A's request
   with a delayed 401. Its config has no `sessionRevision`; the global interceptor
   calls `clearSession()` and **clears B's in-memory identity**. On a protected
   path the same interceptor also redirects to login. The probe uses `/login` to
   observe the identity clear without a navigation obscuring the result.
2. Begin A's read, switch A→B→A, then resolve the old response. It is accepted
   because only the string account scope is compared, not the intervening session
   revision.
3. Begin a synthetic `betaOral.start`, switch A→B, resolve the old response. The
   wrapper returns it without a client identity fence.

Observed: `revisionPresent=false`, `stale401ClearedNewAccount=true`,
`abaAccepted=true`, `oralAcceptedAfterAccountChange=true`.

**Impact and limits:** demonstrated client availability/session-state defect and
service-level stale-response acceptance. This is not proof of cross-account data
exfiltration or a quota bypass. DashboardLayout keys BetaProvider by participant
identity, so ordinary React A→B remounts mitigate old component state. Feedback
and Admin UI additionally subscribe to session revisions and clear immediately;
their services attach revisions and guard late responses. Their tests do not
cover the general AI helper's interceptor gap. AuthContext restores use generation
fences and invalidate identity on BroadcastChannel changes, but that does not
protect an unrelated old AI request's 401.

**Separate minimal fix:** capture scope **and revision** for every general Beta
read/write/resume/Oral control, attach revision before dispatch, reject stale
successes and errors before side effects and journal changes; retain durable
account-scoped keys across legitimate refresh. Add delayed 401, A→B→A, repeated
switch and Oral response tests through actual AuthContext and intercepted HTTP.
Do not change legacy authentication behavior as a side effect. No fix made here.

## S-02: Consent mismatch (BLOCKED)

The participant notice in `frontend/src/i18n/betaFeedback.js` says **“No Admin
feedback analytics is included.”** `backend/src/beta/feedback.js` accepts the
v1 consent contract. Migration 033's purpose-bound Admin functions operate on
that version's storage. Flags, role grants or an Admin confirmation do not amend
the participant's consent. No actual processing is authorized by this report.

Required separate review before enabling collection or analytics:

- Approve an Arabic/English notice with a new immutable version describing
  structured aggregates, small-cohort suppression and reidentification limits,
  restricted manual issue review, optional text review, internal follow-up notes,
  reviewer access auditing, and the purpose and audience of each use.
- Explain voluntary participation, optional ratings/text/linking, no effect on AI
  quotas or learning access, withdrawal, 90-day answer and 180-day receipt limits,
  backup deletion tail and contact/access process. Do not call aggregates anonymous.
- Obtain explicit, separately recorded consent before any new analytics use.
  Define the eligibility filter in SQL and API, not just UI. A legacy v1 receipt
  must not silently become eligible; exclude it unless fresh valid authorization
  is collected under an approved mechanism. Declining must remain possible.
- Do not copy expired/withdrawn answers into a new consent version. Whether
  re-consent to existing retained answers is permitted requires a clear approved
  policy and explicit participant action; otherwise exclude those answers.
- Test mixed notice versions, withdrawal, expiry, concurrent consent/review and
  old snapshots. Do not retroactively edit the meaning of `beta-feedback-v1`.

This audit deliberately changes neither notice nor processing eligibility.

## S-03: Credential isolation (BLOCKED)

Migration 032's participant capabilities and restrictions remain byte-for-byte
unchanged. Migration 033 removes accidental broad grants and separates analyst,
reviewer and maintenance functions; SQL validates sessions and current Admin
capabilities as well as API roles. The ordinary runtime must not read feedback
tables directly. Dedicated Admin DSNs bind the same primary authority, require
verified remote TLS, and reject unsafe roles/table grants; no fallback connection
is acceptable. Capability login rotation, revocation and expiring Admin grants
need operational evidence, not owner credentials used by a test fixture.

Learning migration 005 revokes PUBLIC and does not provision a complete runtime
grant set. Learning 006 adds specific operator wrappers conditionally on role
existence. Study tests exercise owner connections; they do not prove the intended
deployed worker has the minimum column/function privileges. Provisioning must
avoid superuser, BYPASSRLS, owner, schema CREATE and broad default grants. Test
privileges using actual proposed restricted logins on disposable databases,
including role-membership escalation, session revocation and wrong-primary DSNs.

API/provider/worker ingress must be isolated, signing keys server-only and
rotatable, and all paid replicas subject to canonical admission. Prove direct
upstream access fails with no grant. Do not reuse an unrestricted legacy key as
a Beta billing guarantee or change legacy users' billing scope without review.

## S-04: Audit, retention and restoration (BLOCKED)

Audit hash chains, immutability triggers and restricted functions protect against
ordinary runtime mutation; a privileged database owner can rewrite/restore the
entire chain. No independently anchored digest or deletion replay sink is
implemented. A signature in the same rollback domain does not solve this.

The 90-day answer and 180-day receipt rules apply on reads even before cleanup;
withdrawal clears answers, explicit operation link and related triage notes. A
minimal content-free receipt may remain for deduplication. Collection checks the
maintenance heartbeat and fails closed if absent/stale. Scheduling `--apply`,
failure alerts, privacy redaction backlog handling and a runbook remain uninstalled.

Feasible independent design, **unapproved**: append content-free event IDs, hashes,
sequence/time and deletion markers to an access-controlled append-only store with
separate administrators, retention policy, durable acknowledgements and periodic
verification. Do not export feedback text or account details to the anchor. Bound
anchor retention and access; even hashes/opaque IDs may be personal data. Separate
audit and financial signing keys/custody. Alert on missing anchors or head drift.

Restore rehearsal must keep all processing closed, compare independent heads,
replay withdrawals/expiry after the backup point, clear restored notes/links,
respect the approved backup deletion tail, reconcile primary/Learning/provider
jobs and uncertain spend, verify no erased content becomes readable, and test
crash/retry of replay itself. A successful `pg_restore` is not deletion replay
proof. Existing documented 30-day restricted backup tail needs an actual backup
policy and deletion evidence; no real backup or restored production data was used.

## S-05: Provider acceptance race (FAIL)

Fresh provider CI job [129387581091](https://github.com/GraduationGroup101/LectureScribe-AI/actions/runs/42388944648/job/129387581091)
at `42ac7011e1baa2645df15361765fd377d0c0a999`:
`TransitionUiTests.test_real_ui_hides_paid_form_in_both_languages_and_keeps_old_notes_visible`
fails in `tests/test_canonical_transition.py:160` with
`TypeError: Cannot read properties of null (reading 'lang')`.

`ChromeSession.open` issues CDP `Page.navigate` without waiting for a document.
The test's first poll dereferences `document.documentElement.lang` without a
readiness guard. `wait_ready` elsewhere explicitly handles this navigation gap.
This demonstrates a flaky acceptance harness, not a demonstrated paid-admission
bypass. Repair readiness polling in a separate provider PR, keep all assertions,
and rerun the full suite. Do not declare the historical green run fresh evidence
or rerun until green to hide this observation. Three real-artifact/PDF checks also
remain skipped; see the test record.

## S-06: Uncertain outcomes and fencing (BLOCKED)

Question Generator and Chatbot cannot universally prove a timed-out request's
final output/billing. Malformed or permanently invalid output can remain charged
and uncertain. Provider video jobs may prove status but not final all-provider
billing; missing artifacts are not negative inference evidence. Study can recover
staged output but not a lost pre-staging inference. Oral may have completed a paid
transport without a complete durable action. Retain reservations and stop.

An operator must bind evidence to the exact operation/input/producer revision,
prove ownership and finality, fence every producing worker/route and old lease,
then use protected CAS resolution. Verified lookup is read-only; it never starts
new work. A timeout, TTL, dashboard zero or permanently invalid JSON is insufficient
for a refund or second dispatch. Manual compensation requires separate explicit
authorization and must not release an unproven financial liability. If proof is
impossible, show permanently uncertain, preserve the original operation, and keep
the hold. Provide participant support language without promising recovered credit.

## Other reviewed security boundaries

| Boundary | Source/tests reviewed | Assessment |
| --- | --- | --- |
| Sessions/roles | `middleware/auth.js`, `lib/session.js`, auth regression suites | Session/account rechecked per request; no client-supplied role authority. Legacy behavior tested synthetically. |
| CSRF | `middleware/csrf.js`, `lib/corsOrigins.js`, `app.js` | Cookie writes require permitted Origin/host and X-Requested-With; test real proxy Host/Origin configuration before rollout. |
| Realtime | `oralExam/realtime.js`, `betaOral.test.js` | Upgrade origin/session checks plus Beta admission; connection ownership/lease/deadline does not grant another session. No live audio acceptance. |
| Tenant/source isolation | `betaChatbot`, `betaVideo`, `betaLectureTools`, `betaStudy`, `betaOral` test suites | Foreign documents/sources/jobs and alternate paid routes rejected in mocked route/SQL scenarios. Provider ingress isolation remains operational. |
| Idempotency | `betaFoundation`, feature suites, `BetaJournal`, browser refresh/tab tests | Durable scoped IDs and atomic quota settlement; uncertainty does not authorize new POST. Client revision defect remains S-01. |
| Sensitive reads/triage | `betaFeedbackAdmin.test.js`, `feedback-admin.spec.js` | Role + SQL capability + purpose + immutable content-free evidence; text separately gated and cleared on blur/expiry/account change. Consent still S-02. |
| Withdrawal/retention | `betaFeedback.test.js`, `betaFeedbackAdmin.test.js` | Expired reads blocked; redaction succeeds during audit outage via separate immutable receipt. External scheduling/replay still S-04. |

These assessments are bounded by the test evidence, not an external penetration
test or legal determination. No unrestricted export or AI summary was introduced.
