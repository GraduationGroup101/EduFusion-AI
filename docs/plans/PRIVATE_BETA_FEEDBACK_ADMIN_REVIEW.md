# Private Beta Admin feedback analytics and audited triage

Review-only slice, 2026-11-09. Stacked on Draft PR #78 at
`598cefcb15fada64c3ac659ce1fafe75d27512b3`; branch
`codex/private-beta-feedback-admin`. This is not the End-to-End Readiness Review.
All collection, Admin feedback and Beta launch gates remain off. The unconditional
financial activation hold is unchanged. No provider, billing, email, deployment
or production database action is part of this slice.

## Report definitions and privacy decisions

The dashboard is restricted reporting, **not anonymous data**. In a small cohort,
an authorized reviewer may infer identity from context even without names. There
are no participant, campaign, language or date filters and no exports. Reports
cover survey version 1 across the primary database, not a selectable subgroup.

- **Eligible population:** current active learner accounts with a primary Beta
  participant row whose activation time has passed. Trial expiry and AI revocation
  do not remove eligibility; disabled accounts do. This is a current population,
  not the count of invitations, approved applications, visitors or survey views.
- **Response numerator:** those eligible participants with a retained version-1
  submission receipt. Withdrawn and answer-expired receipts count until their
  180-day expiry. Purged receipts do not count. The rate is retained receipts /
  eligible population; it is not an all-time response rate. All measurements in
  a report use one PostgreSQL MVCC snapshot, including concurrent withdrawals.
- **Live answers:** submitted answers before their original 90-day expiry.
  Withdrawn/expired text and ratings never contribute. Required satisfaction and
  optional usefulness/ease/feature ratings use only actual responses. Means are
  rounded to one decimal and include response counts. Missing is never zero.
- **Global suppression:** fewer than ten eligible participants, or one through
  nine live answers, suppresses the whole report. Thus the initial five-person
  pilot cannot show aggregate measurements.
- **Metric suppression:** a rating requires ten actual responses; a positive
  missing-response complement below five suppresses it too, against both live\n  answers and the eligible population. No responses is
  unavailable. Structured issue counts require both the category count and its
  complements within live answers and the eligible population to be zero or at\n  least five. Empty live-answer sets are unavailable.
  Status counts/rates are all withheld if any positive status/nonresponse group
  is below five, preventing subtraction from exposing another small cell.
- **Release protection:** a single global baseline records only membership maps
  and structured-answer digests, never answers or report values. After a release,
  changes affecting one through four contributors in any of the population,
  receipt-state or live-answer maps suppress the entire report. Each affected
  map must change by at least five contributors before another release. No old
  aggregate is served after a small withdrawal. The baseline expires no later
  than the earliest contributing receipt and is deleted by retention maintenance.
  This is conservative suppression, not differential privacy or a guarantee
  against auxiliary knowledge. Authorized manual review is a separate exception.
- **Trends:** descriptive means require three disjoint completed UTC weeks with
  at least twenty independent live respondents in each. A twenty-person pilot
  cannot satisfy this. The UI says unavailable and does not draw an invented
  trend. Even eligible larger samples are never described as representative or
  statistically significant.

## Admin experience and restricted manual review

The existing Admin sidebar can expose `/dashboard/admin/beta-feedback` only when
the server feature gate and a relevant account grant allow it. The route remains
protected if entered directly. English/Arabic, RTL/LTR, native labels, focus
management, keyboard operation, mobile wrapping and explicit suppressed versus
unavailable values use the current design system.

Analytics requires an expiring `analytics` grant. Manual triage separately requires
an expiring `triage` grant and one bounded purpose: investigate a reported issue,
accessibility review or quality review. The queue returns ten pseudonymous random
case IDs per page with state/version/content availability. It excludes participant
IDs, email, exact submission times, operation links and answer text. There is no
search, arbitrary filtering or bulk detail endpoint. These restrictions minimize
linkage; they do not make an individual review anonymous.

Structured inspection returns ratings and issue categories only. Optional text
and internal notes additionally require the `text_review` account grant, its
separate launch flag, explicit reviewer confirmation and a purpose. A review view
lasts at most sixty seconds or the source expiry, whichever is earlier; elapsed
request time is subtracted conservatively. Blur, expiry, identity/session revision
changes and stale responses clear the view and note draft. No text is saved in
localStorage, IndexedDB, analytics telemetry or command receipts. React renders
plain text. A screen already legitimately seen cannot be recalled from human
memory or screenshots; this is not presented as remote deletion protection.

