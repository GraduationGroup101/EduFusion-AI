# Security, privacy and threat assessment

## Trust boundaries and safeguards

The principal trust boundaries are:

- browser to gateway;
- gateway to the main database;
- gateway and worker to the learning database;
- gateway to the EduFusion services (EduPredict, LectureScribe, Quiz Generator and the university chatbot);
- gateway to third-party APIs (Google OAuth, ElevenLabs, OpenRouter, Groq and email delivery);
- WebSocket connection to the voice and model APIs;
- release controller to the build and runtime infrastructure.

Client-side route protection improves navigation, and the gateway performs every authorization decision. The gateway treats model output and uploaded source material as untrusted input.

Sessions store only token digests. They require an active account and enforce idle expiry, absolute expiry and explicit revocation. Session cookies are httpOnly, SameSite=Lax, path=/ and Secure in production by default. A new sign-in revokes any old token the browser still carries, which limits session fixation. Credential comparison uses bcryptjs and records how each student PIN was created. Legacy PIN values are upgraded with a conditional update, so a concurrent reset is never overwritten. The gateway discloses account status only after credential verification, so unauthenticated requests cannot enumerate accounts.

Google sign-in uses state, nonce, Proof Key for Code Exchange (PKCE), an httpOnly flow cookie and single-use stage transitions. The gateway matches identities by the stable Google subject identifier, not by email alone. It validates configured domains and requires a verified email where configured. Google sign-in establishes identity; it does not prove institutional enrollment and does not add multi-factor authentication.

## Assessment matrix

We organized this assessment by the categories of the Open Worldwide Application Security Project (OWASP) Application Security Verification Standard (ASVS) 5.0. The matrix maps each category to its implementation, tests and remaining risk; it is not a requirement-level certification.

| Control category | Implementation and tests | Remaining risk |
| --- | --- | --- |
| Session management | session.js; authMigration and protectedAuthMigration tests | Cookie behavior depends on correct reverse-proxy and Secure settings in each deployment |
| Authentication | studentPin.js, auth.js, googleOAuth.js; googleAuth tests | No multi-factor authentication; email or Google identity does not prove enrollment |
| Cross-site request forgery (CSRF) and origins | csrf.js, corsOrigins.js; cross-origin resource sharing (CORS) and auth tests | Cookie-authenticated writes require a custom header and a trusted origin; protection depends on an accurate trusted-origin list |
| Authorization | requireRole and owner-scoped stores; platform, lecture and chatbot tests | Negative cases are tested; advisor accounts have no dedicated advisor routes |
| Data isolation | Enrollment checks, owner keys, memberships and lease tokens | Enforced in application code; keys that span the two databases are not SQL foreign keys |
| Upload processing | Bounded multipart parsing, file-signature checks, ZIP and worker limits; oralExamMaterial tests | No optical character recognition (OCR); parser flaws and untrusted text remain risks |
| Rate limiting | PostgreSQL login and account counters and the AI request limiter | The login counter store fails open during a database outage; credential checks still run |
| Service credentials | Server-side service-key headers and a signing key file; providerAuth tests | Keys never reach the browser; key rotation is a manual operation |
| Database connection | Verified Transport Layer Security (TLS) by default and CA configuration; dbConnection tests | Effective grants depend on the database role used in each deployment |
| WebSocket | Origin validation, cookie hello message, frame and rate limits, lease claims | An open cookie-authenticated socket does not re-check session revocation during the connection |
| Logging and errors | Safe account stages, request IDs and typed chatbot errors | Some older log statements still need redaction review |
| Backup and release | Protected migration adapters and offline controller tests | Backup key custody and restore drills are operator responsibilities |

## Lightweight threat model

A lease is a short-lived rotating token that only one process or connection holds at a time; stale holders cannot write.

