# S-02: versioned feedback consent and Admin eligibility

Review only, stacked on EduFusion Draft #81, verified before branching at
6c7891c1dd0131a8c95782d7147322031a65f82f. Provider PR #67 is unchanged.
The readiness report, historical probes/failures and NO-GO remain intact.
This is a proposed mechanism and notice, not legal approval or launch authority.

## Audit and purpose separation

032 records submission/storage consent under beta-feedback-v1. The notice excludes
Admin analytics. Its owner-only capability, immutable submission/retry identity,
explicit operation choice, withdrawal, 90-day answer retention and 180-day receipt
retention remain unchanged. Trial expiry alone does not close participant feedback.
033 introduced separately credentialed analytics/manual triage, reviewer grants,
audited reads and optional text review, but selected v1 feedback without additional
participant authorization. Flags and reviewer/owner approval did not solve this.

S-02 requires separate optional choices for analytics, structured manual triage,
and text/internal-note review (which also requires manual permission). None is
preselected or required for learning, trial time, quotas or feedback submission.
No paid AI, email, export, summary, compensation, extension or activation is added.

## Draft notice and authorization evidence

[S02_PROPOSED_NOTICE.md](S02_PROPOSED_NOTICE.md) contains the complete EN/AR draft.
The JSON source is backend/src/beta/feedbackProcessingNotice.json. 034 stores the
exact bilingual object and canonical JSON hash, forbids notice mutation and binds
every offer, approval and decision to the version/hash.

The database starts with NO approvals, NO participant authorization and a blocking
hold. A future readiness attestation must reference the exact notice, human policy
approval, independent mechanism review, operational privacy/deletion evidence and
separate activation authorization in its validity window. Application roles have
no provisioning capability. An attestation is a prerequisite, never participant
consent or proof of legal validity. This PR does not authorize its provisioning.

The authenticated owner requests a 15-minute one-use offer binding exact notice,
current consent revision and either existing feedback or explicitly future
survey-1 feedback. Positive choices need the unchanged offer, explicit booleans,
displayed language and durable idempotency key. Evidence includes offer/decision
time, owner scope, exact version/hash and choices/request digest. It contains no
IP, user agent, session credential, feedback text or learning content. A new refusal,
withdrawal or revocation invalidates old offers. Another account cannot use one.

The proposed UI separates notice review, unchecked choices, acknowledgment and
confirmation. This mechanism still requires independent review; a checkbox does
not establish a legal basis. Refusal never grants a purpose. Withdrawal works
with collection/consent flags off or readiness approval unavailable.

## SQL/API eligibility and privacy

Every report, queue, inspect, text access, note/triage write, command recovery and
audit projection passes the new SQL gate. Eligibility requires current explicit
purpose permission, exact approved notice, live prerequisite evidence, healthy
retention, an active learner and unrevoked participant. Trial expiry alone is
allowed. Historical v1 is NOT backfilled: it stays excluded until a new explicit
authorization, and the original submission's v1 consent_version never changes.

Refusal, stale notice/hash or offer, approval/consent expiry, revoked account,
withdrawn feedback, expired/deleted answers and receipt expiry fail closed.
Consent heads point to exactly one decision; purging its receipt removes its head
instead of falling back to an older grant. Account disablement/role removal or
Beta revocation clears heads/offers. Restoring the account cannot restore consent.

Analytics denominator = currently analytics-authorized Beta learners, including
authorized nonresponders. Numerator = their authorized live feedback receipts.
Unconsented v1, refused, withdrawn/expired answers and revoked accounts contribute
no ratings or status counts. Analytics projects only structured fields before
its aggregate working set; optional text and operation links are excluded. Withdrawn/expired counts are unavailable, not invented
zeroes. Existing minimum-sample/cell/release-batch suppression remains. There is
no caller-selected cohort, date/language filter, raw export or individual analytics.

Removing an analytics contributor via an optional-choice withdrawal sets a
conservative release hold and discards releasable membership fingerprints.
Pre-034 releases also start held. No API resets this hold; re-consent does not
automatically reset it. A separate privacy-reviewed cohort strategy is needed.
This prevents deleting the old baseline and then releasing a small-group difference.

Manual review needs its own permission. Text/internal notes additionally need
the participant text choice, staff text grant and server flag. Command recovery
is reauthorized. Audit projections redact ineligible case references/metadata;
underlying content-free evidence remains immutable. Existing delivered views
close on blur or within 60 seconds. No push-revocation system is added and no
claim is made that already viewed information can be made unseen.

A transaction fence serializes Admin processing and consent changes. Consent
mutations pin participant state before that fence. Account revocation clears
heads/offers without taking case locks; restricted retention redacts inaccessible
notes, and fresh authorization clears old case notes before review. This avoids
participant/case lock inversion without delaying eligibility revocation. Feedback
rows precede case rows in lock order. Concurrent/retried decisions cannot duplicate
a receipt, consume another offer, override a newer refusal or resurrect answers.

## Migration, credentials, retention and rollback

034_beta_feedback_processing_consent.sql follows primary 001-033. There is NO
Learning Database or provider migration. 032/033 are unchanged; no staging or
production migration was approved or applied.

