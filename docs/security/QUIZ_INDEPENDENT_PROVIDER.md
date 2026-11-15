# Independent Quiz provider — 2026-10-09

> **Historical 9 October Render verification.** The active independent repository remains [nezarYousef/question-generator-ai](https://github.com/nezarYousef/question-generator-ai); the endpoint and release-hold statements below are dated observations. The current decision retains existing OVH/guarded infrastructure. Use [current architecture](../current-architecture.md) and [pinned provider evidence](../architecture-evidence.md#active-independent-quiz) for source contracts and pending work.

Intended Quiz repository: https://github.com/nezarYousef/question-generator-ai

Intended endpoint: https://edufusion-quiz-generator.onrender.com

The user separately authorized creation and deployment of this new independent Quiz service.
That authorization does not permit merging/deploying EduFusion #38 or changing existing production.
The original Quiz organization repository and PR #1 remain untouched.

## Completed live contract verification

The new Render API generated real Arabic and English MCQ, True/False and Essay questions through
OpenRouter `nvidia/nemotron-3-super-120b-a12b:free`. Both language fixtures requested 2/2/1 and
received exact counts and the existing `{success, questions, filename, message}` response.
Default 5/2/2 counts passed. TXT, DOCX, PPTX and PDF generated real quizzes.
Health 200; missing/wrong service keys 401; authenticated invalid format 400;
oversized upload 413; malformed PDF 422. Render logs show upload cleanup.

An isolated local instance of the actual PR #38 gateway authenticated a synthetic JWT, parsed
multipart data, generated real provider headers and called the live Render/OpenRouter service.
It returned 200 with one question of each type; anonymous access returned 401.
Only database identity lookup was replaced by a synthetic active student; no production user,
database or traffic was used. An overlapping probe first received the intentional capacity 429;
the serialized retry passed. This is live provider integration, not a production rollout rehearsal.

## Later coordinated release

This PR updates the two Quiz URL fallbacks and `backend/.env.example` to the intended endpoint.
An existing environment override still takes precedence. Before a separately authorized release:

1. Set backend `QUESTION_GENERATOR_API_URL=https://edufusion-quiz-generator.onrender.com`.
2. Securely copy the new Quiz server's `QUESTION_GENERATOR_SERVICE_KEY` into the matching backend
   server-only variable. No key is included in Git, this report or the frontend.
3. Recheck health, free-model quota and real generation, including the gateway's 170-second timeout.
4. Retain all remaining Phase 0/1 coordinated-release gates; do not merge/deploy this PR now.

The existing Oral Exam `ORAL_EXAM_API_KEY` was verified as OpenRouter and copied in memory into
the new Quiz `QUIZ_AI_API_KEY`. Oral Exam and `GROQ_API_KEY` were not modified. Explicit `:free`
model selection plus zero prompt/completion price caps prevent paid-model fallback. Key/account
credit limits were not increased, and real verification reported zero daily monetary usage.
Free-provider quotas/capacity and Render free-service cold starts remain operational constraints.

Quiz authentication uses `X-Service-Key`; browsers continue using EduFusion user authentication.
The provider retains per-type clamping to 0–10 even though the gateway accepts larger integers.
Legacy `.doc`/`.ppt` remain unsupported by the provider (existing behavior); use `.docx`/`.pptx`.

No production configuration, PostgreSQL migration, LectureScribe, EduPredict, Chatbot or Oral Exam
source was changed. The targeted backend regression suite uses disposable in-memory PGlite fixtures.
