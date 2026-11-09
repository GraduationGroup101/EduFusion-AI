# Private beta migration approval and staging rollout

## Review hold

The protected staging controller currently approves migrations through 021.
Migrations 022 through 030 require an independently reviewed controller installation.
The application PR leaves that approval list closed. Tests explicitly verify
that the pending bundle is rejected. Merging source does not apply SQL or
authorize promotion. A promotion attempt with unapproved SQL is rejected before
the existing service is replaced. Existing service tasks continue serving.

The backend readiness endpoint discovers migrations from its image. Running a
new image against an unmigrated database makes that image unready. Do not enable
an automatic deployment of any stacked beta PR before the following sequence is
complete. Inspect Vercel, Render and any direct Dokploy integrations as well as
the reviewed staging controller. A default-off beta flag cannot exempt schema
readiness. Hold unrelated backend releases containing these migrations too.

## Required release sequence

1. Keep all stacked PRs as review-only source changes until release approval. Inventory
   actual deployment triggers, service revisions and controller policy. Suspend
   automatic promotion of new backend images during the schema review window.
2. Build immutable candidate images and review their complete normalized SQL
   bundle. Verify the existing 001–021 digests remain unchanged.
3. Review the full pending bundle together. Version 023 revokes the two UPDATE(id) grants
   introduced by 022, grants UPDATE on lock_marker fields, and adds Phase 2
   schema. Historical 022 remains unchanged for ledger integrity. The normal
   migrator applies pending files in one transaction under its advisory lock,
   so a fresh runtime never observes an approved 022-only interval. Version 024
   adds immutable successful operation receipts with SELECT/INSERT runtime
   grants; it changes no existing data or counters. Version 025 adds bounded
   internal receipt recovery context and permits immutable terminal failure
   receipts. Existing successful receipts keep their status/body with empty
   default context. It grants no extra privileges or allowance units.
   Version 026 adds immutable source options to existing operation rows; it does
   not create a separate Lecture Study source allowance. The provider dependency
   also needs its separately approved shared operation-table migration; it is
   never initialized automatically by the Beta adapter.
4. Snapshot the intended staging database, verify restoration to a separate
   disposable database, and capture existing account, identity, enrollment,
   lecture, session, counter and privilege baselines. Use database-owner
   credentials only for the reviewed migration process.
5. Rehearse the exact migration bundle against that restored staging copy.
   Run readiness, restricted-role privilege checks and account regressions
   using the new image. Also test the old running image against the expanded
   schema. No beta rows should be backfilled.
6. Independently approve and install a controller release containing the exact
   reviewed digests for the full pending bundle, including 024–030 when present.
   Record the image and controller revisions.
   Application repository changes alone must not approve themselves.
7. Under the staging release lock, use the reviewed protected migration adapter
   to apply the complete pending bundle and validate its receipt and restored
   backup. Confirm all migration ledger entries and revoked primary-key
   privileges before promotion. Do not grant broad DDL/DML to the runtime.
