# Deployment, operations and recovery

## Environment model

Local development runs the Vite frontend on port 3000 and the Express gateway on port 5000. The Vite development server proxies /api requests to the gateway. In hosted environments, a reverse proxy serves the frontend and /api from the same origin, which the session cookies require.

EduFusion is containerized and deployed through a CI-gated staging pipeline that promotes only images built from a commit whose CI run passed. The backend Dockerfile and the staging release controller are part of the repository; the controller source lives in deploy/staging-cicd.

![Deployment configuration](../diagrams/deployment.svg)

## CI and guarded staging promotion

Continuous integration (CI) runs on every pull request and on every push to main, with read-only access to repository contents. It installs the root, backend and frontend lockfiles and runs npm run check. It then runs the Lecture Study and release-controller Python tests and audits production dependencies at high severity. CI uses mocked AI services, so a passing run does not exercise live models.

The staging release controller checks the main branch every minute. It accepts a commit only when push-event CI passed for that exact commit SHA, repository, branch and workflow. It rechecks the branch before activation. It builds each image from a bounded source archive that rejects links and path traversal. One global lock serializes all promotions. A release is accepted only when the running image matches its recorded provenance and expected service specification and passes three consecutive health checks.

Each service has its own activation rules:

- **Backend.** A protected migration adapter takes an encrypted backup, restores it in isolation, checks compatibility and applies reviewed additive auth migrations before the new image starts.
- **LectureScribe.** A cold-snapshot adapter drains active jobs, confirms that no process writes to the volume and checks that both the old and new versions can read the snapshot.
- **University chatbot.** Activation replaces only the application container and checks that its data stores remain unchanged.

The repository ships the controller policy as a disabled template; operators enable each target after review. The controller keeps a failed commit for operator review instead of retrying it indefinitely. It also rechecks each accepted release for drift without rebuilding it automatically.

## Startup and health checklist

1. Install the supported Node runtime and run npm ci from the committed lockfiles.
2. Create a private backend environment file from .env.example. Set the database, origin and any optional service variables for that environment.
3. Apply migrations to the intended development database. Run learning migrations on the learning database connection.
4. Start the backend and frontend. For Lecture Study, enable the feature, prepare its separate database, install the Python requirements in an isolated environment and start worker:lectures with access to the local model.
5. Check /api/health for process liveness and /api/ready for the main database and migrations. Check each module's status route for feature readiness; the Lecture Study worker heartbeat is reported separately.
6. Test account and ownership flows with disposable fixture data. A successful warm-up or health check does not show that a paid generation request succeeds.

Student-ID signup also needs PIN_SIGNUP_ENABLED and Simple Mail Transfer Protocol (SMTP) delivery, or the development-only mail fallback. Migrations 019 to 021 prepare the database for registration and learner accounts. Visual-note state is stored separately from the ordinary transcript cache, and the visual-note reader and PDF download require the LectureScribe service to be ready.

## Monitoring and common failures

| Symptom | Check and interpretation |
| --- | --- |
| Student login returns 503 while staff login works | Check the student credential columns and the migration ledger; the gateway keeps PIN provenance validation active |
| Browser signs in but the next request is unauthenticated | Check the same-origin /api path, the Secure cookie, Host forwarding and the return origin |
| Google sign-in is unavailable or expired | Check feature flags, matching client settings, the exact callback origin and the short-lived flow state |
| Main service ready but Lecture Study unavailable | Check LEARNING_DATABASE_URL, the feature flag, learning migrations, the worker heartbeat and the model process |
| LectureScribe no longer holds a completed job | Check the transcript stored by the gateway first; an inaccessible source the user owns is reported as an error |
| Prediction shows no current result | Check the enrollment, the course clock day and the EduPredict service; a hypothetical cached result is never shown as actual |
| Chatbot ready but a real answer fails | Check the typed request code, timeout, identity configuration and quota; readiness does not include a real AI request |
| Oral exam reconnect conflict | Check the browser attempt counter, the lease status and the original deadline; the exam keeps its original time limit |
| Clock warning after an update | The clock transaction succeeded; rerun the permitted regeneration, which does not repeat the clock tick |

The gateway logs request identifiers, safe stages, the revision and known service error codes. It avoids logging tokens, full exception bodies, document text and student records. DB_LOG_QUERIES and module diagnostic switches are off by default and are meant for short private debugging sessions. Metrics dashboards, alerting, an on-call rotation and formal recovery-time and recovery-point objectives are planned operational work.

## Backup, recovery and incidents

The operations runbooks cover PostgreSQL backup and restore, separate learning-database backup commands, protected main-database migrations and staging rollback. A complete backup includes every relevant store and its keys; a main-database dump alone cannot recover learning content or chatbot documents. Operators restore each backup in isolation and run reader checks before relying on it. Test restores stay disconnected from production services.

When a release fails, operators keep the previous immutable image, the release receipts and the private configuration baseline. Rolling back code does not drop new tables or overwrite current content with an old snapshot. The controller refuses to roll back over a third, unexpected image or an incompatible reader state. An image rollback does not reverse database migrations. For a suspected data exposure, operators revoke the affected access, preserve sanitized evidence, identify the affected services and follow the institution's notification process.

Sources: [.github/workflows/ci.yml](../../.github/workflows/ci.yml), [backend/Dockerfile](../../backend/Dockerfile), [frontend/vite.config.js](../../frontend/vite.config.js), [deploy/staging-cicd/README.md](../../deploy/staging-cicd/README.md), [deploy/staging-cicd/guarded_release.py](../../deploy/staging-cicd/guarded_release.py), [deploy/staging-cicd/backend_migrations.py](../../deploy/staging-cicd/backend_migrations.py), [docs/operations/BACKEND_STAGING_MIGRATIONS.md](BACKEND_STAGING_MIGRATIONS.md), [docs/security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md](../security/POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md), [backend/scripts/backupLearning.js](../../backend/scripts/backupLearning.js).

[Documentation index](../README.md)
