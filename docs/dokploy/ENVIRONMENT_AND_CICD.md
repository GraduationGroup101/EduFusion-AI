# Environment and CI/CD preparation

Each deploy/dokploy/*.env.example contains names and placeholders only. Supply values later through that service's protected Dokploy environment. Missing values fail Compose interpolation; placeholders must also be rejected by the release reviewer. Never copy a template literally into a live deployment. No secret was retrieved or changed here.

## Shared service contracts

| Gateway variable | Provider variable | Wire contract |
|---|---|---|
| EDUPREDICT_SERVICE_KEY | EDUPREDICT_SERVICE_KEY | X-Service-Key plus trusted actor/role/student scope |
| QUESTION_GENERATOR_SERVICE_KEY | QUESTION_GENERATOR_SERVICE_KEY | X-Service-Key; QUIZ_ALLOWED_HOSTS=quiz for private DNS |
| CHATBOT_SERVICE_KEY | CHATBOT_SERVICE_KEY | POST /api/chat/gateway; safe scoped history only |
| LECTURESCRIBE_GATEWAY_KEY | one member of GATEWAY_KEYS | X-Gateway-Key plus X-Gateway-User; signed callback |

Gateway keys require at least 32 trimmed characters. Use independent per-environment secrets. Existing production key equality and custody remain unverified; never infer equality from names. Preserve Lecture legacy key overlap and fingerprints until old jobs/callbacks are reconciled. No browser receives any of these credentials.

Server-only database variables: DATABASE_URL (different least-privileged roles for gateway/Predict), DB_SSL=false only for this same-host private network, LEARNING_DATABASE_URL/LEARNING_DB_SSL when explicitly enabled, VISUAL_NOTES_DATABASE_URL, MONGO_URI and its three database names, QDRANT_API_KEY. Use separate logical DB users and no application superuser. DB role changes/restores are future approved operations, not boot scripts. Remote databases require TLS verification and cannot reuse private-network DB_SSL=false assumptions.

Authentication: preserve actual JWT/session/admin settings in production; use separate synthetic credentials in staging. No user/PIN reset. Chat JWT_SECRET is its own legacy identity contract, not the EduFusion JWT. No bootstrap admin credentials are supplied; the Chat Compose explicitly leaves ADMIN_BOOTSTRAP_ID/PASSWORD empty. Existing source account/index initialization must be verified on restored/synthetic stores before startup approval.

AI: keep Oral ORAL_EXAM_API_KEY/API_BASE_URL/MODEL/provider sort and ElevenLabs key/voice IDs, GROQ_API_KEY, Lecture OPENROUTER settings and actual Whisper backend, Quiz QUIZ_AI_PROVIDER/URL/MODEL/API_KEY, Chat CHAT_API_*, EMBED_*, RERANK_* and outbound allowlist/profile. Preserve existing optional settings from each service's protected configuration; do not silently switch AI provider/model, vector dimensions, reranker or fallback. The source-only environment-name inventory supplements the minimum templates; dynamic names remain a review item. New Chat and Lecture Compose units load their own Dokploy .env to preserve reviewed extra configuration, with security settings explicitly overridden by the manifest.

Frontend has no secret template: all API/Oral/Chat/Lecture routes are built as /api. Callback transport is explicit: default public HTTPS; same-host private HTTP only when Lecture CALLBACK_ALLOW_HTTP=true is reviewed, with the signed callback unchanged. A public staging access gate must not accidentally block the selected provider callback.

## CI present in the review branches

Every repository adds **Container validation** on pull_request, main/staging push and workflow_dispatch. It builds locally on the runner, checks the relevant native runtime and never pushes an image or calls Dokploy. Existing **CI** remains the functional gate (including Lecture PG18 and Predict exact parity). No pipeline was dispatched remotely in this task; the branches are local and production auto-deploy settings were not changed.

Inactive **dokploy-release.yml.disabled** templates are not recognized as Actions workflows. They prepare the future manual publishing path: protected staging/production environment → exact source SHA → successful trusted CI, Container validation and (for EduFusion) PostgreSQL schema safety on that SHA → per-service GHCR image tagged sha-<commit> → provenance/SBOM → immutable image@sha256 Compose artifact. The executable artifact renderer refuses database/worker targets, multi-service input and mutable image references. It never contacts Dokploy. Publication itself requires later activation/registry authorization.

The first staging and production apply remain explicit operator actions. Keep automatic deploy/previews/webhooks OFF. Production GitHub environments require reviewers and restricted branch rules. Registry credentials are server-side, scoped and separately approved. Pin actions/base images to reviewed commits/digests before release certification; source Docker tags alone are not a bit-reproducible build guarantee.

## Future automatic staging (not enabled)

Keep independent GitHub connections for EduFusion, Lecture, the **verified accessible private nezarYousef Quiz fork**, Predict and Basem Chat. Main frontend/backend share a repository but have separate Dockerfiles/Compose units and path-based build decisions. A backend-only change must not rebuild the frontend or restart stores; shared lock/config changes explicitly select all affected images.

After complete staging/recovery acceptance, a reviewed workflow_run adapter may respond to trusted same-repository staging branch CI completion. It must require all relevant gate workflows for the exact SHA (EduFusion: unit, container and schema safety), reject fork/PR-origin payloads, serialize per environment/service, publish immutable artifacts, and only then promote one target. Direct push webhooks bypassing CI are not acceptable. Recheck the staging head before promotion to prevent a stale run overwriting a newer release.

Native Dokploy choices:
1. Independent GitHub-backed Compose units with automatic deploy OFF initially; operators select a reviewed release ref containing the immutable generated manifest. Future automatic deployment may watch a protected deployment branch written **only after CI**, not an arbitrary feature/production branch.
2. Independent raw Compose runtime units fed by CI-generated immutable manifests (recommended for off-VPS builds). The source code and CI remain independently connected to GitHub. The prepared, dry-run-by-default deploy/scripts/apply_release.py adapter calls compose.update with composeFile only (no env replacement), then compose.deploy for that exact composeId. Validate the adapter against the installed Dokploy API/version and target allowlist first. Its seven offline safety tests pass; live API/version behavior remains UNVERIFIED. No adapter/API credential/webhook is enabled by this preparation.

Runtime updates must not restart PG/Mongo/Qdrant. A provider state schema or model/index change is excluded from automatic staging/production promotion until explicitly reconciled. Worker admission/drain and state recovery gates remain manual. Health and boundary checks must finish after deployment; an accepted API request is not successful readiness. Preserve the previous secured digest/config for rollback and alert on failed verification.

Production automation is a later policy change: protected environment review initially, then optional controlled approvals only after rollback/drain/backup and source-data invariance are demonstrated. Migrations are separate authorized jobs using backend/Dockerfile.migrations; its default command refuses to run. The runtime contains no migration runner, and no workflow invokes migrations or seed scripts.

References: [Dokploy auto deploy](https://docs.dokploy.com/docs/core/auto-deploy), [CI-built images](https://docs.dokploy.com/docs/core/applications/going-production), [Compose API](https://docs.dokploy.com/docs/api/compose). These capabilities are prepared for future activation; no production connection was made.

## October 12 publication review

See [PUBLICATION_REVIEW.md](PUBLICATION_REVIEW.md) for the current publication verdict, review fixes and Linux CI limitations. New container CI runs on codex/dokploy-staging-preparation; no production deployment workflow is enabled. Lecture Dokploy sets VISUAL_NOTES_AUTO_INIT_SCHEMA=false; its existing schema must be prepared/restored separately.


October 13 Phase2 follow-up: the dormant EduFusion release checker now requires schema-safety.yml at the exact trusted push/dispatch SHA as well as ci.yml and container-validation.yml. No release workflow, branch protection, registry publication or auto-deployment was activated. See [local blocker resolution](../phase-2/PREPUBLICATION_BLOCKERS_RESOLUTION.md).
