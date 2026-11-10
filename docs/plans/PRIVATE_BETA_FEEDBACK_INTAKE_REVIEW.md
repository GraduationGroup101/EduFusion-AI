# Private Beta participant feedback intake

Review-only slice, 2026-11-09. Parent: Draft PR #77,
`codex/private-beta-client-recovery` at `ffbd429bd1ed37956f88a98791aa4857b31d502b`.
Branch: `codex/private-beta-feedback-intake`.

## Scope and participant contract

An optional survey in the existing Beta workspace, in Arabic and English. It
collects overall satisfaction (1-5), usefulness and ease (1-5 or not applicable),
optional ratings for the ten integrated features, ten bounded problem categories,
up to 500 characters of problem details and 1,000 characters of suggestions.
Notes are plain text, never HTML. Consent starts unchecked. Review precedes
submission. Draft answers exist in page memory only and disappear on refresh.

The session must belong to an active learner with a primary Beta participant
row. The SQL capability independently checks the actual live session token
hash, account role and account activation. The account ID, participant ID,
campaign, clock and ownership never come from a submitted body. Expired trials
and revoked AI entitlements may submit/read/withdraw feedback; revoked sessions
and disabled accounts cannot. Feedback does not call an AI provider, reserve
AI units, refund credits, extend a trial, start an exam or reopen admission.
Legacy routes, AI launch gates and the unconditional financial activation hold
remain unchanged. Admin analytics and readiness review are out of scope.

One immutable submission per participant/survey is enforced while its receipt
is retained. A different browser, tab, request key or changed body cannot create
a second row or overwrite answers. A withdrawal removes answers and the optional
operation link, retaining the same retry receipt. It does not free the survey slot.
The deduplication guarantee is bounded by the 180-day receipt retention; no
unbounded personal tombstone is kept. After purge the server cannot recognize
an old key, and a deliberate new submission is possible if collection remains
open. The browser never generates a fresh key to replace its retained intent.

## Data minimization, consent and access

Consent version `beta-feedback-v1`, survey version 1 and server submission time
are recorded. Consent is required for collection but participation is optional.
The purpose is product improvement, without paid AI feedback processing.

The stored record contains a UUID, owner FK, survey/consent versions, request
UUID and SHA-256 body digest, bounded survey answers, timestamps/state and an
optional canonical operation FK. The digest is content-derived and retained
only for conflict-safe retries. It is never returned to the participant.

There is no automatic attachment or hydration of prompts, uploaded files,
recordings, transcripts, provider replies, email addresses, display names,
account credentials, IP addresses or user-agent values. Existing authentication
infrastructure retains its own unchanged session/rate-limit records. New feedback
rate-limit counters are removed when expired by the retention capability.

An operation may be attached only after explicit opt-in and selection. The UI
fetches candidate metadata only on opt-in. SQL enforces the composite owner/FK;
foreign IDs return 404. The API returns IDs, feature, state and creation time,
never result bodies, provider paths or request hashes. Only canonical primary
`beta_operations` are selectable; synthetic Study preparation IDs are excluded.
Participants are warned not to paste sensitive data into optional notes.

Ordinary runtime credentials have no direct feedback table access. RLS is
enabled with no public policies. Runtime receives EXECUTE on the session-bound
API function only. Internal helpers and maintenance are revoked from PUBLIC
and runtime. There is no Admin feedback read/export/analytics endpoint. An
Admin web session cannot use the participant capability. Database owners can
still access data as part of restricted operational custody; that is not an
application permission. Custodian access must be separately authorized,
time-limited and audited by the database infrastructure before collection.
Application logs return fixed error categories and never dump survey bodies.
Migration 032 explicitly revokes accidental table/function default grants from
runtime and maintenance before restoring their intended capabilities. Tests
deliberately install broad defaults and confirm both explicit denial and RLS
protection against an accidental table-read grant.

## Retention and withdrawal rules

- Answers and operation link: 90 days from server submission time, or earlier
  withdrawal. Reads mask expired answers immediately, even if maintenance fails.
- Minimal retry receipt (owner/id/key/hash/consent/time/state): 180 days, then
  physically deleted. Withdrawn answers cannot be recovered through replay.
- Feedback-specific expired abuse counters: deleted by the same maintenance.
- Backups: collection requires encrypted restricted backups with at most 30
  additional days of deleted-answer retention. They cannot be served to users
  or used for analytics. No indefinite exports, debug payloads or copied notes.
- Restore: do not reopen collection/reads from a restored snapshot until the
  deletion/withdrawal records since that snapshot have been replayed from the
  restricted operational deletion record and retention has run. The operational
  deletion record contains only receipt UUID and withdrawal time, no answers,
  and expires after all affected snapshots have expired (at most 30 days).

This PR does not install a backup policy, deletion record sink, scheduler or
custodian audit system. Their concrete storage, coverage, expiry and restore
rehearsal must be verified before feedback collection is enabled. In particular,
the application cannot promise immediate physical erasure from existing backups.
Until this operational review is complete, keep feedback collection disabled.

