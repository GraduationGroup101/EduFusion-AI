# Architecture decisions

We recorded the main architecture decisions as Architecture Decision Records (ADRs). Each record states the decision, its status at the documented baseline and its main consequence.

## ADR-001: Same-origin server sessions

Status: implemented. A random cookie token identifies a revocable session stored in the database. The database stores only the token's SHA-256 digest. This design lets the server revoke sessions and keeps the credential out of reach of browser JavaScript. It requires the frontend and API to share one origin through a proxy, secure cookies in production and an available session table. A bounded legacy-token exchange exists only to migrate earlier sessions.

## ADR-002: Separate hypothetical academic state

Status: implemented. What-if scenarios live in `edufusion_student_scenarios`, with revision and evidence checks. Actual academic evidence stays in the academic tables, and the actual prediction comes from a read-only GET request to EduPredict. A scenario-application table remains in the schema from an earlier design. The gateway rejects every student request to apply a scenario to actual records with HTTP 403.

## ADR-003: Durable content with scoped entitlements

Status: implemented. Users who request the same video, language and mode share one stored transcript. Access still depends on a saved-job row under the user's own owner key (the user's entitlement). Sharing avoids repeated transcription and keeps the text available when LectureScribe is unreachable. The gateway checks the entitlement before it returns a stored transcript; administrators can inspect all saved transcripts.

## ADR-004: Separate learning persistence and worker

Status: implemented; deployment is optional. Lecture Study jobs and content use a separately configured PostgreSQL database. A Node worker claims each job under a time-limited lease and delegates model processing to Python over JSON lines (JSONL). The gateway checks main-database identities at its boundary, and no foreign key crosses the two databases.

## ADR-005: Fence oral connections with database leases

Status: implemented. Each browser connection attempt carries its own capability, and the session row holds a rotating lease token. A delayed connection with an old token cannot overwrite newer exam progress. The expiry stored when the exam starts stays fixed across resumes. Hosting must forward WebSocket upgrades and keep the Node process running.

## ADR-006: Guard staging promotion by source provenance

Status: implemented as a release controller. The polling controller promotes a commit only after its push-event continuous integration (CI) run has passed for that exact SHA. It builds an immutable candidate image, checks the reference again and verifies health before accepting the release. Database and storage changes need their own compatibility adapters, because rolling back the image does not roll back data.

Sources: [backend/src/lib/session.js](../../../backend/src/lib/session.js), [backend/src/routes/student.js](../../../backend/src/routes/student.js), [backend/src/lectureLibrary/index.js](../../../backend/src/lectureLibrary/index.js), [backend/src/lectureStudy/store.js](../../../backend/src/lectureStudy/store.js), [backend/src/oralExam/realtime.js](../../../backend/src/oralExam/realtime.js), [deploy/staging-cicd/guarded_release.py](../../../deploy/staging-cicd/guarded_release.py).

[Documentation index](../../README.md)
