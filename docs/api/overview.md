# HTTP API authentication and contracts

## Gateway conventions

The API is mounted at /api. Browser requests should use a same-origin relative base. The API appendix inventories every registered HTTP method/path, including dynamically registered chatbot shared-document methods and deprecated fail-closed compatibility routes. Oral real-time traffic is a separate WebSocket protocol. Providers have their own upstream paths; those are not automatically public EduFusion endpoints.

Current protected routes authenticate an httpOnly cookie. Production uses __Host-ef_session; non-secure development uses ef_session. There is no current bearer-token requirement for protected APIs. Cookie-authenticated writes must include X-Requested-With and an accepted origin or same host when Origin is present. Global safe methods are GET, HEAD and OPTIONS. Google start/completion require a custom header even before a session exists. Callback authentication for LectureScribe is a signed provider notice, not a user cookie.

Browser sessions idle out after 12 hours; persistent sessions have seven-day sliding inactivity and both have a 30-day absolute cap. Sliding updates are throttled to five-minute intervals. The active user and session are resolved on each HTTP request. Session cookies carry no account role. The bounded /auth/legacy-session exchange validates previously issued legacy tokens and creates a cookie; it does not restore bearer authentication to protected routes.

## Principal request contracts

| Operation | Accepted input and important constraint | Success semantics |
| --- | --- | --- |
| POST /auth/login | username, password, optional boolean remember | user object and cookie; no returned token |
| POST /auth/google/start | intent login/signup/link, optional safe returnTo | URL to navigate; flow cookie |
| POST /auth/google/complete-signup | display_name, education_level, optional age_band/gender; verified pending Google identity | 201 learner; no academic records |
| POST /auth/signup/email and /auth/signup/verify | Email/lang, then six-digit code bound to signup cookie | Enabled PIN-signup verification flow |
| POST /auth/register-student | Verified email flow plus validated academic profile and PIN | 201 student/enrollment through scoped registration function |
| POST /auth/change-credential | new_secret, current_secret unless recent Google verification | Updates own PIN/password; revokes other sessions |
| GET or POST /student/prediction | Optional code_module and code_presentation query | GET may use current-day cache; POST bypasses cache but upstream inference remains GET |
| PUT /student/scenarios/{enrollment_id} | Scenario inputs/activity accepted by saveScenario validation | Saved isolated JSON and revision; no academic mutation |
| GET /student/scenarios/{enrollment_id}/prediction | Owned saved scenario | Hypothetical result; 409 for stale, invalid or conflicting evidence |
| POST /chatbot/chat | question at most 2000 characters; optional session_id at most 100, mode and document_ids in canonical mode | Nonempty answer or typed failure; academic and general scopes separated |
| POST /lecture-scribe/jobs | youtube_url, clean boolean, language auto/ar/en | 200 compatible stored reuse or 202 accepted/shared work |
| GET /lecture-scribe/jobs/{jobId}/transcript | kind raw or cleaned | Plain UTF-8 text, optional Content-Language |
| POST /question-generator/generate | Multipart file, num_mcq, num_tf, num_essay | Provider JSON result; upload 4 MiB maximum |
| POST /lecture-study/lectures | Validated YouTube source plus optional owned enrollment; Idempotency-Key | 200 ready replay or 202 preparation job |
| POST /oral-exam/sessions | language en/ar and source union; Idempotency-Key 8–100 word/hyphen characters | 201 session; source is text, owned transcript or ready study lecture |

Request bodies and success envelopes vary between modules. The OpenAPI file provides the complete operation inventory, selected explicit schemas and evidence links, with intentionally unconstrained provider JSON where a stable full response contract is not verified. It must not be used to infer a uniform response DTO. Existing api-contracts.md and oral-exam.md contain additional maintained details; executable validators take precedence when they disagree.

## Limits and error handling

Global JSON parsing is capped at 128 KiB. Quiz generation accepts PDF, DOCX, TXT and PPTX files, limits each count to 0–10 and requires at least one question. Its gateway reads a small multipart allowance above the 4 MiB file bound. Oral material extraction has its own supported formats, parser/ZIP limits and worker isolation; do not apply the quiz upload contract to it. Canonical chatbot document upload uses application/octet-stream with a plain filename query and a 2 MiB raw body limit.

Common statuses include 400 invalid request, 401 absent/expired credentials, 403 role/CSRF rejection, 404 unknown or inaccessible owned resource, 409 incompatible state or evidence conflict, 413 size limit, 429 budget exhaustion and 502/503/504 provider, dependency or timeout failures. Not every route uses every status. Some legacy dashboard handlers return 500. Preserve message/code details and Retry-After where supplied rather than mapping all errors to a sign-in problem.

Chatbot failures have string error, code and retryability metadata with a request identifier. A gateway deadline covers authentication, persistence and provider work; a provider timeout does not mean the account should be discarded. /chatbot/health makes a nonmutating readiness request and reports real_ai_verified=false in canonical mode. /api/health is process liveness; /api/ready checks database and migration prerequisites. Neither proves model correctness or availability of every module.

## Idempotency and compatibility

Clock commands, learning queue requests, quiz attempts and oral preparation have explicit request keys where implemented. Reuse the same key for a network retry of the same operation; do not use one key for different payloads. The student /prediction-data/{enrollment_id} PUT alias saves an isolated scenario. /scenarios/{enrollment_id}/actual is deliberately rejected. POST /auth/register-student is feature-gated and requires an unconsumed verified email flow; it is no longer a permanently closed compatibility route. These are API behavior, not absent implementations to silently omit.

Evidence: [backend/src/app.js](../../backend/src/app.js), [backend/src/middleware/csrf.js](../../backend/src/middleware/csrf.js), [backend/src/lib/session.js](../../backend/src/lib/session.js), [backend/src/lib/legacySession.js](../../backend/src/lib/legacySession.js), [backend/src/routes/questionGenerator.js](../../backend/src/routes/questionGenerator.js), [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js), [backend/src/routes/student.js](../../backend/src/routes/student.js), [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js), [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js).

[Documentation index](../README.md)