States are new, reviewing, planned, resolved and dismissed; withdrawal/expiry
automatically closes the case as content unavailable. Internal categories are
bounded. A note is optional, plain text and at most 500 characters. Reviewers are
instructed not to copy sensitive source content into it. Changes use compare-and-
swap versions; conflicts require fresh inspection. Durable per-Admin UUID commands
recover lost acknowledgements without repeating a mutation. Browser records hold
only scoped identity, fingerprint, request key and state. No retries create a new
key automatically, and account changes (including A-B-A) invalidate in-flight work.

Triage has no compensation, quota, trial, enrollment, launch or provider action.
There are no AI summaries, raw database downloads, export or notification flows.

## Migration 033 and database separation

`033_beta_feedback_admin.sql` depends on primary migrations through 032. Migration
032 is byte-for-byte unchanged, including its final participant privilege
hardening. No separate Lecture Study or provider migration is added.

033 adds seven tables: authority, per-Admin grants, privacy release baseline,
triage cases, durable triage commands, immutable audit events and redaction
receipts. It adds ten fixed-search-path functions, RLS on sensitive tables,
immutable-event/command/receipt triggers and a source-withdrawal redaction trigger.
No participant answers are copied persistently. Cases cascade with source purge;
notes/category are cleared on withdrawal or source expiry. Audit/command/redaction
security metadata expires after 180 days. Audit evidence contains only actor/case,
event, purpose, version, state and bounded system metadata, never feedback, notes,
account secrets, operation links or provider data.

Two dedicated NOLOGIN capability roles must be provisioned by a separately
authorized database custodian **before** the future migration rehearsal:
`edufusion_beta_feedback_analyst` and `edufusion_beta_feedback_reviewer`. Migration
033 does not create logins or memberships. Separate restricted login credentials
may inherit only their respective capability role, without superuser, BYPASSRLS,
CREATE ROLE/DB, schema CREATE, direct table access, runtime/operator/maintenance
membership or broad default privileges. Do not grant these roles to the ordinary
backend login. 033 revokes pre-existing owner default grants from these dedicated
roles and grants only the corresponding fixed wrapper function. Other migration
owners/default-privilege providers must also be checked during future rehearsal.

The ordinary runtime gains SELECT only on the new authority UUID; it cannot read
or mutate feedback, grants, cases or audit tables. Each wrapper independently
validates the actual live session token hash, active Admin role and unexpired
account grant in PostgreSQL. API authorization alone is insufficient. Analyst and
reviewer wrappers have separate EXECUTE grants; maintenance retains only its
restricted retention capability. Database owners remain a trusted custody boundary.

Dedicated DSNs must bind to the same host/port/database and installed authority
UUID as the primary. Missing credentials, a different authority, unsafe role or
remote TLS misconfiguration fail closed without a privileged fallback. No values
are supplied by this PR:

| Setting | Default |
| --- | --- |
| `PRIVATE_BETA_FEEDBACK_ADMIN_ENABLED` | false |
| `PRIVATE_BETA_FEEDBACK_TRIAGE_WRITES_ENABLED` | false |
| `PRIVATE_BETA_FEEDBACK_TEXT_REVIEW_ENABLED` | false |
| `BETA_FEEDBACK_ANALYTICS_DATABASE_URL` | empty |
| `BETA_FEEDBACK_TRIAGE_DATABASE_URL` | empty |
| `BETA_FEEDBACK_ADMIN_DB_SSL` | true |

Grants start empty. Each future grant must have an expiry and bounded approval
reference recorded by a custodian; there is no grant-management HTTP shortcut.
Grant changes produce immutable audit events. External custodian identity and
approval evidence must be retained separately: the database trigger cannot infer
the human behind owner credentials.

## Audit, deletion and safe recovery

Every permitted report, queue page, inspection, command recovery, audit page and
mutation appends purpose-bound evidence before returning sensitive output. Denied
capabilities and unavailable content also record bounded events where a valid
Admin session can be established. Unauthenticated requests are handled by the
existing authentication/rate-limit boundary; this is not a new raw-request log.
Sensitive read/mutation audit failure returns no content and rolls back changes.
The database serializes a SHA-256 audit chain and rejects ordinary updates or
early deletes. Audit pages verify the retained chain, and the UI stops review
controls if verification fails. This proves consistency of retained events only:
an independently retained trusted anchor and custodian logging are prerequisites
for stronger tamper evidence. Database owners can alter schema/disable triggers.