8. Promote the pinned staging backend image, run health/readiness and existing
   account tests, then promote its matching frontend. Keep
   PRIVATE_BETA_APPLICATIONS_ENABLED, PRIVATE_BETA_MAIL_ENABLED and
   PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED unset/false.
   PRIVATE_BETA_ENABLED, PRIVATE_BETA_AI_ENABLED and
   PRIVATE_BETA_QUESTION_GENERATOR_ENABLED and PRIVATE_BETA_CHATBOT_ENABLED
   also remain unset/false.
   PRIVATE_BETA_VIDEO_ENABLED and PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED
   remain unset/false until the separately approved cross-repository sequence
   in PRIVATE_BETA_PHASE_3A_3_REVIEW.md is complete. Provider and worker Beta
   flags also default false. Never enable real activation as part of this slice.
   PRIVATE_BETA_LECTURE_TOOLS_ENABLED also remains unset/false. Migration 027
   is additive and is not added to protected controller approval by this PR.
   PRIVATE_BETA_STUDY_ENABLED remains unset/false. Primary 028 and separate
   learning 005 require independent review, backup/restore evidence and role
   validation before the Beta Study worker can start. They are not controller
   approvals. The primary bundle precedes the new API image; learning 005 must
   precede any Beta Study worker or fixture rehearsal. Existing learning queues
   and workers retain their schema and limits. See PRIVATE_BETA_PHASE_3A_5_REVIEW.md.
   PRIVATE_BETA_ORAL_ENABLED, PRIVATE_BETA_ORAL_SPEND_ENABLED and
   PRIVATE_BETA_ORAL_PRICING_APPROVED remain unset/false; pricing-profile approval
   remains empty. Primary 029 adds only Oral Exam binding/action/call journals
   with immutable identities and narrow counter/state grants. Apply its reviewed
   bundle before the new API/evaluation-worker image; the legacy sweep reads its
   binding table even when Beta is disabled. It adds no controller self-approval,
   native session backfill, learning/provider migration or live pricing probe.
   Actual tariffs, provider billing/cancellation caps and configuration fingerprint
   need separate review before any spend approval. See PRIVATE_BETA_PHASE_3A_6_REVIEW.md.
   All PRIVATE_BETA_OPERATOR_* settings remain false. Primary 030 and separate
   learning 006 require independent schema, restricted-role, evidence/key and
   backup/restore review before the matching API/Beta worker image. Operator and
   monitor credentials must use dedicated nonprivileged logins; never grant their
   role memberships to the ordinary runtime. No automatic controller approval,
   role/login creation, scheduled monitor, evidence signer or external alert
   delivery is installed. Existing deployments keep serving while that release
   remains held. After a reconciliation case exists, do not roll back to an image
   that ignores its holds/fences without closing every Beta gate and fencing all
   senders. Preserve additive journals and archives. See PRIVATE_BETA_PHASE_3A_7A_REVIEW.md.
   Phase 7B adds review-only primary 031 after 030. Controller approval remains
   through 021; source merge must remain held rather than promoting a missing
   schema. Apply an independently approved additive bundle before its matching
   API and Beta Study/Oral workers. No new learning migration is introduced;
   learning 006 remains required. Do not promote an older sender that ignores
   financial admission triggers or the independent witness.
   Keep every PRIVATE_BETA_SPEND_* switch false and leave all witness, evidence,
   epoch and Beta-only provider credentials unset. The fund starts paused, has
   no pricing profiles, never replenishes automatically, and caps all campaigns
   together at 50,000,000 micro-USD. The new activation safety hold is unconditional
   until separately reviewed external billing/witness certification and 7C work.
   A different API key is not proof of a separate billing account or hard cap.
   Rehearse witness-ahead/primary-ahead restore failures, producer shutdown,
   immutable billing evidence, both-database outages and the five-user checkpoint.
   Never restore/rewind the witness together with a database backup. Old financial
   rows/receipts, billing reports and independently retained witness records are
   required for reconciliation; no timeout may free their money.
   Campaign flags and work_enabled remain false. Unfinished AI adapters retain
   the unconditional participant barrier; each reviewed adapter requires the
   foundation, AI and feature gates before admission.
   The independent activation launch gate must stay off until all Phase 3
   admission adapters and provider contracts have been approved and deployed.
   Rehearse PRIVATE_BETA_OPERATION_RECONCILIATION.md before any real enrollment.
   Campaign activation_open alone cannot start a trial.
9. Review staging evidence before any activation rehearsal using synthetic
   identities and mocked SMTP/OAuth. Any real external delivery or enrollment
   requires its own explicit operational authorization.

## Rollback

Participant feedback adds review-only primary 032 after 031. Controller approval
remains through 021; 032 is not approved for rollout by source merge. Keep
PRIVATE_BETA_FEEDBACK_ENABLED and PRIVATE_BETA_FEEDBACK_RETENTION_ENABLED false.
No launch flag changes. See PRIVATE_BETA_FEEDBACK_INTAKE_REVIEW.md for dedicated
maintenance role provisioning before 032, daily retention/heartbeat, restricted
backup/deletion replay and future isolated staging rehearsal prerequisites.
Missing 032 returns feedback unavailable while existing accounts keep working.

Admin feedback adds review-only primary 033 after 032, without changing 032's
participant grants. Controller approval still ends at 021. Independently review
the exact migration bundle and provision dedicated feedback analyst/reviewer
capability roles before a future isolated rehearsal; no membership belongs on
the ordinary runtime. New Admin credentials and expiring account grants remain
empty. Keep PRIVATE_BETA_FEEDBACK_ADMIN_ENABLED,
PRIVATE_BETA_FEEDBACK_TRIAGE_WRITES_ENABLED and
PRIVATE_BETA_FEEDBACK_TEXT_REVIEW_ENABLED false. Validate both restricted wrappers,
source withdrawal/expiry redaction, immutable audit/receipt recovery and the
extended maintenance runner before any matching image promotion. Review the
participant notice/consent scope before real Admin processing: consent v1 currently
excludes Admin analytics. No source merge approves this change or enables it.
See PRIVATE_BETA_FEEDBACK_ADMIN_REVIEW.md for suppression rules, custody boundaries
and deletion/restore/audit prerequisites. The unconditional launch hold remains.

Before any participant exists, restore the previous image if needed and keep
the additive tables. Avoid destructive down migrations and credential changes.
After enrollment, retain a beta-aware image with the launch barrier. Rolling
back to pre-beta main would remove that barrier. Closing application, approval,
activation and delivery flags is the containment action while investigation
continues. Existing login and content reads remain available.

This sequence is documentation for a future approved release. None of these PRs
performs controller installation, database migration or deployment.
