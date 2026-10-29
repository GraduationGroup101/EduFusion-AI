# Architecture decisions reconstructed from code

These records explain decisions visible in the implementation. They are reconstructed descriptions, not evidence of a historic team approval meeting.

## ADR 001 Same origin server sessions

Status: implemented. A random browser cookie token resolves to a revocable database session. The database stores its SHA-256 digest. This enables server-side revocation and avoids exposing the current credential to JavaScript. It requires a same-origin frontend/API proxy, secure production cookies and session-table availability. The bounded legacy-token exchange exists only to migrate earlier sessions.

## ADR 002 Separate hypothetical academic state

Status: implemented. Scenarios live in edufusion_student_scenarios, with revision/evidence checks. Actual evidence remains in academic tables and actual inference uses a read-only upstream GET. A legacy scenario-application table remains in the schema, but current student-facing apply requests fail closed. Schema presence must not be interpreted as active permission.

## ADR 003 Durable content with scoped entitlements

Status: implemented. Transcripts may be shared for compatible video/language/mode requests, while saved-job rows and owner keys govern access. This reduces redundant work and preserves text after provider loss. Entitlement and cache reuse checks must remain coupled.

## ADR 004 Separate learning persistence and worker

Status: implemented and optional. Learning jobs and content use a separately configured PostgreSQL database. A Node worker leases work and delegates model processing over JSONL to Python. Main-database identities are checked at the gateway boundary; no cross-database foreign key is assumed.

## ADR 005 Fence oral connections with database leases

Status: implemented. Browser capability attempts and rotating lease tokens prevent a delayed connection from overwriting newer progression. The original stored expiry remains authoritative across resumes. Operational hosting must preserve WebSocket upgrades and permit a continuing process.

## ADR 006 Guard staging promotion by source provenance

Status: controller implemented; deployment installation is separate evidence. A polling controller requires successful push-event CI for the selected SHA, builds an immutable candidate, revalidates the ref and verifies health before accepting it. Database and storage compatibility require explicit adapters; image rollback alone is insufficient.

Evidence: [backend/src/lib/session.js](../../../backend/src/lib/session.js), [backend/src/routes/student.js](../../../backend/src/routes/student.js), [backend/src/lectureLibrary/index.js](../../../backend/src/lectureLibrary/index.js), [backend/src/oralExam/realtime.js](../../../backend/src/oralExam/realtime.js), [deploy/staging-cicd/guarded_release.py](../../../deploy/staging-cicd/guarded_release.py).

[Documentation index](../../README.md)
