# Private beta Phase 2 review

## Scope and baseline

This branch builds on foundation commit 02c32ecc88c4599db52f39b0148d3b046dcdd120,
the unmerged head of PR 66. Its PR targets codex/private-beta-foundation.
The foundation PR remains open. No source from later phases is included.

Phase 2 supplies native bilingual applications, Admin review, encrypted invitation
delivery, Google-bound activation and an unconditional pre-launch AI barrier.
The existing quota reservation infrastructure supplies the shared allowance names.
The rollout sequence is in PRIVATE_BETA_MIGRATION_ROLLOUT.md beside this document.

## Review follow-ups

Migration 023 revokes UPDATE(id) on beta_campaigns and beta_participants from
edufusion_backend_runtime. It grants UPDATE(lock_marker) instead, solely to allow
native PostgreSQL row locks. The field has no authorization or accounting meaning.
Restricted-role tests verify that both primary-key updates are rejected while
reservation, settlement, application review and activation still work.

Historical migration 022 retains its original bytes. The protected controller
continues to reject both pending migrations independently. Review and apply 022
and 023 as one bundle before promoting a new backend. The normal migrator applies
pending migrations inside its existing transaction and advisory lock. An image
containing pending migrations cannot become ready against an older schema.
The rollout document requires holding all automatic deployment integrations
before merging a release candidate and retaining old service tasks until the
approved bundle and new image pass staging checks.

## Schema and internal access

Migration 023 adds campaign application/approval/activation/invitation switches,
four tables, OAuth invitation binding, and participant application/Google subject
references. No campaign or participant is seeded.

| Table | Purpose |
| --- | --- |
| beta_applications | Name, normalized Google email, education level, intended use, language and review state. Unique campaign/email prevents duplicate applications. |
| beta_invitations | Random 32-byte token hash, issue/expiry, consumption and revocation. One outstanding invitation per application. |
| beta_invitation_mail | AES-256-GCM encrypted token pending delivery, with invitation ID as authenticated context. Terminal delivery clears the recoverable token. |
| beta_review_events | Append-only Admin decisions, configuration/delivery actions and required reasons. Runtime has no UPDATE or DELETE grant on events. |

The new runtime grants permit the reviewed backend workflows. Existing protected
read grants are reused for account/identity collision checks. No additional
academic write privilege, broad primary-key update privilege or runtime DDL is
introduced. The runtime role remains a trusted backend identity. Browser access
is mediated by server authentication and Admin authorization.

## Disabled defaults and release barrier

PRIVATE_BETA_APPLICATIONS_ENABLED must equal true to expose application review
and activation. PRIVATE_BETA_MAIL_ENABLED independently permits actual delivery.
Both defaults in backend/.env.example are false. All campaign switches start
false and capacity starts at five. The mail key must be a separate 32-byte,
base64-encoded environment secret before invitations can be issued.

Activation additionally requires the campaign's invite_required switch. This
prevents enabling activation while new public Learner signup can bypass its
invitation gate. Closing the process-wide application switch does not clear
invite_required. Existing Google subjects continue through their ordinary login
and linking paths. Institutional PIN signup retains its current configuration.

The launch barrier checks membership on authenticated AI writes across chatbot,
document import/upload, lecture and Visual Notes processing, study work/retries,
question generation and oral session work. Route checks follow Express's case
insensitivity. Oral WebSocket authentication has the same membership barrier.
It has no environment override and remains effective when both beta flags are
off or foundation work_enabled is true. Existing account roles and their security
limits keep their existing paths.

Members can sign in, view their owned history and see the awaiting-launch page.
The trial's seven days begin on activation as requested, so real activation
should remain closed until the later enforcement release is approved. Phase 3
must replace this barrier with reviewed quota admission across the complete map.

## API and native UI

| Route | Behavior |
| --- | --- |
| GET /api/beta/campaign | Minimal public availability and names of campaigns accepting applications. |
| POST /api/beta/applications | Native application with bounded fields, same-origin header protection and separate persistent IP/email limits. Valid duplicates receive the same 202 acknowledgement. |
| GET /api/beta/me | Current caller's membership and awaiting-launch state. |
| GET/POST /api/admin/beta/campaigns | Admin campaign list and creation. |
| PATCH /api/admin/beta/campaigns/:id | Admin capacity and campaign switches, with a reason. No work_enabled control is exposed. |
| GET /api/admin/beta/applications | Admin-only paginated review queue, decision and invitation-delivery status. Tokens and ciphertext are excluded. |
| POST /api/admin/beta/applications/:id/approve | Approval, capacity reservation, invitation and encrypted mail record in one transaction. Repeated approval reuses the same invitation. |
| POST /api/admin/beta/applications/:id/reject | Rejection revokes outstanding invitations and clears their encrypted delivery material. Activated applications cannot be rejected through this route. |
| POST /api/admin/beta/applications/:id/resend | Explicit replacement with a fresh 72-hour token, invalidating old links. A one-minute cooldown prevents repeated rotations. |
| POST /api/admin/beta/invitations/:id/send | Explicit Admin delivery through the existing SMTP adapter, gated independently. Concurrent requests claim a pending delivery once. |
| POST /api/auth/google/start | Existing endpoint extended with an optional invitation token for signup intent. The returned Google URL never contains the invitation token. |
| GET /api/auth/google/callback | Existing verified OAuth flow, extended with atomic invitation activation. |