The retention heartbeat starts NULL. New submissions fail closed until the
dedicated maintenance capability completes a successful apply. Heartbeats older
than 24 hours or in the future close collection. Receipt reads and withdrawal
continue while collection is closed. Heartbeat freshness is a maintenance health
check, not proof of external backup compliance. Monitor daily completion and
alert on stale runs; on failure stop new collection, investigate without logging
content, and repair/rehearse retention before reopening.

## HTTP and client recovery contracts

All paths are under `/api/beta/feedback`, cookie authenticated, same-origin writes,
no-store. The `X-Beta-Participant` guard rejects stale account contexts.

| Method/path | Response / behavior |
| --- | --- |
| GET `/status` | availability, accepting/can_submit, retention health, policy, owned receipt |
| GET `/operations?cursor=UUID` | at most 50 owned metadata records plus next_cursor |
| GET `/requests/:key` | owned receipt by durable request UUID; 404 is absence, 503 is outage |
| GET `/:id` | owned, retention-masked feedback receipt |
| POST `/` | strict consent/survey/answers/optional operation; UUID Idempotency-Key; 201 new / 200 exact replay |
| POST `/:id/withdraw` | empty object; idempotent owner-scoped removal; receipt returned |

Invalid input 400; unauthenticated 401; nonparticipant/closed 403; unknown/foreign
receipt or operation 404; changed retry/already submitted 409; abuse 429;
maintenance/storage unavailable 503. There is no anonymous intake, edit, export,
AI endpoint or unrestricted operation lookup. Read limit 180/hour and separate
write/withdraw limits 10/hour per authenticated account use existing PostgreSQL
rate limiting. All clients share the same account limit. Normal auth/account
rate limits are unchanged. Strict field allowlists, note/control-character
bounds and a 16KB accepted-body bound supplement the existing 128KB parser cap.

SQL takes a participant-scoped transaction advisory lock, validates ownership
and commits one receipt. Uniqueness is authoritative across processes. An exact
request UUID/body digest replay returns the same receipt, including withdrawal
or expiry state. Concurrent different keys cannot bypass the unique survey slot.
Outages and uncertain acknowledgements never trigger automatic POST retries.

IndexedDB uses a separate `feedback-v1|role:user:participant` scope, keeping
feedback intents out of AI operation recovery. Only IDs, hash, state and times
are persisted. Refresh performs GET recovery. An explicit identical retry after
a confirmed 404 can reuse the same key. A changed draft is refused locally.
Missing old receipts do not automatically authorize new keys. Account changes
discard late replies and remount the form, removing old answers from the screen.
No saved feedback or notes enter localStorage/sessionStorage.
Only a typed canonical 400 invalid-input rejection (pre-insert validation or
transaction rollback) permits an explicitly corrected draft to claim a new key.
Network errors, 404 recovery, outages and generic errors never do so.

## Migration and safe rollout dependencies

New primary migration: `032_beta_participant_feedback.sql`, additive after 031.
It uses 022 participants/operations, 015 sessions/rate counters, the current
learner account contract, SHA-256 built into PostgreSQL, and selective composite
FK SET NULL supported by PostgreSQL 18. No Lecture Study/provider migration.
No existing migration digest, controller approval or data is changed.

Two new default-off switches and an empty dedicated URL are documented in
`backend/.env.example`. The standalone retention runner defaults to dry-run,
requires its dedicated URL, and rejects superuser/BYPASSRLS/CREATEDB/CREATEROLE,
runtime membership and missing maintenance membership. Remote connections must
verify TLS. No ordinary DATABASE_URL fallback or automatic scheduler is added.

Future approved sequence (not executed by this PR):

1. Keep all launch, feedback and retention-apply flags off; review the complete
   stacked migration bundle. Existing staging controller remains approved only
   through 021 and rejects 022-032. Source merge is not migration approval and
   must not be promoted through that controller until separately approved.
2. Rehearse 032 in an isolated staging clone with synthetic feedback, least
   privilege, expired trial, read masking, withdrawals, both kinds of retries,
   rolling back transactions, retention and restore/deletion replay.
3. Separately provision a dedicated NOLOGIN `edufusion_beta_feedback_maintenance`
   role before 032, plus a nonprivileged maintenance login with only membership,
   CONNECT and required schema USAGE. Do not grant API/table or runtime access.
   032 grants the role only EXECUTE on `beta_feedback_retain(boolean)` when it
   already exists; it creates no accounts or memberships. The migration owner
   must remain a trusted non-runtime identity; runtime must not own these tables.
4. Approve/apply the additive bundle before its matching API, using the separate
   migration approval process. Never run the generic owner migrate script on
   production from this task. Verify grants and owner roles after application.
5. Verify custodian audit, backup 30-day tail, deletion-record durability and
   restore behavior, then install a least-privilege daily maintenance schedule
   with failure alerts. Dry-run first. Independently authorize the apply flag
   and explicit `node backend/scripts/retainBetaFeedback.js --apply`. A successful
   run refreshes the heartbeat; missing/stale maintenance keeps intake closed.