034 adds immutable notices/approval evidence, default-closed holds, short-lived
offers, immutable decision receipts and consent heads. It privately preserves
the v1 participant/retention implementations, restores only their original
entry-point grants, and replaces Admin entry-point bodies with consent-filtered
versions. New tables/helpers are unavailable to PUBLIC, backend runtime,
maintenance, analysts, reviewers, operators and monitors. Broad default grants
are explicitly revoked; Admin pool checks reject direct consent-table access.

The restricted one-shot maintenance capability also removes expired offers and
decisions. Its apply flag remains off; nothing schedules it. Answers remain
90 days and receipts 180 days from original submission. Consent cannot extend
either. Consent evidence expires no later than the associated receipt, or
180 days for a pre-submission choice. Legitimate parent/account deletion cascades
still work; immutability cannot block that privacy deletion. The existing 30-day
restricted-backup maximum and deletion replay remain operational prerequisites.

Schema removal is NOT safe rollback: 033 would restore unconsented selection.
Close all feedback/Admin flags and holds; preserve evidence/schema pending a
separately reviewed data migration. Never rewrite immutable notice versions.
Future sequencing must install 034 with restricted roles before enabling this
path. Intake advertises consent UI only when the new registry exists, retaining
compatibility with 033. Admin processing stays closed until migration/prerequisites.

## Client and verification

The workspace uses the current Beta UI, server notice text, EN/AR and RTL/LTR.
It labels proposed wording unapproved. Positive consent is unavailable while
closed. Refusal/processing withdrawal are separate from withdrawing answers.

IndexedDB decision identities include account/participant scope, with in-memory
session revision guards on requests AND journal transactions. A -> B -> A stale
success/error cannot publish state or complete the journal. Only hashes/IDs persist,
not choices, notices or answers. Refresh/lost acknowledgment recover via GET;
explicit identical retries reuse their key. A newly reviewed offer is distinct.
No failed request implies authorization.

New PGlite/disposable-PostgreSQL tests cover v1/mixed consent, flags/grants
insufficient, expiry, exact notice/owned offer, separate text, concurrency/retry,
withdrawal/re-consent, audit redaction, revocation, no fallback after purge,
rollback, parent deletion and privileges. Original participant/Admin assertions
remain; Admin fixtures explicitly obtain synthetic consent. CI includes the new
suite in its PostgreSQL job.

Component/client tests cover proposals, unchecked choices, explicit confirmation,
refusal, stale success/error across account changes, stable-key recovery and
metadata minimization. Browser tests cover EN/AR 360/1280px, accessibility,
default closure, separate purposes, saved v1 feedback with AI closed, refresh,
lost acknowledgment and account switching. Final counts/run links are recorded
on the Draft PR; historical green runs do not certify this change.

## Outstanding human decisions and launch blockers

- Review both translations, precise purposes/legal basis, actual controller/contact
  and rights instructions, educational voluntariness, manual/text use with five
  participants, and transition from the v1 analytics exclusion.
- Independently review the offer/confirmation/re-consent mechanism and its
  future-feedback scope. Otherwise keep it unavailable.
- Approve evidence/offer retention within the existing ceilings and privacy
  deletion exceptions; review the bounded delivered-view clearing limitation.
- Verify restricted credentials/grants, independent audit anchor, maintenance
  scheduling/alerts, deletion replay, restore rehearsal and existing-data cleanup.
  Attestation reference fields do not supply this external evidence.
- Decide a separately reviewed aggregate release policy after consent removal or
  pre-existing releases. The conservative hold has no Admin reset shortcut.
- Issue separate future activation authorization. All collection, Admin and
  activation gates remain off, including the new consent flag and unconditional
  financial activation hold. The overall readiness recommendation remains NO-GO.

No merge, deployment, staging/production migration, billing change, participant
activation, real feedback processing, paid call, email or final readiness review
is authorized in this slice.

The staging controller test explicitly lists 034 as pending and proves it is
rejected by the unchanged approved-digest allowlist. No migration is approved.
The proposed notice still needs a reviewed final version and presentation before
real use; database approval references do not make its wording legally approved.


## Exact changed-file inventory (27 files)

- .github/workflows/ci.yml
- backend/.env.example
- backend/migrations/034_beta_feedback_processing_consent.sql
- backend/src/beta/feedback.js
- backend/src/beta/feedbackAdmin.js
- backend/src/beta/feedbackAdminDatabase.js
- backend/src/beta/feedbackConsent.js
- backend/src/beta/feedbackProcessingNotice.json
- backend/src/routes/betaFeedback.js
- backend/src/routes/betaFeedbackAdmin.js
- backend/test/betaFeedbackAdmin.test.js
- backend/test/betaFeedbackConsent.test.js
- backend/test/helpers/feedbackConsent.js
- deploy/staging-cicd/test_backend_migrations.py
- docs/remediations/S02_FEEDBACK_CONSENT.md
- docs/remediations/S02_PROPOSED_NOTICE.md
- frontend/e2e/feedback-consent.spec.js
- frontend/src/components/beta/BetaFeedback.jsx
- frontend/src/components/beta/FeedbackProcessingConsent.jsx
- frontend/src/i18n/feedbackAdmin.js
- frontend/src/i18n/feedbackConsent.js
- frontend/src/i18n/index.jsx
- frontend/src/pages/BetaFeedbackAdmin.jsx
- frontend/src/services/feedbackConsent.js
- frontend/src/test/FeedbackAdmin.test.jsx
- frontend/src/test/FeedbackConsent.test.jsx
- frontend/src/test/FeedbackConsentClient.test.js
