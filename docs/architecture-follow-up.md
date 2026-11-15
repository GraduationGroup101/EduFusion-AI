# Implementation follow-up for Codex

**Separate implementation work; no code or configuration is changed by this documentation PR.** Read [the canonical architecture](current-architecture.md) first. Preserve existing credentials, infrastructure, historical evidence, the exact nine allowances, five approved learners/seven days/$50 overall/$5 per learner, Admin approvals and Google onboarding. Do not modify or rebase Draft PR #95 as part of documentation maintenance.

## Lecture Study hosted API migration

**Main implementation gap:** [engine.py](../services/lecture-study/engine.py) constructs an Ollama request with `format`, `options`, `num_ctx`, `num_predict`, GPU controls and `stream:false`, posts to `LECTURE_STUDY_OLLAMA_URL + /api/chat`, then reads `message.content`. [backend/.env.example](../backend/.env.example) still defaults to local Ollama and `qwen2.5:7b-instruct`. Neither file is edited here.

The current OVH Staging/Early Access decision requires a hosted API adapter using existing server credentials. At reviewed [PR #95 head b2571c0](https://github.com/GraduationGroup101/EduFusion-AI/tree/b2571c08de2b95b86895eb4731ccf1420daa57c0), Study work toward fixed OpenRouter GPT-OSS/Groq routing and a non-generating model check exists. That is draft implementation, not merged behavior or accepted deployment.

A separate implementation review must:

1. Complete/review the hosted request/response adapter and strict schema support; preserve Arabic/English behavior, source-only answers, checked citations, transcript-tail coverage and exact quiz counts.
2. Preserve queue leases, fencing, checkpoints, ownership, admission before each paid action, idempotency and uncertain-outcome handling. Retries and worker restart must not bypass spending or duplicate paid work.
3. Define the effective existing credential/model/routing contract and safe startup diagnostics. Remove Ollama-specific production prerequisites from the environment example only alongside the reviewed code migration; do not silently fall back to local generation.
4. Decide and document retrieval separately: main's E5 CPU embeddings versus explicit lexical mode. `LECTURE_STUDY_EMBEDDINGS=false` does not change generation. Hosted embeddings require a reviewed compatible adapter/model/dimensions and migration/reindex policy; an arbitrary OpenRouter endpoint is not automatically compatible.
5. Verify mocked contracts and real isolated Learning PostgreSQL behavior, then obtain guarded deployment acceptance for the actual worker revision, private TLS credentials, heartbeat, stored artifacts and bounded provider behavior. Any paid evaluation needs its own operational authorization.

Do not solve this gap by installing local Ollama/Qwen on Staging, pointing a hosted service at laptop localhost, or replacing the API base URL without adapting its protocol.

## PostgreSQL spending admission

The intended pilot no longer requires independent financial signatures or a Financial Witness. **Draft PR #95 is implementing the PostgreSQL replacement and is not yet fully merged or deployed.** Main still calls Witness-based admission/activation and producer paths; do not bypass those guards while the replacement is incomplete.

Review the latest immutable draft, not just its original PR body: the reviewed head already includes ticket consumption, headroom checks and conditional grants that postdate that description. Confirm the completed design covers:

- Participant/application/verified Google identity, campaign and fund-epoch binding; five learners/seven days and the original nine category quantities and sharing rules.
- Atomic reservation before paid effects, $5 participant and $50 fund ceilings, current Finance Monitor state, emergency pause, immutable shared-credit/headroom observations and explicit pricing limits.
- Single-use producer consumption across Chatbot, Quiz, LectureScribe/Visual Notes, Study and Oral Exam; duplicate/timeout/retry/restart handling, durable result reconciliation and recovery from unknown outcomes.
- Restricted runtime/operator/monitor credentials and functions, protected migration compatibility and default-off activation, without replacing existing accounts or credentials.
- Shared OpenRouter/ElevenLabs usage by ordinary and pilot traffic, delayed charges and in-flight exposure. A $50 account/key limit does not reserve $50 exclusively for this pilot.
- Historical journal/liability continuity and a reviewed retirement/retention procedure; do not delete old Witness records or recreate reservations.

Finish and independently review the implementation, then use the existing exact-SHA guarded rollout, backup/isolated restore, reviewed migration digests, producer revisions and live acceptance evidence. Documentation alone cannot certify fund settings, provider balance, completion or readiness.

## Independent-service contracts and release gaps

| Area | Follow-up and acceptance evidence |
| --- | --- |
| LectureScribe paid audio | [Open PR #69](https://github.com/GraduationGroup101/LectureScribe-AI/pull/69) stops higher-level corrective paid resubmission and redirects. Current beta HTTP retry limits do not prove exactly one transcription request per part. Complete review before claiming that property. |
| LectureScribe artifacts | Preserve the cold-snapshot/drain barrier and scratch separation. [Open draft #62](https://github.com/GraduationGroup101/LectureScribe-AI/pull/62) is recovery work, not accepted deployment. Preserve failed receipts and verify full artifact recovery. |
| LectureScribe formatting | [Open #64](https://github.com/GraduationGroup101/LectureScribe-AI/pull/64) proposes `study-layout-v3`; main remains `source-language-v2`. Review cache/version reuse before promising new layout for stored transcripts. |
| LectureScribe admission | [Open draft #66](https://github.com/GraduationGroup101/LectureScribe-AI/pull/66) is stacked admission/anonymous-work handling; inspect its base and overlap before treating it as an independent deployable change. |
| Chatbot embeddings | Preserve endpoint task semantics, model, configured dimensions, Qdrant collection/profile and lineage. Verify the selected hosted API contract and pricing; no blanket claim that changing a URL migrates it to OpenRouter. |
| Quiz model policy | The active service's OpenRouter adapter currently permits explicit `:free` models/zero price caps. A paid model or different provider policy needs separate code/configuration review and quota/cost acceptance; do not infer support from generic API compatibility. |
| Pilot stores | PR #94 rehearsed auxiliary provisioning on isolated PostgreSQL with synthetic data. Verify actual Learning/provider databases, TLS/SCRAM, restricted logins/grants, backups and worker connectivity before claiming live readiness. |
| Authentication | Verify Admin approval, one-time Google redemption and separate trial enrollment on the accepted Staging revision. October Google diagnostics and synthetic onboarding tests do not establish a completed live pilot flow. |
| Source defaults | Backend example comments/Render URLs and optional frontend split-provider variables remain legacy compatibility references. Update them only in a separately scoped configuration/code change; preserve same-origin cookie/API/WebSocket routing. |

## Acceptance record to add after implementation

Record immutable source/image revisions, guarded receipts, migration ledgers and effective privileges, dated OAuth/onboarding outcome, owned-result isolation, provider model/embedding/voice contracts, quota/spend reconciliation and known limits. Include no credentials or user content. Keep previous historical records intact and update the canonical document's **Verified Staging** section only with evidence actually obtained.
