# HTTP API: authentication and contracts

## Gateway conventions

The gateway mounts the API at /api. Browser requests use a same-origin relative base. The HTTP endpoint inventory appendix lists every registered HTTP method and path. It includes the dynamically registered chatbot shared-document methods and the deprecated compatibility routes that always reject requests. Oral Exam real-time traffic uses a separate WebSocket protocol. EduFusion services such as EduPredict, LectureScribe, the Quiz Generator and the chatbot have their own internal paths. Only the gateway paths are public EduFusion endpoints.

Protected routes authenticate an httpOnly cookie. Production uses __Host-ef_session; non-secure development uses ef_session. Protected APIs do not use bearer tokens. Cookie-authenticated writes must include X-Requested-With. When an Origin header is present, it must be an accepted origin or match the same host. The global safe methods are GET, HEAD and OPTIONS. Google sign-in start and completion require the custom header even before a session exists. LectureScribe callbacks authenticate with a signed notice from the LectureScribe service, not with a user cookie.

Browser sessions end after 12 hours of inactivity. Persistent sessions use a seven-day sliding inactivity window. Both have a 30-day absolute cap. Sliding updates are throttled to five-minute intervals. The gateway resolves the active user and session on each HTTP request. Session cookies carry no account role. The bounded /auth/legacy-session exchange validates previously issued legacy tokens and creates a cookie. It does not restore bearer authentication on protected routes.

## Principal request contracts

| Operation | Accepted input and important constraint | Success semantics |
| --- | --- | --- |
| POST /auth/login | username, password, optional boolean remember | User object and cookie; no returned token |
| POST /auth/google/start | intent login/signup/link, optional safe returnTo | URL to navigate to; flow cookie |
| POST /auth/google/complete-signup | display_name, education_level, optional age_band/gender; verified pending Google identity | 201 learner; no academic records |
| POST /auth/signup/email and /auth/signup/verify | Email and lang, then a six-digit code bound to the signup cookie | Enabled PIN-signup verification flow |
| POST /auth/register-student | Verified email flow plus validated academic profile and PIN | 201 student and enrollment through the scoped registration function |
| POST /auth/change-credential | new_secret, current_secret unless Google verification is recent | Updates own PIN or password; revokes other sessions |
| GET or POST /student/prediction | Optional code_module and code_presentation query | GET may use the current-day cache; POST bypasses the cache, while EduPredict inference remains a GET |
| PUT /student/scenarios/{enrollment_id} | Scenario inputs and activity accepted by saveScenario validation | Saved isolated JSON and revision; no academic mutation |
| GET /student/scenarios/{enrollment_id}/prediction | Owned saved scenario | Hypothetical result; 409 for stale, invalid or conflicting evidence |
| POST /chatbot/chat | question at most 2,000 characters; optional session_id at most 100, mode and document_ids in signed-identity mode | Nonempty answer or typed failure; academic and general scopes kept separate |
| POST /lecture-scribe/jobs | youtube_url, clean boolean, language auto/ar/en | 200 compatible stored reuse or 202 accepted or shared work |
| GET /lecture-scribe/jobs/{jobId}/transcript | kind raw or cleaned | Plain UTF-8 text, optional Content-Language |
| POST /question-generator/generate | Multipart file (PDF/DOCX/TXT/PPTX, at most 4 MiB), num_mcq, num_tf, num_essay (0-10 each, at least one), optional difficulty easy/medium/hard, optional language auto/ar/en | Quiz Generator service JSON with questions text plus quiz (parsed practice items or null); 400 for unknown option values before any call to the Quiz Generator service, 413 over 4 MiB |
| POST /lecture-study/lectures | Validated YouTube source plus optional owned enrollment; Idempotency-Key | 200 ready replay or 202 preparation job |
| POST /oral-exam/sessions | language en/ar and source union; Idempotency-Key of 8-100 word or hyphen characters | 201 session; source is text, an owned transcript or a ready study lecture |

Signed-identity mode is the chatbot configuration CHATBOT_IDENTITY_MODE=rs256. In this mode the gateway sends the chatbot service a short-lived RS256-signed identity for the user.

Request bodies and success envelopes differ between modules, so the API has no uniform response format. The OpenAPI file lists every operation, the explicit request schemas and a source link for each route. Responses that EduFusion services return without a fixed schema appear there as free-form JSON.

## Quiz Generator options

The gateway accepts difficulty values easy, medium and hard, and language values auto, ar and en. Only these exact lowercase values pass. Any other value, including "HARD" or an empty string, returns 400 before any call to the Quiz Generator service. The gateway forwards accepted values unchanged. When a field is omitted, the gateway forwards nothing and the Quiz Generator service keeps its own default. The browser always sends the chosen difficulty and omits language when the choice is auto, which means the file's own language. Applying the selected level and language inside the Quiz Generator service is planned work.

A successful response keeps the service fields success, questions, filename and message. The gateway adds quiz, the questions parsed into the lecture-quiz shape (type, prompt, choices, answer_index, answer). quiz is null when the text does not match the expected layout or the requested counts; the page then shows the original text. The gateway request budget is 170 seconds and the browser waits 180 seconds. Service responses are bounded to 10 MiB.

## Limits and error handling

Global JSON parsing is capped at 128 KiB. Quiz generation accepts PDF, DOCX, TXT and PPTX files, limits each count to 0-10 and requires at least one question. Its gateway reads a small multipart allowance above the 4 MiB file bound. Oral Exam material extraction has its own supported formats, parser and ZIP limits and worker isolation; it does not share the quiz upload contract. Chatbot document upload in signed-identity mode uses application/octet-stream with a plain filename query and a 2 MiB raw body limit.

Common statuses are 400 invalid request, 401 absent or expired credentials, 403 role or CSRF (cross-site request forgery) rejection, 404 unknown or inaccessible owned resource, 409 incompatible state or evidence conflict, 413 size limit, 429 budget exhaustion and 502/503/504 service, dependency or timeout failures. Not every route uses every status. Some legacy dashboard handlers return 500. API clients should show the returned message and code and honor Retry-After where supplied, instead of treating every error as a sign-in problem.

Chatbot failures carry a string error, a code, retryability metadata and a request identifier. A gateway deadline covers authentication, persistence and chatbot service work. A chatbot service timeout does not end the user's session. /chatbot/health makes a nonmutating readiness request and reports real_ai_verified=false in signed-identity mode. /api/health reports process liveness; /api/ready checks the database and migration prerequisites. Neither check covers model correctness or the availability of every module.

## Idempotency and compatibility

Clock commands, learning queue requests, quiz attempts and Oral Exam preparation take explicit request keys. A network retry of the same operation reuses the same key; each key belongs to one payload. The student PUT /prediction-data/{enrollment_id} alias saves an isolated scenario. /scenarios/{enrollment_id}/actual always rejects requests. POST /auth/register-student is feature-gated and requires an unconsumed verified email flow.

Sources: [backend/src/app.js](../../backend/src/app.js), [backend/src/middleware/csrf.js](../../backend/src/middleware/csrf.js), [backend/src/lib/session.js](../../backend/src/lib/session.js), [backend/src/lib/legacySession.js](../../backend/src/lib/legacySession.js), [backend/src/routes/questionGenerator.js](../../backend/src/routes/questionGenerator.js), [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js), [backend/src/lib/chatbotIdentity.js](../../backend/src/lib/chatbotIdentity.js), [backend/src/routes/student.js](../../backend/src/routes/student.js), [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js), [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js), [frontend/src/services/api.js](../../frontend/src/services/api.js).

[Documentation index](../README.md)
