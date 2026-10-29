# Deployment operations and recovery

## Environment model

Local development uses the Vite frontend on port 3000 and Express on port 5000, with /api proxying through the frontend. The backend Dockerfile is committed. This branch has no frontend/nginx.conf; the root README historically refers to a Dokploy-branch asset. Same-origin reverse-proxy behavior is a hosting requirement, not proof that this exact branch contains its complete frontend proxy configuration.

Vercel import support and provider Render defaults/workflows remain in the repository. They do not establish that every component is currently hosted there. The guarded staging controller is committed under deploy/staging-cicd, with a disabled review policy template. Historical staging acceptance records provide dated evidence for specific releases, not a current health statement. Production topology and runtime settings were not inspected.

![Deployment configuration boundary](../diagrams/deployment.svg)

## CI and guarded staging promotion

CI runs on pull requests and pushes to main with read-only repository contents permission. It installs root/backend/frontend lockfiles, runs npm run check, executes the Lecture Study and deployment-controller Python tests, then audits production dependencies at high severity. A successful check is an engineering gate; it does not call real AI or prove educational correctness.

The external installed controller is designed to poll canonical refs each minute. It accepts only successful push-event CI for the exact SHA/repository/branch/workflow, rechecks the ref before activation and builds a bounded source archive with traversal/link protections. One global nonblocking lock serializes promotion. Immutable image provenance, expected service specification, task convergence and three consecutive healthy smoke samples govern acceptance.

Backend's protected migration adapter requires reviewed encrypted backup, isolated restore, compatibility checks and reviewed additive auth migrations before image activation. LectureScribe's cold-snapshot adapter requires a verified drain contract, no active volume writers and isolated old/new readers. Chatbot activation is limited to its application container and checks that its associated stores remain unchanged. Those external store implementations are not part of this gateway repository.

The committed review policy is disabled and must not be represented as the installed live policy. A failed attempted SHA is retained for operator review rather than retried indefinitely. An accepted SHA is rechecked for drift without automatic rebuild or re-pin. Saved Dokploy image metadata is distinct from a native Dokploy build history entry.

## Startup and health checklist

1. Use the supported Node runtime and install from committed lockfiles in an authorized development checkout.
2. Populate a private backend environment file from .env.example; review required database, origin and optional provider variables by name, not copied production values.
3. Apply migrations only to the intended authorized development database. Keep learning migrations on the learning connection.
4. Start the backend and frontend. If using Lecture Study, enable its feature, prepare its separate database, install the Python requirements in an isolated environment and start worker:lectures with access to the intended local model.
5. Check /api/health for process liveness and /api/ready for main database/migration prerequisites. Check module status routes for feature readiness; Lecture Study worker heartbeat is separate from main readiness.
6. Test account and owner flows in a disposable fixture environment. Do not use warm-up or health as evidence that a paid generation request succeeds.

Student-ID signup additionally needs PIN_SIGNUP_ENABLED plus SMTP delivery, or the explicit development-only mail fallback. Review migrations 019–021 before enabling registration/learners. Visual-note provider state is separate from the ordinary transcript cache; its same-origin reader and PDF relay require upstream readiness. Public /privacy and /terms pages describe policy but are not compliance evidence.

## Monitoring and common failures

| Symptom | Check and interpretation |
| --- | --- |
| Student login 503 while staff login works | Student credential columns and migration ledger; do not bypass provenance validation |
| Browser signs in but subsequent request is unauthenticated | Same-origin /api, Secure cookie, Host forwarding and return origin |
| Google unavailable or expired | Feature flags, matched client settings, exact callback origin and short-lived flow state |
| Main ready but Lecture Study unavailable | LEARNING_DATABASE_URL, feature enablement, learning migrations, heartbeat and model process |
| Lecture provider loses a completed job | Check durable gateway transcript first; inaccessible owned source remains an error |
| Prediction shows no current result | Enrollment, course clock day and external read-only inference; do not relabel a hypothetical cache as actual |
| Chatbot ready but a real answer fails | Typed request code, timeout, identity config or quota; readiness explicitly excludes real AI verification |
| Oral reconnect conflict | Browser attempt counter, lease status and original deadline; never reset time to bypass conflict |
| Clock warning after update | Clock transaction succeeded; rerun permitted regeneration without duplicating the tick |

Log request identifiers, safe stages, revision and known provider codes. Avoid logging tokens, full exception bodies, document text or student records. DB_LOG_QUERIES and module diagnostics require private operational review. No metrics backend, alert coverage, on-call schedule, recovery-time objective or recovery-point objective is established solely by these scripts.

## Backup recovery and incidents

Existing runbooks describe PostgreSQL backup/restore, separate learning backup commands, protected main migrations and staging rollback. Backups must include every relevant store and key dependency; a main dump alone cannot recover learning content or external chatbot documents. Isolated restore and reader checks are required before treating a backup as usable. Test restores must not connect to production providers.

When a release fails, retain the prior immutable image, receipts and private configuration baseline. Do not drop new tables, restore plaintext PIN assumptions or overwrite current content with an old snapshot merely to roll back code. The controller refuses drift to a third image and incompatible reader state. A migration rollback is not guaranteed by image rollback. For suspected data exposure, revoke affected access, preserve sanitized evidence, identify processors and use the institution's approved notification process; a formal incident organization is not defined here.

These instructions describe procedures for authorized operators. No deployment, live migration, backup, provider call or host inspection was performed by this documentation task.

Evidence: [.github/workflows/ci.yml](../../.github/workflows/ci.yml), [backend/Dockerfile](../../backend/Dockerfile), [frontend/vite.config.js](../../frontend/vite.config.js), [deploy/staging-cicd/README.md](../../deploy/staging-cicd/README.md), [deploy/staging-cicd/guarded_release.py](../../deploy/staging-cicd/guarded_release.py), [deploy/staging-cicd/backend_migrations.py](../../deploy/staging-cicd/backend_migrations.py), [docs/operations/BACKEND_STAGING_MIGRATIONS.md](BACKEND_STAGING_MIGRATIONS.md), [docs/security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md](../security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md), [backend/scripts/backupLearning.js](../../backend/scripts/backupLearning.js).

[Documentation index](../README.md)
