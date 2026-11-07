# Phase 3A-3 review: LectureScribe and Visual Notes sources

Gateway branch: codex/private-beta-lecture-quota, based on PR 70 at
8b29676b8c2ee51036507af745345323955de19c. Canonical main was refreshed at
c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1.

Provider dependency: GraduationGroup101/LectureScribe-AI Draft PR 65,
codex/private-beta-video-admission, based on provider main
014488c4bfaa150e69e9663e2447096715665342.
Canonical gateway main: c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1.
Both PRs are review-only; none of the stacked PRs is merged here.

## Implemented behavior

The existing primary ledger binds lecture_source to one canonical YouTube ID
with a maximum of 3600 seconds. visual_source is an independent one-video
allowance with a maximum of 900 seconds. Boundaries are inclusive and never
rounded. The first source request also fixes language and clean mode. New keys,
URL aliases, cached content, retries and alternate endpoints cannot create a
second source or run the same source with new processing options.

The literal-true foundation, AI, video and canonical-admission gates are all
required. All default false. Activation, applications, mail and unfinished AI
features retain their closed gates. Existing non-Beta routes, roles, ownership,
response behavior and rate limits are retained. No learning-database change is
made: later Study integration must use the same lecture_source operation/video
and existing shared lecture_message/lecture_quiz allowances. No Study enqueue,
lecture chat/quiz enforcement or other Phase 3A-4+ feature is implemented.

The provider performs its own single-video YouTube extraction. The gateway
accepts only protocol-1 authoritative metadata with exact ID, non-live state,
finite positive duration and the feature's cap. Client duration fields are
ignored. Live/previously-live/unknown state, playlists, unknown/nonfinite or
untrusted duration, wrong extractor/ID and over-limit media are refused.
Metadata admission precedes durable reservation and expensive provider work.
The provider verifies the capability and metadata again before queueing. Scribe
and Visual workers measure actual media and check it before inference; strict
checks also cover cached media, cached transcripts and paid analysis stages.

Only a changed primary dispatch may submit an operation. The provider's separate
durable table enforces operation and account/feature uniqueness plus a one-time
queued-to-processing claim. Ambiguous processing is never automatically retried
or refunded. Beta paid HTTP calls and output repair/fallback are single-attempt;
legacy callers retain their retry configuration. The Scribe provider uses its
existing single-worker executor. Visual work uses a separate durable queue in
the shared provider DB, consumed by the upgraded existing worker.

Signed server-only HMAC capabilities bind the canonical opaque account digest,
feature/video, operation UUID, fixed options, duration cap and trial expiry.
They require the existing gateway credential too. Neither credential nor
capability is exposed to the client. Completion is read by operation identity;
lost acceptance replies do not justify a second submission. Scribe transcripts
are copied to primary storage and saved under the owned Beta job before the
atomic successful receipt/debit. Visual readers have deterministic operation
IDs and can be rebuilt from published notes without another AI call. Repeating
primary settlement recovers its immutable receipt after lost acknowledgements.

Visual retry only polls the bound operation. Visual open requires the already
bound independent video and assembles/reads its existing result. Other videos,
foreign operation IDs/jobs/transcripts/readers and changed options are denied.
Earned results remain readable by their owner after trial expiry or admission
closure. Scribe's committed transcript remains readable during provider outages;
Visual content still depends on the provider publication database and files.

## Public admission policy explicitly chosen by the user

Anonymous public visitors cannot be reliably classified as Beta after clearing
cookies. The user therefore chose canonical authorization for new public paid
work, behind the default-off provider policy flag.

When PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED is enabled, the provider rejects
new anonymous /visual-notes/public/requests at the server boundary. Existing
notes/results/public open keep their original ownership/access rules. New paid
gateway requests on legacy routes need a signed non-Beta classification issued
by EduFusion after canonical authentication and membership lookup; Beta claims
must use the quota adapter. Authenticated team users retain their existing
routes/quotas. Unauthenticated local shortcuts or spoofed proxy headers cannot
substitute for canonical authorization while policy enforcement is enabled.
With the policy flag off, existing deployed behavior is unchanged. Beta source
admission cannot turn on unless the canonical policy is also enabled.

## Migrations, packaging and safe future rollout

Gateway migration 026_beta_video_options.sql adds source_options JSONB to the
existing operation table with source-only/object/size constraints. It grants no
UPDATE privilege on source identity/options and changes no existing accounts,
allowances or historical migrations. The protected controller still approves
only through 021; tests reject unapproved 022–026. Merge does not approve SQL.

