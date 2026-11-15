# Current architecture and pilot status

**Canonical documentation — reviewed 15 November 2026.** This document governs current architecture descriptions. It does not authorize a deployment, enable a feature or certify live readiness. [Implementation follow-up for Codex](architecture-follow-up.md) lists the separate code changes still needed.

## Evidence and status rules

| Label | Meaning |
| --- | --- |
| Implemented | Present in the reviewed canonical source revision; not proof it is running |
| Verified Staging | A dated acceptance record or operator observation, limited to that recorded scope |
| Owner decision | Current deployment intent supplied for this documentation update |
| Pending | Unmerged, incomplete, not deployed or not verified for the intended use |
| Historical | Preserved design, incident or earlier hosting evidence; not a current prerequisite |

The owner decision is **hosted API inference with existing server-side credentials and independently deployed AI services on the existing infrastructure**. OpenRouter serves supported LLM, transcription, embedding and vision operations; ElevenLabs serves Oral Exam STT/TTS; existing Groq integrations remain where applicable. There is **no intended local Ollama deployment or locally hosted generative LLM for OVH Staging or the Early Access pilot**. A model name such as Qwen or GPT-OSS does not establish where it runs: source transport and deployment configuration do.

This is not a claim that local paths were removed. In particular, the main-branch Study engine still calls Ollama. It requires a hosted-API migration before meeting this decision.

## Canonical source inventory

Source was checked at these immutable revisions. The original `GraduationGroup101/question-generator-ai` repository and historical README examples are not the active Quiz deployment authority.