Participant withdrawal must succeed even during an Admin audit outage. Its trigger
redacts notes/category immediately and creates an immutable content-free redaction
receipt in the same transaction. A best-effort audit append follows. Restricted
maintenance drains missing audit events idempotently by receipt UUID; it cannot
restore content. The existing runner calls 032 and optional 033 retention in one
transaction. Privacy cleanup commits despite a logical audit-sink failure; it
clears the collection heartbeat and exits unsuccessfully if reconciliation remains
unhealthy. A real database/transaction outage still requires recovery before any
physical deletion can complete. Dry run is the default; nothing schedules apply.

Retention remains 90 days for source answers and 180 days for receipts. Read
queries enforce expiry even before physical cleanup. Before any real processing,
operators must rehearse daily restricted maintenance, monitor a nonzero exit or
pending redaction count, audit availability/integrity, receipt purge and deletion
replay after backup restore. Restore must replay withdrawals and expiries before
opening reporting; no rollback may resurrect old notes or grants. Retain the
additive tables and shut reporting/text/write gates for containment; do not run a
destructive down migration or roll back to an image that ignores privacy duties.

## Review and future rollout dependencies

Source merge grants no migration approval. The protected controller allowlist
still ends at 021; 033 is explicitly tested as pending. Existing serving images
must keep serving while the new schema/image bundle is held. Follow
`PRIVATE_BETA_MIGRATION_ROLLOUT.md`: independent review/digest approval, protected
backups, isolated restored staging rehearsal, restricted-role regression, then a
separately authorized additive migration before promoting the matching image.
No such rollout or migration approval was performed here.

**Consent blocker:** the existing `beta-feedback-v1` participant notice explicitly
says Admin analytics is not included. This PR preserves that notice/version and
does not silently broaden existing consent. Before enabling any real reporting
or triage, review the revised purposes/access/retention notice and determine how
valid consent or renewed consent will be established for existing submissions.
Owner approval of this development slice is not participant consent. Synthetic
test data is the only data processed by this work.

Further launch blockers remain: reviewed capability provisioning and expiring
grants, deletion/restore replay and backup restrictions, operational retention and
audit monitoring, independent audit anchoring/custodian evidence, small-cohort
manual-review policy and all inherited provider reconciliation/financial/witness
and external billing controls. The internal $50 fund is not an external billing
guarantee. Every existing activation/AI/collection hold remains intact. The final
End-to-End Readiness Review is a separate future slice, not implemented here.

## Verification and exact change inventory

Tests use synthetic accounts, isolated PGlite/PostgreSQL and mocked providers.
New coverage includes denied Admin/participant/role/session access, report
correctness and all suppression thresholds, missing values, five-contributor
release batches, concurrency/CAS, idempotency, immutable audits, rollback on audit
failure, withdrawal during audit outage and idempotent redaction drain, expiry,
cross-account/late-response isolation, durable metadata-only browser recovery,
Arabic/English desktop/mobile keyboard and accessibility acceptance. The PR body
records final-head CI results and links the exact workflow run.

Changed files (relative to #78's accepted head):

```
.github/workflows/ci.yml
backend/.env.example
backend/migrations/033_beta_feedback_admin.sql
backend/scripts/retainBetaFeedback.js
backend/src/app.js
backend/src/beta/feedbackAdmin.js
backend/src/beta/feedbackAdminDatabase.js
backend/src/routes/betaFeedbackAdmin.js
backend/test/betaFeedback.test.js
backend/test/betaFeedbackAdmin.test.js
backend/test/helpers/betaDatabase.js
deploy/staging-cicd/test_backend_migrations.py
docs/plans/PRIVATE_BETA_FEEDBACK_ADMIN_REVIEW.md
docs/plans/PRIVATE_BETA_MIGRATION_ROLLOUT.md
frontend/e2e/feedback-admin.spec.js
frontend/src/App.jsx
frontend/src/components/layout/DashboardLayout.jsx
frontend/src/components/layout/Sidebar.jsx
frontend/src/i18n/feedbackAdmin.js
frontend/src/i18n/index.jsx
frontend/src/pages/BetaFeedbackAdmin.jsx
frontend/src/services/feedbackAdmin.js
frontend/src/test/FeedbackAdmin.test.jsx
frontend/src/test/FeedbackAdminClient.test.js
```