Provider migrations/001_beta_video_operations.sql is separately owner-approved
and never runs at API/worker startup. It creates a shared operation table with
immutable account/feature/video binding and one-time claim token. Production
requires PostgreSQL, backups and reviewed runtime SELECT/INSERT plus column
UPDATE(status,claim_token,data) grants; no identity/scope/policy UPDATE, DELETE
or DDL. SQLite is used only for isolated tests. Both provider container builds
include the new modules. The deployment drain counts processing Beta work and
fails closed if its configured operation DB cannot be read.

Future rollout requires its own explicit approval, not granted by these PRs:

1. Review both PRs and exact SQL/grants; snapshot/restore-rehearse both schemas
   against isolated databases. Keep every Beta/activation flag off.
2. Install approved schema and upgraded gateway/API/workers with flags off.
   Configure the matching signing secret privately. Verify legacy logins,
   authenticated user limits, old-image compatibility, notes and source reads.
3. Enable canonical proof issuance on all gateway instances while provider
   policy remains off. Only after every instance passes legacy proof checks,
   enable canonical admission enforcement on every provider and worker. Verify
   anonymous paid rejection, team/canonical access, prior-result access, source
   duration boundaries and mocked worker behavior. Keep Beta feature flags off.
4. Complete the remaining Phase 3 adapters and the reconciliation/restore
   rehearsal before any real activation or AI enablement. After enrollment,
   never roll back to an anonymous-paid provider image; retain the admission
   barrier and pause work during investigation.

Full provider protocol/rollout details: provider docs/PRIVATE_BETA_VIDEO_ADMISSION.md.

## Exact changed gateway files relative to PR 70

- .github/workflows/ci.yml
- backend/.env.example
- backend/migrations/026_beta_video_options.sql
- backend/src/beta/access.js
- backend/src/beta/store.js
- backend/src/beta/video.js
- backend/src/routes/beta.js
- backend/src/routes/lectureScribe.js
- backend/src/routes/lectureVisual.js
- backend/test/betaVideo.test.js
- deploy/staging-cicd/test_backend_migrations.py
- docs/plans/PRIVATE_BETA_MIGRATION_ROLLOUT.md
- docs/plans/PRIVATE_BETA_PHASE_3A_SCOPE.md
- docs/plans/PRIVATE_BETA_PHASE_3A_3_REVIEW.md

## Exact changed provider files relative to provider main

- .env.example
- Dockerfile
- MainCode_FasterWhisper.py
- api.py
- beta_context.py
- beta_video.py
- clean_with_Llama.py
- deploy/dokploy/Dockerfile
- docs/PRIVATE_BETA_VIDEO_ADMISSION.md
- migrations/001_beta_video_operations.sql
- openrouter_transcription.py
- tests/test_beta_video.py
- visual_notes/api.py
- visual_notes/media_ingestion.py
- visual_notes/slide_understanding.py
- visual_notes/transcription.py
- visual_notes/worker.py

## Verification and remaining launch blockers

Local gateway check passed: lint, production build, 469 backend tests and 270
frontend tests. Combined foundation/application/generator/chatbot/video run:
162 checks passed across PGlite and disposable PostgreSQL 18. Staging Python:
75 run, 73 passed, 2 intentional skips; Study Python: 15 passed. Production
dependency audits reported zero vulnerabilities. Focused provider tests exercise
SQL claims, HMAC/ownership, public/local bypass denial, exact duration boundaries,
worker guards, no paid retries, legacy behavior and file recovery with mocks.
Provider CI runs its full pinned-dependency/PostgreSQL suite and container smoke
checks; final CI results are reported in the PR. Local full-provider validation
initially hit sparse fixture/OCR/browser and package-version prerequisites;
the OpenAPI and container-import incompatibilities it revealed were fixed.

All development SQL used disposable local databases. No YouTube download,
external model inference, real OAuth, SMTP, email, production SQL, deployment,
merge or flag enablement occurred. Provider calls in tests are mocked.

Known completions now have operation lookup, but an external model timeout or
worker crash can still leave an outcome unknown. Queued Scribe work lost before
executor delivery, permanently invalid output, corrupt/missing artifacts,
processing fences and primary/provider publication divergence require the
evidence-backed PRIVATE_BETA_OPERATION_RECONCILIATION.md process. Do not reset
processing to queued or refund/retry on a timer. Protected operator tooling,
audit/monitoring, producer fencing, compensation policy, backup/restore/fault
rehearsal and final cost ceilings remain launch blockers. Visual artifacts
remain provider-dependent until separately reviewed durability work is complete.

Real activation stays independently gated until complete Phase 3 enforcement
and recovery are approved and deployed. Stop here for review; do not begin
Phase 3A-4 or later work.