| Component | Canonical repository and reviewed revision |
| --- | --- |
| React, Express, Study engine, release controller | [GraduationGroup101/EduFusion-AI — 2e0ab1a](https://github.com/GraduationGroup101/EduFusion-AI/tree/2e0ab1a45fe6e90858c16327286620cd8deec1c2) (`main`) |
| Chatbot | [GraduationGroup101/EduFusion-Chatbot — bd50cf8](https://github.com/GraduationGroup101/EduFusion-Chatbot/tree/bd50cf8bcb29306bf375a19a980cbc3116b4c171) (canonical default `codex/security-review-4ec4289`; no `main` branch in the reviewed inventory) |
| LectureScribe and Visual Notes | [GraduationGroup101/LectureScribe-AI — 2da2df9](https://github.com/GraduationGroup101/LectureScribe-AI/tree/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a) (`main`) |
| Active independent Quiz service | [nezarYousef/question-generator-ai — 7ddfc1d](https://github.com/nezarYousef/question-generator-ai/tree/7ddfc1d967f8fab6f8b3638d14ff53808314942a) (`main`) |
| Prediction service | [nezarYousef/EduPredict — 4a11cf3](https://github.com/nezarYousef/EduPredict/tree/4a11cf31924f03b97987e302d70666c27a9759a4) (`main`) |

Relevant open PRs are proposals, even when parts of their branch history already appear on main. [PR #95](https://github.com/GraduationGroup101/EduFusion-AI/pull/95) is the spending replacement under development, not the base of this documentation branch. Older open platform PRs #67–83 describe earlier beta phases/readiness work; their open status alone does not prove those features absent from current main. The existing [documentation PR #63](https://github.com/GraduationGroup101/EduFusion-AI/pull/63) is also an unmerged historical baseline and is not silently treated as current architecture.

## Component relationships

```mermaid
flowchart TD
    Browser["React frontend"] --> Edge["OVH Traefik and nginx: same HTTPS origin"]
    Edge --> Gateway["Express Backend Gateway: /api and Oral WebSocket"]
    Gateway --> Academic[("PostgreSQL: identity, academics, gateway, pilot accounting")]
    Gateway --> Chatbot["Independent Chatbot service"]
    Chatbot --> Mongo[("MongoDB: originals, chunks, conversations")]
    Chatbot --> Qdrant[("Qdrant: scoped vectors")]
    Gateway --> Lecture["Independent LectureScribe and Visual Notes"]
    Lecture --> Artifacts[("Persistent video and note artifacts")]
    Gateway --> Quiz["Independent Quiz service"]
    Gateway --> Predict["Independent EduPredict: LightGBM"]
    Predict --> Academic
    Gateway --> Learning[("Separate Learning PostgreSQL")]
    Learning --> Worker["Study worker and Python engine"]
    Worker --> Gap["Current main: Ollama adapter; hosted API migration pending"]
    Gateway --> Router["OpenRouter: Oral Exam model"]
    Gateway --> Voice["ElevenLabs: Oral STT and TTS"]
    Gateway --> Groq["Groq: retained direct code paths"]
    Chatbot --> Hosted["Configured hosted model and embedding APIs"]
    Lecture --> Hosted
    Quiz --> Hosted
```

The diagram describes source boundaries and the intended OVH arrangement; arrows are not a live-availability assertion. The worker's Ollama box is an implementation gap, not an instruction to install it.

### React Frontend and Express Backend Gateway

React/Vite supplies public pages, account setup, role-specific dashboards and tool interfaces. The browser uses the same-origin `/api` gateway; the Visual Notes reader and its allowed assets are proxied through an authenticated gateway prefix. Provider credentials, service authentication and database access belong on servers.

Express validates accounts, ownership, roles, uploads, timeouts and provider responses. HTTP and Oral Exam WebSockets share the long-lived backend and the same session identity. `/api/health` is liveness; `/api/ready` checks database/migration readiness. A healthy endpoint does not prove AI quality, spending admission, provider credit or microphone behavior. Source: [app.js](../backend/src/app.js), [frontend nginx](../frontend/nginx.conf), [gateway contracts](api-contracts.md).

## Identity, registration and Admin approval

Ordinary authentication uses random server-side sessions with only token hashes in PostgreSQL, an httpOnly production `__Host-ef_session` cookie, per-request active-account checks, revocation and same-origin write protection. Protected browser APIs do not accept bearer tokens. Short-lived RS256 JWTs used **between Gateway and Chatbot** are a separate service identity mechanism.

Google uses server-side Authorization Code flow with PKCE, state and nonce. Identities match Google's `sub`; existing accounts are not automatically linked by an unverified email. The callback is `${APP_ORIGIN}/api/auth/google/callback`. Sources: [session/Google design](security/AUTH_SESSIONS_AND_GOOGLE.md), [authGoogle.js](../backend/src/routes/authGoogle.js), [chatbotIdentity.js](../backend/src/lib/chatbotIdentity.js).

| Account | Creation/sign-in and access |
| --- | --- |
| Institutional student | `students` identity, student ID/PIN or linked Google; own enrollments, academic evidence, prediction and study tools |
| Staff | `app_users` with authorized role; administration is enforced by each route, not inferred from being signed in |
| Public learner | `app_users.role='learner'` plus `learner_profiles`; Google-only, no student row, enrollment or institutional academic access |
| Early Access account-only learner | Approved application and separately authorized Google onboarding; restricted account session, no paid tool entitlement |
| Early Access trial participant | Separate participant/allowance and spending admission; seven-day trial scope, still no institutional/Admin access |

The generic Google signup path is implemented behind `GOOGLE_SIGNUP_ENABLED` and invitation policy; this is not an instruction to open unrestricted pilot enrollment. Optional institutional signup has its own `PIN_SIGNUP_ENABLED`, SMTP email-code verification and profile completion flow.

The pilot workflow is public application → Admin review/reserved seat → separate account-setup authorization → one-time 72-hour setup link → explicit Google authentication matching the approved verified email → restricted account. Approval alone does not send mail or authorize spending. A later trial enrollment is separately gated. The account-only flow creates no allowance, reservation or Financial Witness claim. The current main trial path still calls historical signed-spending gates; replacing those is pending. See [account onboarding](operations/EARLY_ACCESS_ACCOUNT_ONBOARDING.md), [earlyAccessTrial.js](../backend/src/beta/earlyAccessTrial.js) and [follow-up](architecture-follow-up.md#postgresql-spending-admission).

## AI capabilities and integration boundaries

| Tool | Implemented behavior and service boundary | Provider/status distinction |
| --- | --- | --- |
| LectureScribe | Canonical YouTube jobs, original/formatted transcript, owned saves, callback reconciliation and gateway PostgreSQL transcript cache | Independent LectureScribe; Staging Docker configuration selects cloud OpenRouter transcription/formatting and disables local Whisper/Ollama fallbacks. Legacy implementations remain in source. |
| Visual Notes | LectureScribe analyses video/slides, produces source-linked notes, images and PDF; Gateway proxies owned requests and reader | Hosted vision/transcription configuration belongs to LectureScribe. Durable artifacts remain on its volume; not gateway static assets. |
| Quiz Generator | PDF/DOCX/TXT/PPTX extraction, requested MCQ/true-false/essay counts, difficulty/language, normalized practice view | Active `nezarYousef/question-generator-ai`; authenticated service boundary. Its current OpenRouter adapter enforces explicit `:free` models and zero price caps; do not promise unrestricted paid model selection. |
| Academic Chatbot | General university/shared knowledge, owner-scoped private documents and conversations; Gateway signs canonical personal/admin identities | Independent Chatbot owns retrieval and storage. Current beta generation is OpenRouter GPT-OSS routed to Groq; that differs from calling the Groq API directly. Embedding endpoint/model/dimensions must match its adapter and Qdrant profile. |
| Academic record assistant | Gateway interprets authorized academic records and cached predictions; unrelated general questions still go to Chatbot | Existing direct Groq path with `GROQ_API_KEY`; public learners cannot use institutional record access. |
| Transcript chat/practice | Grounded chat and quiz over an owned cached transcript | In `CHATBOT_IDENTITY_MODE=rs256`, chat uses Chatbot `/api/lecture/answer` and ordinary quizzes use independent Quiz `/generate` and trial quizzes use `/internal/beta/generate/lecture` with a bound producer permit; otherwise the retained Groq adapter is used. |
| Oral Exam | Text/file/owned-transcript/Study sources, ten-minute sessions, private turns, assessment, reconnect and persisted results | Gateway calls OpenRouter for examiner/generation and ElevenLabs for STT/TTS. Existing direct Groq use elsewhere does not change this model boundary. |
| EduPredict | Academic-risk inference and scenarios over engineered institutional activity/assessment features | Independent **LightGBM** model/service. It is not generative inference, not an OpenRouter LLM and not available as institutional prediction to public learners. |
| Lecture Study | Separate library, durable PostgreSQL jobs, Python retrieval, summaries, cited chat, quizzes/attempts and read-only academic recommendations | Main still uses Ollama `/api/chat` and local Qwen defaults. Hosted migration is pending. Optional local E5 CPU embeddings are a separate implementation detail; `LECTURE_STUDY_EMBEDDINGS=false` selects lexical retrieval, not hosted generation. |

Local source references: [LectureScribe gateway](../backend/src/routes/lectureScribe.js), [Visual Notes gateway](../backend/src/routes/lectureVisual.js), [lecture tools provider switch](../backend/src/lectureTools/index.js), [academic assistant](../backend/src/academicAssistant/index.js), [Oral model descriptors](../backend/src/oralExam/modelProvider.js), [Oral voice](../backend/src/oralExam/voice.js), [Study engine](../services/lecture-study/engine.py). Cross-repository evidence is pinned in the source inventory and expanded in the [evidence notes](architecture-evidence.md).

## Configuration and secret ownership

Names below are source contracts, not secret values or a new environment file. Preserve existing credentials through the existing protected deployment process. Historical URLs/defaults in [backend/.env.example](../backend/.env.example) are not verified runtime values.

| Server/owner | Configuration references |
| --- | --- |
| Gateway identity | `DATABASE_URL`, `DB_SSL`, `DB_SSL_CA`, `APP_ORIGIN`, `FRONTEND_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`; signup/invitation flags are separate policy gates |
| Gateway → services | `CHATBOT_API_URL`, `CHATBOT_IDENTITY_MODE`, `CHATBOT_SIGNING_KEY_FILE`, `CHATBOT_JWT_ISSUER`, `CHATBOT_JWT_AUDIENCE`; `QUESTION_GENERATOR_API_URL`, `QUESTION_GENERATOR_SERVICE_KEY`; `LECTURESCRIBE_API_URL`, `LECTURESCRIBE_GATEWAY_KEY`, `LECTURESCRIBE_CALLBACK_URL`; `EDUPREDICT_API_URL`, provider authentication in [providerAuth.js](../backend/src/lib/providerAuth.js) |
| Gateway Oral Exam | `ORAL_EXAM_ENABLED`, `ORAL_EXAM_API_KEY` (OpenRouter), optional `ORAL_EXAM_API_BASE_URL`, `ORAL_EXAM_MODEL`, `ORAL_EXAM_PROVIDER_SORT`; `ELEVENLABS_API_KEY`, `ELEVENLABS_EN_VOICE_ID`, `ELEVENLABS_AR_VOICE_ID` |
| Gateway trial credential reuse | `BETA_ORAL_EXAM_API_KEY` may fall back to existing `ORAL_EXAM_API_KEY`; `BETA_ELEVENLABS_API_KEY` to `ELEVENLABS_API_KEY`. Direct Groq has a separate credential policy; do not treat its beta key as interchangeable with OpenRouter. See [credentials.js](../backend/src/beta/spend/credentials.js). |
| Retained Gateway Groq | `GROQ_API_KEY`, optional `GROQ_MODEL`; academic assistant and non-identity transcript-tool path |
| Learning store/worker | `LEARNING_DATABASE_URL`, `LEARNING_DB_SSL`, `LEARNING_DB_SSL_CA`, `LECTURE_STUDY_ENABLED`, `LECTURE_STUDY_PYTHON`, `LECTURE_STUDY_EMBEDDINGS`; current `LECTURE_STUDY_OLLAMA_URL`, `LECTURE_STUDY_MODEL`, GPU options are legacy implementation references awaiting migration |
| Independent services | Their own server-side model/embedding/vision credentials and service-auth secrets; consult the pinned evidence rather than reusing the Gateway variable names by assumption |

OpenRouter's OpenAI-compatible chat-completions transport does not make all endpoints interchangeable. Transcription, embeddings, vision, structured-output support, dimensions, model pricing and bounded retries must match the consuming adapter. Do not point an Ollama URL at OpenRouter and declare migration complete. Do not copy keys into browser builds, docs, logs or PR descriptions.

## Storage and ownership

| Store | Owner and persisted data |
| --- | --- |
| Academic/gateway PostgreSQL | Institutional students, enrollments, activity/assessments and predictions; gateway sessions/Google identities, learner profiles, transcript cache and entitlements, scenarios/audits, oral sessions/turns, applications, trial quotas, operations and spending records |
| Separate Learning PostgreSQL | `study_*` lectures/chunks/vectors, memberships, queue/checkpoints, private messages, quizzes/attempts, usage and worker heartbeat. Separate URL, migrations and backup/restore; not an alias for the academic database. |
| Chatbot MongoDB | Original upload bytes, metadata, extracted text/chunks, publication/lineage, grants and conversations; personal and shared/admin scopes enforced by service identity |
| Chatbot Qdrant | Scoped vectors/identifiers/profile; original files and source text belong in MongoDB. A Qdrant-only backup cannot recover the knowledge base. |
| LectureScribe persistent volume | Provider job state/callback outbox, downloaded/processed video/audio and Visual Notes artifacts, reader images/PDFs; exact retained directories governed by the service manifest. Visual Notes metadata has its own configured database or Staging SQLite-on-volume default; canonical beta video-operation records use a separate provider PostgreSQL URL. |
| Quiz service | Request extraction/generation and temporary upload handling; gateway/beta saved results do not imply a shared Quiz database |
| Frontend | Built assets and public videos; no provider credentials or authoritative user data |
| Historical Witness journal | Retained liability/audit evidence of the superseded design. Preserve it if present; documentation does not authorize deletion or reinterpret old reservations. |

Study memberships and gateway entitlements determine access even when a transcript/preparation is reused. Shared computation never grants another learner's conversation or attempt history. Transcript caches in PostgreSQL are separate from LectureScribe's on-disk artifacts. See [knowledge storage/backup record](operations/CHATBOT_KNOWLEDGE_STORAGE.md), [Study ownership](lecture-study-integration.md), [pilot store package](../deploy/staging-cicd/PILOT_DATA_PLANE.md).

Scenario storage/evaluation is separate from official evidence. Current source also has an explicit, confirmed `Save as Actual` transaction with revision/evidence checks and an audit before-image; older claims that no such route exists are obsolete. Its deployment requires appropriate protected grants; a source route is not proof those grants are live.

## OVH topology and guarded release

The deployment decision retains the existing OVH VPS, Docker Swarm/Dokploy workloads, PostgreSQL, MongoDB, Qdrant and guarded controller. The frontend serves `/api` and the Oral WebSocket through nginx/Traefik on one HTTPS origin. Chatbot's application and Mongo/Qdrant are managed through its existing Compose target; storage networks/ports stay private. This is not a request for a new hosting platform, GPU service or local LLM.

The controller has six existing target identities: Backend, Frontend, LectureScribe, Chatbot, independent Quiz and EduPredict. Only canonical main/default revisions with successful **push-event CI for the exact SHA** are eligible. The root-owned controller uses a global release lock, immutable image provenance and reviewed configuration baselines. Native Dokploy Auto Deploy stays disabled. The disabled `policy.review.json` is a review template, not the installed live policy.

The protected Backend adapter requires approved migration digests, verified encrypted PostgreSQL backup, isolated restore/rehearsal and prior-reader checks before atomic migration/promotion. LectureScribe uses its drain/cold-volume-snapshot/reader-compatibility adapter. Chatbot promotion preserves Mongo/Qdrant and verifies storage compatibility. Failed attempts and rollback receipts remain evidence; review and recovery do not bypass the gates. See [controller operations](../deploy/staging-cicd/README.md), [migration operations](operations/BACKEND_STAGING_MIGRATIONS.md) and [frontend delivery](../frontend/DEPLOYMENT.md).

### What is actually verified

This update reviewed source and recorded evidence; it did not inspect live secret values, deploy, migrate, enable a pilot, run paid inference or certify the present VPS state.

| Recorded evidence | What it establishes and its limit |
| --- | --- |
| [25 October Backend acceptance](operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md) | Exact accepted Backend/Frontend images, guarded migrations, cookie/session/role checks and preserved data. At that date Google signup was unconfigured/disabled. It does not establish today's Google readiness or latest migration ledger. |
| [28 October Google diagnosis](operations/GOOGLE_SIGNUP_DIAGNOSIS_2026-10-28.md) | Dated OAuth/signup investigation; evaluate its scope before claiming general public registration ready. |
| [12 November Early Access discovery record](operations/STAGING_EARLY_ACCESS.md) | Public discovery returned disabled with no campaigns on that date; not a live query on 15 November. |
| Main merged pilot-store preparation (PR #94) | Package/source for isolated Learning/provider stores and checks exists. A merged preparation package is not proof live DDL, TLS credentials, heartbeat, inference or spending were accepted. |
| [Draft PR #95](https://github.com/GraduationGroup101/EduFusion-AI/pull/95) | PostgreSQL spending replacement is under development, unmerged and not fully deployed. Draft code/tests cannot certify operational readiness. |

A release status requires the actual accepted source/image receipts, configuration baseline, database ledgers/privileges, owned Google flow, provider readiness and reconciled spending evidence. Preserve the difference between a healthy deployment and an authorized paid pilot.

## Early Access pilot contract

**Owner decision:** 5 approved learners for 7 days, $50 overall budget, and a $5 spending ceiling per learner, using existing credentials and infrastructure with Admin-controlled approvals and Google onboarding. The $50 envelope is not permission to exceed an individual's $5 ceiling. Allowances are trial totals, not daily resets.

These are the **nine original categories and exact quantities** from [policy.js](../backend/src/beta/policy.js) and the preserved [controlled-trial record](operations/EARLY_ACCESS_CONTROLLED_TRIAL.md):

| Category | Original allowance per learner |
| --- | --- |
| `lecture_source` | 1 video, up to 3,600 seconds |
| `visual_source` | 1 video, up to 900 seconds |
| `general_message` | 15 |
| `document_ingest` | 1 |
| `document_message` | 6 |
| `lecture_message` | 6 |
| `lecture_quiz` | 1, up to 10 questions |
| `document_generation` | 2, up to 10 questions each |
| `oral_session` | 1, up to 600 seconds |

Transcript and Study chat share `lecture_message`; their quizzes share `lecture_quiz`. Optional Study preparation uses the owned `lecture_source` without granting another video. Document upload and owned-transcript import share `document_ingest`. Reopening saved results or deterministic grading does not mint new AI allowance. These categories are distinct from the ordinary public-learner daily rate limits.

### Financial Witness history and replacement

The historical design required independent signatures, a Financial Witness journal and bound producer permits. Its code, contracts, reviews and receipts remain intact for audit. Main still contains those checks, including the trial activation/producer paths and fail-closed worker gates. **Do not disable them as a documentation workaround.**

The current owner decision removes independent financial signatures and the Financial Witness requirement from the intended pilot. **PostgreSQL spending admission is being implemented in Draft PR #95 and is not yet fully merged or deployed.** It must retain campaign/participant/fund binding, original allowances, $5/$50 limits, admission before paid side effects, duplicate protection, uncertain-outcome handling and reconciliation using the existing infrastructure.

At reviewed draft head `b2571c08de2b95b86895eb4731ccf1420daa57c0`, the replacement includes work beyond the PR's original description. Neither that description nor this document is a claim all producers, pricing/headroom, roles and live activation are complete. A new canonical review and guarded release are still required; this documentation PR neither modifies nor rebases #95.

The old Witness and local-engine instructions in [controlled trial](operations/EARLY_ACCESS_CONTROLLED_TRIAL.md), [pilot data plane](../deploy/staging-cicd/PILOT_DATA_PLANE.md) and [Witness README](../financial-witness/README.md) are retained as historical/transition evidence. They are not current pilot prerequisites. Use [the follow-up note](architecture-follow-up.md) to finish the code migration, then update verified deployment evidence after acceptance.