| Threat | Assets and boundary | Implemented mitigation | Residual concern |
| --- | --- | --- | --- |
| Forged cross-site write | Browser cookie to gateway | SameSite cookie, custom header and origin checks | Protection depends on accurate proxy and trusted-origin configuration |
| Cross-owner read | Enrollments, lecture jobs, documents and reports | Authenticated ownership, namespaced keys and non-disclosing 404 responses | Each new route needs its own ownership check before any shared-cache access |
| Stale process write | Oral exam turns and queued jobs | Rotating lease token and revision comparisons | Recovery depends on the availability of the persistent store |
| Prompt injection | Documents and transcripts sent to a model | Instructions that treat evidence as data, bounded context, structured-output and citation validation | A model can still produce incorrect or manipulated meaning |
| Resource exhaustion | Upload parsers, sockets and model quota | Size, time, frame, traffic and count bounds and rate limits | Budgets are per instance; capacity across several instances is not yet measured |
| Release substitution | Source archive to deployed image | Exact-SHA CI, archive validation, immutable provenance and ref recheck | A compromised repository, CI system or host is outside these controls |
| Sensitive-data retention | Local data, EduFusion services, third-party APIs and backups | Scope separation and deletion operations | No consolidated retention and erasure policy across all services yet |

## Public account and email controls

Learners sign in with Google only. They cannot add a password or unlink their only identity. Per-owner and shared daily PostgreSQL budgets limit AI requests, lectures, oral exams and uploads; student and staff accounts are exempt from these learner budgets. Student signup uses a six-digit code that is hashed and bound to the browser. The code expires after ten minutes, allows five counted guesses and can be resent once per minute. Production mail uses the configured Simple Mail Transfer Protocol (SMTP) server. In development without SMTP, the server can print verification codes to its log, so development logs are sensitive. The public Privacy Policy and Terms pages state the project's data practices.

## Privacy and data protection

The system handles student identifiers, names, credential hashes, academic behavior, risk results, questions, documents, transcript text and oral-answer transcripts. The team keeps such data out of public documentation, screenshots and diagnostic samples; this document contains no student records or secret values. Retention planning covers the main and learning database backups, chatbot service storage and the retention terms of third-party APIs together.

A student can delete supported personal artifacts and revoke sessions. Deletion does not remove the student's contribution to shared content, retained memberships, existing backups or data held by third-party APIs. EduFusion does not claim GDPR, ISO 27001 or SOC 2 compliance.

## Known security limitations and planned hardening

- **Database privileges.** Migration 017 grants selected auth and credential rights to the edufusion_backend_runtime role only when that role exists; it is not a full least-privilege policy. Plan: provision a dedicated runtime role with minimal grants in every environment.
- **Reverse proxy and TLS.** Secure cookies and origin checks rely on correct same-origin TLS termination and forwarded Host headers. Plan: add a deployment check that confirms these headers before each release.
- **Signing-key rotation.** The chatbot identity signing key is a static file. Plan: document and test a rotation procedure with overlapping keys.
- **Backup encryption and key custody.** Backup keys are held by the operator. Plan: store them in a managed secret store with recorded custody.
- **Third-party data deletion.** Deletion in EduFusion does not reach data already sent to third-party APIs. Plan: record each API's retention terms and adopt a retention policy, a privacy impact assessment and a data-subject request workflow.
- **WebSocket revocation.** An open oral exam socket keeps running after its session is revoked. Plan: re-check session validity on each lease renewal.

Sources: [backend/src/lib/session.js](../../backend/src/lib/session.js), [backend/src/lib/studentPin.js](../../backend/src/lib/studentPin.js), [backend/src/lib/googleOAuth.js](../../backend/src/lib/googleOAuth.js), [backend/src/middleware/csrf.js](../../backend/src/middleware/csrf.js), [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js), [backend/src/lib/rateLimitStore.js](../../backend/src/lib/rateLimitStore.js), [backend/src/lib/providerAuth.js](../../backend/src/lib/providerAuth.js), [backend/src/oralExam/realtime.js](../../backend/src/oralExam/realtime.js), [backend/migrations/017_auth_runtime_compatibility.sql](../../backend/migrations/017_auth_runtime_compatibility.sql).

[Documentation index](../README.md)