6. Only after separate review enable feedback collection. This does not enable
   Beta activation, delivery or AI. An optional missing 032 yields unavailable
   status without breaking existing account restoration or tool routes.

Rollback: close collection first; keep the additive tables and maintenance.
Do not downgrade to a build that exposes expired answers or bypasses withdrawal.
Disable the survey UI/API if necessary while preserving data; do not use a
destructive down migration. Existing AI and archived-result behavior is unchanged.

## Verification and remaining risks

Tests cover migration application; live session and ownership checks; default-off
behavior; post-trial feedback; consent/field/privacy bounds; lost acknowledgements;
concurrent same/different request keys; cross-account denial; immutable conflicts;
withdrawal; transaction rollback; retention masking and dry-run; runtime/maintenance
grants; outage classification; durable browser refresh/account changes; bilingual
labels, review focus, keyboard operation, mobile widths and automated WCAG checks.
Providers are mocked/forbidden and databases are disposable. Final counts and the
exact file inventory are recorded below before PR review.

Remaining blockers: review/approve 032 separately; verify and install retention,
alerts, restricted backups, deletion replay and operational custodian auditing.
Free text may contain participant-entered sensitive information despite warnings;
it must stay restricted and must not later become an unrestricted analytics or
AI input. Automated accessibility tests do not replace assistive-technology/user
review. Deduplication ends when its 180-day receipt is purged. All inherited
provider-recovery, reconciliation, witness, billing guarantee and activation
blockers remain. The approximately $50 internal fund is not an external billing
guarantee, and the unconditional activation hold is untouched.

No Admin Feedback Analytics or End-to-End Readiness work is implemented.

## Account-switch isolation review

The follow-up preserves SQL privilege-hardening commit 2accd440 and does not
change migration 032, its grants or backend authorization. Controlled regressions
failed before the fix: AuthContext reused an in-flight /me lookup after a newer
login notification; a late lookup could publish an outdated account or undo
logout/establishment; feedback's account-string comparisons accepted old replies
if the participant switched away and back before delivery.

AuthContext now invalidates the previous in-memory identity immediately on a
shared-cookie login notification, starts a fresh lookup, and admits only the
latest lookup generation. Logout, explicit login/establishment and provider
unmount also fence stale lookups. Ordinary bootstrap calls still coalesce,
including the existing Strict Mode/legacy exchange path.

Feedback subscribes to identity invalidation independently of delayed context
publication. It hides the previous form, notes, selection, consent, confirmation
and receipt, and mounts a new instance for the verified identity/session revision.
Every feedback read/write checks that in-memory revision after asynchronous
boundaries. A stale 401 is classified before global session clearing or redirect,
so it cannot sign out a newer account. These revisions are not stored in IndexedDB:
request identities remain participant-scoped and survive returning to the account.

The original browser isolation assertions remain. Its initial receipt is now
confirmed as saved before switching (the same text is also visible on the review
screen). The mock server enforces the existing canonical X-Beta-Participant and
owned-withdrawal checks instead of assigning a delayed POST to whichever global
fixture identity happens to be current. Added controlled browser cases delay
/me responses, cycle accounts repeatedly, deliver old replies after switching
back, hold a POST across a cookie change, deny foreign withdrawal, and deliver
a stale 401. Separate service and component tests cover durable keys, draft and
consent clearing, remounting and late reply rejection. No test is skipped or
removed. Backend ownership validation remains authoritative.

## Exact changed files relative to PR #77

- .github/workflows/ci.yml
- backend/.env.example
- backend/migrations/032_beta_participant_feedback.sql
- backend/scripts/retainBetaFeedback.js
- backend/src/app.js
- backend/src/beta/feedback.js
- backend/src/routes/betaFeedback.js
- backend/test/betaFeedback.test.js
- backend/test/helpers/betaDatabase.js
- deploy/staging-cicd/test_backend_migrations.py
- docs/plans/PRIVATE_BETA_FEEDBACK_INTAKE_REVIEW.md
- docs/plans/PRIVATE_BETA_MIGRATION_ROLLOUT.md
- frontend/e2e/beta-feedback.spec.js
- frontend/src/App.jsx
- frontend/src/components/beta/BetaFeedback.jsx
- frontend/src/components/beta/BetaRoutes.jsx
- frontend/src/context/AuthContext.jsx
- frontend/src/i18n/betaFeedback.js
- frontend/src/i18n/index.jsx
- frontend/src/services/api.js
- frontend/src/services/betaFeedback.js
- frontend/src/test/AuthIdentity.test.jsx
- frontend/src/test/BetaFeedback.test.jsx
- frontend/src/test/BetaFeedbackClient.test.js
- frontend/src/test/api.test.js

The Draft PR records the final-commit CI run and exact counts. It includes the
full backend/frontend/build checks, complete mocked browser suite, PostgreSQL 18
suite, Python regression suites and production dependency audits. Earlier local
browser runs that overlapped source edits were discarded and restarted after
freezing the code; they are not acceptance evidence. All providers are mocked,
all database work is isolated, and the unconditional launch hold remains intact.
