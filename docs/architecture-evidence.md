# Architecture evidence notes — 15 November 2026

This is the review ledger for [current architecture](current-architecture.md), not live deployment certification. Only Markdown documentation changes are delivered. Existing code, environment examples, migrations, infrastructure, credentials, CI and services remain unchanged.

## Scope and method

Reviewed the current main branches of the platform, LectureScribe, active independent Quiz and EduPredict, and Chatbot's canonical default branch (no main branch in the reviewed inventory). Read actual provider transports, configuration validation, routes, persistence and deployment files. Checked open PRs including drafts using the repository pull-request inventory; PR descriptions alone were not treated as current code. Immutable source revisions are listed in the canonical document.

The original `GraduationGroup101/question-generator-ai` repository was not used as authority for today's Quiz service. Existing platform documentation PR #63 was recognized as a different, unmerged historical baseline.

## Cross-repository source contracts

### Chatbot

Pinned root: [bd50cf8](https://github.com/GraduationGroup101/EduFusion-Chatbot/tree/bd50cf8bcb29306bf375a19a980cbc3116b4c171).

- [settings.py](https://github.com/GraduationGroup101/EduFusion-Chatbot/blob/bd50cf8bcb29306bf375a19a980cbc3116b4c171/app/settings.py): remote `CHAT_API_URL/KEY/MODEL`, `EMBED_API_URL/KEY`, `EMBED_MODEL`, `EMBED_DIMENSIONS`, `EMBED_PROFILE_VERSION`, `EMBED_API_CONTRACT`, `OUTBOUND_ALLOWED_HOSTS`. The explicit `openrouter-symmetric` contract requires OpenRouter embeddings, `openai/text-embedding-3-small`, 1536 dimensions. Other task-aware contracts must not be silently reinterpreted.
- [providers.py](https://github.com/GraduationGroup101/EduFusion-Chatbot/blob/bd50cf8bcb29306bf375a19a980cbc3116b4c171/app/providers.py): actual hosted chat/embedding POSTs, contract-specific payloads and no implicit provider fallback.
- [beta_finance.py](https://github.com/GraduationGroup101/EduFusion-Chatbot/blob/bd50cf8bcb29306bf375a19a980cbc3116b4c171/app/beta_finance.py) and [beta_chatbot_profile.py](https://github.com/GraduationGroup101/EduFusion-Chatbot/blob/bd50cf8bcb29306bf375a19a980cbc3116b4c171/app/beta_chatbot_profile.py): fixed OpenRouter GPT-OSS/Groq-only route; `BETA_CHAT_API_KEY` falls back to existing `CHAT_API_KEY`, `BETA_EMBED_API_KEY` to `EMBED_API_KEY`.
- [api.py](https://github.com/GraduationGroup101/EduFusion-Chatbot/blob/bd50cf8bcb29306bf375a19a980cbc3116b4c171/app/api.py), [auth.py](https://github.com/GraduationGroup101/EduFusion-Chatbot/blob/bd50cf8bcb29306bf375a19a980cbc3116b4c171/app/auth.py): `/live`, `/ready`, `/api/chat/gateway`, `/api/lecture/answer`, document/conversation/shared-management routes, `/internal/individual-grant`; RS256 service JWT issuer/audience/workspace validation. Public key configuration uses `EDUFUSION_JWT_PUBLIC_KEY_FILE`, `EDUFUSION_JWT_ISSUER`, `EDUFUSION_JWT_AUDIENCE`.
- [storage.py](https://github.com/GraduationGroup101/EduFusion-Chatbot/blob/bd50cf8bcb29306bf375a19a980cbc3116b4c171/app/storage.py), [vectors.py](https://github.com/GraduationGroup101/EduFusion-Chatbot/blob/bd50cf8bcb29306bf375a19a980cbc3116b4c171/app/vectors.py): Mongo originals/text/metadata/grants/conversations versus scoped Qdrant vectors. Dedicated `edufusion_chatbot_*` naming; `MONGO_URI`, `MONGO_DB_NAME`, `QDRANT_URL`, `QDRANT_API_KEY`, `QDRANT_COLLECTION`.
- [Dockerfile.dokploy](https://github.com/GraduationGroup101/EduFusion-Chatbot/blob/bd50cf8bcb29306bf375a19a980cbc3116b4c171/Dockerfile.dokploy): Python 3.12, port 8000, one API worker. No open PRs at review.

### LectureScribe and Visual Notes

Pinned root: [2da2df9](https://github.com/GraduationGroup101/LectureScribe-AI/tree/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a).

- [openrouter_transcription.py](https://github.com/GraduationGroup101/LectureScribe-AI/blob/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a/openrouter_transcription.py): actual multipart `https://openrouter.ai/api/v1/audio/transcriptions`; `OPENROUTER_API_KEY`, `OPENROUTER_TRANSCRIPTION_MODEL` (source default `openai/whisper-large-v3`), chunk/timeout/response-format/attempt controls.
- [clean_with_Llama.py](https://github.com/GraduationGroup101/LectureScribe-AI/blob/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a/clean_with_Llama.py): OpenRouter chat completions formatter using `OPENROUTER_API_URL`, `OPENROUTER_MODEL` (default `openai/gpt-oss-120b`) and existing key; legacy Ollama implementation retained.
- [slide_understanding.py](https://github.com/GraduationGroup101/LectureScribe-AI/blob/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a/visual_notes/slide_understanding.py): hosted image/chat/schema vision using `OPENROUTER_VISION_MODEL`. A source model default is not proof of current provider availability.
- [Dokploy Dockerfile](https://github.com/GraduationGroup101/LectureScribe-AI/blob/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a/deploy/dokploy/Dockerfile), [staging_server.py](https://github.com/GraduationGroup101/LectureScribe-AI/blob/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a/staging_server.py), [MainCode_FasterWhisper.py](https://github.com/GraduationGroup101/LectureScribe-AI/blob/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a/MainCode_FasterWhisper.py): Staging image requires `WHISPER_BACKEND=openrouter`, `WHISPER_LOCAL_FALLBACK=false`, `OLLAMA_LOCAL_FALLBACK=false`; beta rethrows cloud errors. Local Faster-Whisper/Ollama paths remain legacy/development source. FFmpeg, OCR, Chromium/fonts and frame processing are local media dependencies, not generative LLM hosting.
- [api.py](https://github.com/GraduationGroup101/LectureScribe-AI/blob/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a/api.py), [beta_video.py](https://github.com/GraduationGroup101/LectureScribe-AI/blob/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a/beta_video.py): `/jobs`, status/transcripts, `/internal/beta/video/inspect` and operation/trial/readiness routes; `GATEWAY_KEYS` authenticate Gateway headers. Visual Notes has its own request/job/notes/assets/PDF API.
- [runtime_paths.py](https://github.com/GraduationGroup101/LectureScribe-AI/blob/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a/runtime_paths.py), [visual_notes/store.py](https://github.com/GraduationGroup101/LectureScribe-AI/blob/2da2df9fe7aa543ad9a7dae1dd123b6f56d3155a/visual_notes/store.py): `LECTURESCRIBE_DATA_DIR` roots job/cache/output artifacts on `/var/lib/lecturescribe`. Visual Notes metadata uses `VISUAL_NOTES_DATABASE_URL` or `DATABASE_URL`, with Staging supervisor SQLite-on-volume default when not supplied; canonical beta video operations separately use `PRIVATE_BETA_VIDEO_DATABASE_URL`.
- Staging image port 8000, one API worker, provider/visual/callback gates default off. Enabled Visual Notes readiness requires at least 1536 MiB; image configuration is not evidence current flags/resources are accepted.

Open PRs at review:

| PR | State and scope |
| --- | --- |
| [#62](https://github.com/GraduationGroup101/LectureScribe-AI/pull/62) | Draft; scratch/snapshot recovery, head `6e3bc1a4fe282a0b3eaf4ff21e65362f2b9e9399` |
| [#63](https://github.com/GraduationGroup101/LectureScribe-AI/pull/63) | Safe diagnostics, head `ab671523e7e19e5997dee583796df6a2a1b1c5a0` |
| [#64](https://github.com/GraduationGroup101/LectureScribe-AI/pull/64) | Study layout, merge conflicts at review; main still `source-language-v2`, proposed `study-layout-v3` |
| [#66](https://github.com/GraduationGroup101/LectureScribe-AI/pull/66) | Draft/stacked on `codex/private-beta-video-admission`; canonical-admission/anonymous-work transition |
| [#69](https://github.com/GraduationGroup101/LectureScribe-AI/pull/69) | Draft; paid corrective STT resubmission/redirect control, head `e8d97cf81eaa3944cc29dbd5c1d24582175ac161` |

### Active independent Quiz

Pinned root: [7ddfc1d](https://github.com/nezarYousef/question-generator-ai/tree/7ddfc1d967f8fab6f8b3638d14ff53808314942a).

- [core/model_provider.py](https://github.com/nezarYousef/question-generator-ai/blob/7ddfc1d967f8fab6f8b3638d14ff53808314942a/core/model_provider.py): `QUIZ_AI_PROVIDER`, `QUIZ_AI_URL`, `QUIZ_AI_MODEL`, `QUIZ_AI_API_KEY`; explicit `openai-compatible`, `openrouter` and retained `ollama` modes, disabled by default. OpenRouter mode enforces the official chat-completions URL, `:free` model and zero price caps. No local model is a pilot requirement.
- [api/api_main.py](https://github.com/nezarYousef/question-generator-ai/blob/7ddfc1d967f8fab6f8b3638d14ff53808314942a/api/api_main.py), [api/service_auth.py](https://github.com/nezarYousef/question-generator-ai/blob/7ddfc1d967f8fab6f8b3638d14ff53808314942a/api/service_auth.py): multipart `/generate`, health and canonical beta generation/lecture aliases with readiness; `QUESTION_GENERATOR_SERVICE_KEY` / `X-Service-Key`. Uploads are UUID temporary files deleted in `finally`; no quiz database is provided.
- [Dockerfile](https://github.com/nezarYousef/question-generator-ai/blob/7ddfc1d967f8fab6f8b3638d14ff53808314942a/Dockerfile), [Staging Compose](https://github.com/nezarYousef/question-generator-ai/blob/7ddfc1d967f8fab6f8b3638d14ff53808314942a/deploy/dokploy/quiz.staging.compose.yaml): Python 3.11, port 10000, one worker, private provider network and read-only root. No open PRs at review.

### EduPredict

Pinned root: [4a11cf3](https://github.com/nezarYousef/EduPredict/tree/4a11cf31924f03b97987e302d70666c27a9759a4).

- [predictor.py](https://github.com/nezarYousef/EduPredict/blob/4a11cf31924f03b97987e302d70666c27a9759a4/deliverable/api/predictor.py): loads bundled `temporal_lgbm_model_final.pkl` with joblib and calls `predict_proba`; [requirements](https://github.com/nezarYousef/EduPredict/blob/4a11cf31924f03b97987e302d70666c27a9759a4/deliverable/requirements.txt) pins LightGBM 4.3.0.
- [main.py](https://github.com/nezarYousef/EduPredict/blob/4a11cf31924f03b97987e302d70666c27a9759a4/deliverable/api/main.py), [write_policy.py](https://github.com/nezarYousef/EduPredict/blob/4a11cf31924f03b97987e302d70666c27a9759a4/deliverable/api/write_policy.py): health/model and readiness/database, prediction/batch, owned student and scenario APIs. PostgreSQL `DATABASE_URL`; writes default denied unless `EDUPREDICT_ALLOW_DATABASE_WRITES=true`. Scenario prediction is non-persistent.
- [service_auth.py](https://github.com/nezarYousef/EduPredict/blob/4a11cf31924f03b97987e302d70666c27a9759a4/deliverable/api/service_auth.py): `EDUPREDICT_SERVICE_KEY`, `X-Service-Key`, canonical role/student headers, separate admin key for admin operations.
- [deliverable/Dockerfile](https://github.com/nezarYousef/EduPredict/blob/4a11cf31924f03b97987e302d70666c27a9759a4/deliverable/Dockerfile): build context `deliverable/`, port 8000. No open PRs at review.

## Platform decisions, drafts and Staging evidence

- [PR #90](https://github.com/GraduationGroup101/EduFusion-AI/pull/90): merged restricted account-only Google onboarding; live redemption and Staging end-to-end acceptance deferred.
- [PR #91](https://github.com/GraduationGroup101/EduFusion-AI/pull/91): merged controlled-trial adapters and synthetic tests, not evidence of a complete paid deployment.
- [PR #93](https://github.com/GraduationGroup101/EduFusion-AI/pull/93): shared existing OpenRouter/ElevenLabs credential fallback, preserving direct Groq separation. Shared account credit also covers ordinary traffic.
- [PR #94](https://github.com/GraduationGroup101/EduFusion-AI/pull/94): isolated OVH PostgreSQL 18.6 rehearsal with synthetic data; live auxiliary stores/service logins and protected configuration approval remained pending. No live application flags, academic migration ledger or key settings changed in that rehearsal.
- [PR #95](https://github.com/GraduationGroup101/EduFusion-AI/pull/95): draft/open/unmerged at `b2571c08de2b95b86895eb4731ccf1420daa57c0`. Its body is older than parts of its code. [Migration 038](https://github.com/GraduationGroup101/EduFusion-AI/blob/b2571c08de2b95b86895eb4731ccf1420daa57c0/backend/migrations/038_beta_database_spend_admission.sql) already contains ticket/headroom/conditional-grant work; it does not seed actual campaign/headroom bindings. This is not a release candidate or verified live replacement.
- [policy.js](../backend/src/beta/policy.js) preserves the nine category quantities and seven days; [031_beta_campaign_spend.sql](../backend/migrations/031_beta_campaign_spend.sql) records default five-person/$50/$5 limits. Defaults are not live fund settings.
- [25 October acceptance](operations/BACKEND_STAGING_ACCEPTANCE_2026-10-25.md), [28 October Google diagnosis](operations/GOOGLE_SIGNUP_DIAGNOSIS_2026-10-28.md) and [12 November intake record](operations/STAGING_EARLY_ACCESS.md) remain dated evidence. Google was enabled in the October 28 probes, but a fresh real-user consent/signup was not accepted there.

## Validation scope

Documentation validation checks changed-file scope, local paths/fragments, cross-repository source paths, configuration names, Mermaid syntax and the original pilot quantities. Historical test counts and production observations remain attributed to their dates. No new application test run or paid AI quality result is implied by this documentation-only change.

Validation receipt: 36 Markdown-only files; 171 local links/fragments and 33 pinned cross-repository source paths checked with no missing targets; all three Mermaid diagrams parsed; nine exact pilot allowance rows checked against the original policy. Independent source/document review found one minor ordinary-versus-trial Quiz endpoint ambiguity, corrected and re-reviewed with no remaining blockers. No application test suite or paid provider call was run for this documentation-only change.
