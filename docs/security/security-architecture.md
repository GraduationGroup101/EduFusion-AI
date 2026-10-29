# Security privacy and threat assessment

## Trust boundaries and safeguards

The principal boundaries are browser to gateway, gateway to main database, gateway/worker to learning database, gateway to external AI/identity providers, WebSocket to voice/model providers and release-controller to build/runtime infrastructure. Client-side route protection improves navigation; authorization still belongs to the gateway. Model output and uploaded source material remain untrusted.

Sessions store only token digests, enforce active accounts, idle/absolute expiry and explicit revocation. Cookie options are httpOnly, SameSite=Lax, path=/ and Secure in production by default. New sign-in revokes a carried old token to limit fixation. Credential comparison uses bcryptjs and explicit PIN provenance. Legacy values are conditionally upgraded so concurrent resets are not overwritten. Account status is disclosed after credential verification rather than through an unauthenticated account enumeration response.

Google uses state, nonce, PKCE, an httpOnly flow cookie and single-use stage transitions. Identities match stable provider subject, not email alone. The server validates configured domains and verified email where required. These mechanisms establish provider identity; they do not by themselves verify institutional enrollment entitlement or provide multi-factor authentication guarantees.

## Assessment matrix

ASVS 5.0 is used as a review reference by category; no requirement-level certification is claimed. Source inspection and offline tests are distinct from live configuration verification.

| Control category | Implementation and tests | Status and remaining risk |
| --- | --- | --- |
| Session management | session.js; authMigration and protectedAuthMigration tests | Implemented and offline-tested; live proxy/cookie settings unverified |
| Authentication | studentPin.js, auth.js, googleOAuth.js; googleAuth tests | Credential and OAuth controls; no formal institutional enrollment proof |
| CSRF and origins | csrf.js, corsOrigins.js; cors/auth tests | Cookie writes require custom header/origin; trusted-origin configuration must be reviewed |
| Authorization | requireRole and owner-scoped stores; platform, lecture, canonical chatbot tests | Negative cases covered; advisor capability remains narrower than historical claims |
| Data isolation | enrollment checks, owner keys, memberships, lease fencing | Application enforcement; cross-database keys are not SQL constraints |
| Upload processing | bounded multipart, signature checks, ZIP and worker limits; oralExamMaterial tests | No OCR; parser flaws and untrusted text remain risks |
| Rate limiting | PostgreSQL login/account counters and AI limiter | Login counter store is fail-open on outage; remaining credential checks still run |
| Provider credentials | server-side provider headers and signing file configuration; providerAuth tests | Secrets not sent to browser; rotation and provider retention unverified |
| Database connection | verified TLS by default, CA configuration; dbConnection tests | Live grants and TLS endpoints not queried in this audit |
| WebSocket | Origin validation, cookie hello, frame/rate limits, lease claims | Established default cookie socket does not continuously revalidate revocation |
| Logging and errors | safe account stages, request IDs, typed chatbot errors | Generic legacy logs need operational redaction review; no blanket PII-free claim |
| Backup and release | protected adapters and offline controller tests | Live key custody, recovery success and current deployment state unverified |

## Lightweight threat model

| Threat | Assets and boundary | Implemented mitigation | Residual concern |
| --- | --- | --- | --- |
| Forged cross-site write | Browser cookie to gateway | SameSite cookie, custom header, origin checks | Proxy/trusted origin configuration must remain accurate |
| Cross-owner read | Enrollments, lecture jobs, documents, reports | Authenticated ownership, namespaced keys, non-disclosing 404s | Future routes must preserve checks before shared-cache access |
| Stale process write | Oral turns and queued jobs | Rotating lease token and revision comparisons | Failure/recovery still depends on persistent store availability |
| Prompt injection | Documents/transcripts into model | Evidence-as-data instructions, bounded context, structured/citation validation | Model can still produce incorrect or manipulated meaning |
| Resource exhaustion | Upload parsers, sockets, model quota | Size/time/frame/traffic/count bounds and rate limits | Multi-instance budgeting and provider capacity need runtime measurement |
| Release substitution | Source archive to deployed image | Exact-SHA CI, archive validation, immutable provenance, ref recheck | Compromised trusted repository/CI or host remains outside these controls |
| Sensitive-data retention | Local persistence to providers/backups | Scope separation and deletion operations | Complete cross-provider retention and erasure policy not established |

## Public account and email controls

Learners use Google only and cannot acquire a password or unlink their sole identity. Per-owner and shared daily PostgreSQL budgets limit AI requests, lectures, oral exams and uploads; student/staff accounts skip these learner-specific daily limits. Student signup requires a browser-bound hashed six-digit code, ten-minute code expiry, five counted guesses and one-minute resend spacing. Email possession is not independent proof of institutional eligibility. Production mail uses configured SMTP; development without SMTP can print verification codes, so development logs are sensitive. The public Privacy Policy and Terms pages state project policy but do not establish audited compliance or provider retention behavior.

## Privacy and data protection

The system handles student identifiers, names, credential hashes, academic behavior, risk results, questions, documents, transcript text and oral-answer transcripts. Keep such data out of public documentation, screenshots and diagnostic samples. This report contains no student records or environment secret values. Main and learning database backups, canonical chatbot storage and provider-side retention must be considered together.

A student can delete supported personal artifacts and revoke sessions. That does not establish erasure from shared content, retained memberships, backups or external processors. No verified data residency agreement, consent policy, privacy impact assessment, retention approval or subject-rights workflow was found in the inspected implementation. GDPR, ISO 27001 and SOC 2 compliance are not claimed.

## Outstanding security questions

Confirm effective database privileges for the installed runtime; 017 grants only selected auth/credential rights when a named role exists and is not a universal least-privilege provisioning policy. Confirm same-origin TLS and forwarded Host behavior, canonical signing-key rotation, backup encryption/key custody, provider deletion guarantees and live websocket revocation expectations. These are documentation findings; no application security behavior was changed in this task.

Evidence: [backend/src/lib/session.js](../../backend/src/lib/session.js), [backend/src/lib/studentPin.js](../../backend/src/lib/studentPin.js), [backend/src/lib/googleOAuth.js](../../backend/src/lib/googleOAuth.js), [backend/src/middleware/csrf.js](../../backend/src/middleware/csrf.js), [backend/src/middleware/limits.js](../../backend/src/middleware/limits.js), [backend/src/lib/rateLimitStore.js](../../backend/src/lib/rateLimitStore.js), [backend/src/lib/providerAuth.js](../../backend/src/lib/providerAuth.js), [backend/src/oralExam/realtime.js](../../backend/src/oralExam/realtime.js), [backend/migrations/017_auth_runtime_compatibility.sql](../../backend/migrations/017_auth_runtime_compatibility.sql).

[Documentation index](../README.md)