Public screens are /beta/request and /beta/activate. Admin review lives inside
the protected dashboard at /dashboard/admin/beta. Activation returns to
/dashboard/beta. Native Arabic/English labels, status/error text, notices,
direction and email templates reuse EduFusion's language context and styling.
The entry in sign-in/register and the Admin navigation stays hidden when beta
admission is disabled.

## Invitation, identity and concurrency guarantees

Tokens are valid for exactly 72 hours from issue. Email includes the actual UTC
expiry instant, so delayed delivery cannot imply an additional 72-hour window.
The invitation link carries its token in the URL fragment. The page reads it
into component memory and removes the fragment. GET/scanner visits do not
consume invitations or start OAuth. Clicking Google sends the token to the
existing same-origin OAuth start endpoint.

The OAuth flow row binds the invitation ID to the existing flow cookie, state,
PKCE and nonce. Google still verifies signature, issuer, audience, expiration,
verified email and configured domain policy through the existing library.
Activation rechecks the approved email, current invitation, deadline, campaign
state, capacity, existing account records and the claimed OAuth flow.
Browser-submitted roles, identity claims and account IDs cannot provision a trial.

Campaign locks serialize approvals and activations. They account for activated
cohort members and valid outstanding invitations. Expired invitation seats may
be reclaimed. Activated cohort seats are never recycled by trial expiry.
Application and invitation locks use the same lock order for approval,
replacement, rejection and activation. Unique constraints cover duplicate
applications, active invitations, Google subjects and participant ownership.

One primary PostgreSQL transaction creates the new Learner through the existing
restricted registration function, links Google, creates the participant and all
nine base allowances, consumes the invitation and marks the application active.
The activation and expiry timestamps are assigned in the same SQL statement.
Expiry uses the policy's 604800 seconds, preserving 168 hours across daylight
saving changes in the database's configured timezone.
An allowance failure rolls back the account, identity and token consumption.
Session creation follows commit. A failed session response can be recovered by
ordinary Google login into the same already-bound participant.

Existing linked Google identities sign in normally and acquire no new trial.
An unlinked identity whose email is already present in the supported student,
Learner or identity stores is rejected for beta activation. Records without a
comparable historical email cannot establish person-level equivalence.

SMTP is an external side effect. Approval queues delivery and never sends
automatically. Admin delivery claims once and runs outside the transaction.
Lost acknowledgements produce an uncertain state. There is no automatic resend
of uncertain or sending work. Admin replacement revokes the old token and
creates a new invitation. A crash leaving sending status requires that explicit
recovery. A revocation during an in-flight send may deliver an already-invalid
link, which activation will reject.

## Validation

All application fixtures are synthetic. SMTP and Google are replaced by test
adapters. AI fetch attempts are forbidden by the new Phase 2 test fixture.
The real PostgreSQL variants use an explicitly selected loopback test port and
new disposable databases. No existing deployment connection is used.

| Validation | Result |
| --- | --- |
| Full regression, lint and build | 411 backend tests and 269 frontend tests passed, with successful lint and production build |
| Latest focused security/regression run | 83 passed, including both database engines, foundation, Google auth/privileges, existing Learners and protected auth migration |
| Dedicated foundation and Phase 2 database variants | 46 passed across PGlite and PostgreSQL 18 |
| Focused native UI regression | 28 passed across beta pages and existing Admin/Learner navigation |
| Staging controller Python suite | 75 tests, 73 passed and two environment-dependent skips |
| Lecture Study Python suite | 15 passed |
| Backend/frontend production dependency audit | Zero vulnerabilities reported at the high-severity gate |

Coverage includes disabled defaults, Admin/Advisor/anonymous authorization, CSRF,
input limits, duplicate applications, anti-spam, capacity races, duplicate
approval, parallel replacement/delivery/activation, state/nonce/verified email,
wrong Google account, 72-hour expiry during OAuth, replay, revocation, account
collisions, an already-started public signup crossing the campaign gate,
allowance rollback, session-failure recovery, and restricted-role PK denial.
The launch barrier is tested on every AI write family, mixed-case routes,
WebSocket authentication, flag shutdown, and ordinary history reads.

## Stop point and remaining launch gates

Phase 3 remains a separate review. It must integrate lifetime quotas into every
work admission point and implement provider replay, trusted duration enforcement,
cross-database dispatch/settlement, oral deadlines and cost controls.
The provider's independent public Visual Notes admission remains an external
launch gate. No external provider behavior was changed here.

The SMTP key, actual delivery, deployed privileges/schema, live Google redirect
configuration, deployment triggers and provider credentials require separately
approved operational verification. There has been no merge, deployment,
production migration, real email, paid AI call or real beta enrollment.
