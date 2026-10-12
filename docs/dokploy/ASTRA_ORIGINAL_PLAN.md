# EduFusion Refactor and Dokploy Migration Plan

Audit date: 2026-10-08. Status: AUDIT + PLAN ONLY. No code, branches, PRs, infrastructure, DNS, environment variables or databases were changed. The report and verification artifacts are outside the repository.

Architecture decision update (2026-10-09): the eventual primary is PostgreSQL 18 inside Dokploy on the same EduFusion VPS, with private networking, persistent storage, controlled migrations and mandatory encrypted off-server backups. This planning update supersedes the earlier external-managed-primary recommendation. No migration or infrastructure change was performed. Backup and restore remain UNVERIFIED pending the authorized operator procedure.

Priority legend: **MUST = MUST FIX BEFORE NEW FEATURES**; **SOON = SHOULD FIX SOON**; **LATER = CAN WAIT**. Recommendations are proposed work, not implemented changes.

## 1. Executive Summary

Retain React, Express, PostgreSQL, Python providers, working ownership checks, durable lecture transcripts and Oral Exam's grounding/reconnect/grade safeguards. EduFusion needs stronger trust boundaries and delivery discipline, not a wholesale rewrite.

The immediate findings are:

1. **CRITICAL / MUST:** students can apply hypothetical scenarios to real academic records through `POST /api/student/scenarios/:enrollment_id/actual`. Two application records exist in production. Disable this capability during approved implementation and preserve its historical evidence; do not automatically reverse or delete records.
2. **HIGH / MUST:** the deployed EduPredict source has unauthenticated student prediction/scenario endpoints; its prediction GET also persists results. The service is configured publicly. Audit HTTP probes received 403, so current ingress exploitability was not established; that does not replace application authorization.
3. **HIGH / MUST:** chatbot history conversion can forward earlier academic answers to the separate university chatbot on a later general question.
4. **HIGH / MUST:** authentication is split: 28,798 students, one app user, zero populated student/app-user links, 28,794 legacy-format PINs and four bcrypt-format PINs. Reuse the existing `students.user_id` relationship for additive unification.
5. **HIGH / MUST:** Render reports that the free PostgreSQL instance expires **2026-10-28**. It allows all IPv4 sources and has no HA/replica. No verified restore rehearsal was available.
6. **HIGH / MUST:** fresh migrations do not reproduce the live academic schema; startup migrations currently run with application deployment.
7. **HIGH / MUST:** expensive operations lack consistent admission controls, particularly Oral Exam extraction and opening preparation.

Recommended target: one modular Express API/realtime application, separate durable workers, privately connected existing Python providers, static React frontend, PostgreSQL 18 inside Dokploy on the same VPS with private networking, persistent storage and encrypted off-server backups, and private object storage. Preserve the chatbot's MongoDB/Qdrant stores for initial migration. Reuse Lecture Scribe's existing visual study-document engine.

The plan includes all 30 requested sections. The companion [database evidence appendix](EDUFUSION_DATABASE_EVIDENCE.md) contains the live column, nullability, default, PK/FK/check and index inventory. Together they form the deliverable. The audit is not a production-readiness certification.

## 2. Current Architecture

### Evidence baseline

| Component | Revision / evidence | Qualification |
|---|---|---|
| Local EduFusion | `6f42486edfdab3437b30e4e7e823b538ceeeb71e` | Clean checkout; local tests/build apply here |
| Production EduFusion | `8475d0e4f98f52bd5f5ce71d2f1c8cf9651a15e4` | Render/Vercel deployment metadata; Vercel health reports same SHA |
| EduPredict | `384c2f68ca5dee882a00d5cdcc2095e6459edab4` | Render live deployment and corresponding API source |
| LectureScribe-AI | `c27fa929fc07e268564e1f412828b7da26a29763` | Source snapshot; live deployment not verified |
| question-generator-ai | `4a78150f752a2d9f93d6892dc204326693bc18a8` | Source snapshot; live deployment not verified |
| Final-Iug-Chat-Bot | `49f1abdbf7f28abb954ac91d7601645ee6ba865c` | Source snapshot; live deployment not verified |

Production EduFusion is eight commits ahead of the local checkout. Changes include Oral Exam initial-question preparation/recovery/provider routing and frontend landing assets. Relevant changed backend paths were inspected through GitHub without changing the checkout.

Source references: [EduFusion production tree](https://github.com/GraduationGroup101/EduFusion-AI/tree/8475d0e4f98f52bd5f5ce71d2f1c8cf9651a15e4), [deployed EduPredict API](https://github.com/nezarYousef/EduPredict/tree/384c2f68ca5dee882a00d5cdcc2095e6459edab4/deliverable/api), [Lecture Scribe](https://github.com/GraduationGroup101/LectureScribe-AI/tree/c27fa929fc07e268564e1f412828b7da26a29763), [Quiz provider](https://github.com/GraduationGroup101/question-generator-ai/tree/4a78150f752a2d9f93d6892dc204326693bc18a8), [Chatbot](https://github.com/BasemDaqarem/Final-Iug-Chat-Bot/tree/49f1abdbf7f28abb954ac91d7601645ee6ba865c).

React/Vite calls an Express gateway, which accesses PostgreSQL and specialized providers. Frontend configuration can select different gateways for normal APIs, Oral Exam, chat and lecture tools. Vercel and Render both host gateway deployments. The long-lived Node entrypoint attaches WebSockets.

| Subsystem | What is good | Debt, fragile areas, security/scalability/coupling | Direction |
|---|---|---|---|
| Frontend | Lazy routes, layout/status/error components, protected-route tests, central axios client | Multiple API overrides; oversized pages; real features in Placeholders.jsx; ambiguous cached identity during outages | KEEP React, SOON feature boundaries |
| Gateway | Validation, bounded upstream responses, parameterized SQL | Routes mix HTTP/SQL/providers; repeated URL defaults; inconsistent errors/logs | SOON targeted separation |
| Authentication | bcrypt, secret validation, app-user status/role reloaded | Dual credentials, localStorage JWT, logout no revocation, no reset, student always active | MUST |
| Authorization | Owner-scoped queries and foreign-resource 404s in important paths | owner_key lacks FK; admin/advisor equivalent; provider bypasses | MUST |
| Lecture library | HMAC callbacks, durable transcripts, reconciliation, ownership checks | Provider retention dependency; request-derived callback fallback; global transcript identity | KEEP + harden |
| Lecture tools | Grounded in saved transcripts; reuse without transcription | Separate lexical retrieval/Groq calls; transcript-window limitations | SOON shared contracts |
| Optional lecture-study | Separate DB, leases/retries/idempotency, usage ledger, Python tests | Third lecture representation; deployment unverified; 384-dimensional array retrieval | KEEP jobs; SOON integration |
| Lecture provider | Existing Dockerfile, ffmpeg, nonroot image, transcription controls | Single-process registry/file persistence; external worker assumptions; provider access boundary | MUST operational hardening |
| Visual notes | Schema, alignment, diagram specification/review, Chrome PDF exporter | Separate team identity/store; CDN rendering assets; Chrome missing from inspected Render image | Reuse, SOON integrate |
| Quiz provider | FastAPI, temp cleanup, IP rate limit, question count bounds | Windows OCR paths, potentially costly full PDF rasterization, no gateway auth, contract drift | MUST boundaries; SOON structure |
| Oral Exam | Grounded schemas/private rubrics, deterministic core grading, durable turns, fenced reconnect | Large realtime orchestration; process-local preparation/quota coordination; uneven cost admission | Preserve core; extract carefully |
| EduPredict | Model and equivalence/contract tests, input/store modules | Public unauthed student paths, GET writes, broad academic access, stale gateway fallback URL | MUST |
| Chatbot | Mature retrieval pipeline, RBAC modules, Mongo/Qdrant, reranking/tests | Separate identity/admin surface; gateway guest integration; fallback scope requirements | KEEP engine; SOON adapter |
| Jobs/cron | PostgreSQL queue and cleanup/sync scripts already exist | Latest maintenance runs skipped; complete worker inventory unavailable | MUST before migration |
| Operations | Oral diagnostics, some request IDs, health/readiness | Raw errors, incomplete metrics/alerts, no verified restore exercise | MUST minimum; SOON dashboards |

Oral material ingestion is limited to 4 MB, 200 PDF pages, 300 slides, 90,000 characters and a 25-second worker deadline. It deliberately rejects images/macros and checks signatures/archive bounds. Quiz extraction supports a wider format set and defaults to 20 MB; different product limits are acceptable, but contracts must be explicit.

Oral Exam uses OpenRouter and ElevenLabs. Lecture tools/academic assistant use Groq. Optional lecture-study uses Ollama and its own embeddings. Chatbot source uses Mongo main/uploaded/runtime databases and Qdrant with 1024-dimensional Jina embeddings, unlike lecture-study's 384-dimensional vectors.

Lecture Scribe visual notes already has `vn_requests`, `vn_lectures`, `vn_assets`, `vn_workers`; code supports PostgreSQL (documents describe Neon) or SQLite. Live location is unknown. Gateway lecture flow is YouTube-job oriented; private binary lecture upload is not a verified existing end-to-end capability. Oral document and quiz uploads are separate flows.

## 3. Current Infrastructure

The user confirmed read-only inspection of Render **My Workspace**, `tea-d8f8krvavr4c73a1kqpg`.

| Resource | Observed configuration | Concern |
|---|---|---|
| Render gateway | `srv-d998b91o3t8c73f1mtr0`; Oregon/free, one instance, backend root, manual deploy; npm install; npm run migrate && npm start | Schema mutation at startup; empty healthCheckPath |
| Render static frontend | `srv-d998dagk1i2s73dqt2jg`; frontend/dist; auto deploy | Extra surface; canonical use unverified |
| Render EduPredict | `srv-d8fdf6mk1jcs73e3e69g`; Oregon/free; Python API, auto deploy | Empty healthCheckPath; public web service |
| Render Postgres | `dpg-datc2n6k1f9s73fmi6c0-a`; PostgreSQL 18.6, about 28 MB | Free expiry Oct 28, IPv4 allow-all, no HA/replica/pooler |
| Vercel frontend | edufusion-frontend, Vite, Node 24, production READY | edufusion.tech and www aliases |
| Vercel backend | edufusion-backend, Express, Node 24, production READY | Duplicate gateway execution environment |
| Lecture/quiz/chat | Source repositories found; absent from confirmed Render workspace | Live config, revision, volumes and backups unknown |

EduPredict's observed URL is `https://edupredict-api-isex.onrender.com`; gateway fallback refers to `edupredict-api-6ob5.onrender.com`. Exact deployed environment values were not decrypted, so actual gateway routing must be confirmed before cutover.

DNS observation: apex A records 216.198.79.1 and 64.29.17.1; www CNAME to a Vercel DNS name; TTL 14,400 seconds. api.edufusion.tech returned NXDOMAIN. Confirm authoritative zone, AAAA/CAA and all unrelated MX/TXT records before any eventual change.

Vercel gateway health returned 200 and the production SHA. Render gateway health/readiness and EduPredict health returned 403 from this audit environment. This does not prove outage or a deliberate access-control boundary. No prediction endpoint was exercised because even GET can write.

Unverified: Dokploy host/version/capacity, all provider runtime configs, current backup retention/restorability, live learning/visual-notes/Mongo/Qdrant catalogs and alert delivery. These are explicit migration gates.

## 4. Database Audit

Live main database: **24 public tables and one view**. The appendix enumerates columns, PK/FK/checks and indexes. All inspected public relations are owned by edufusion_db_user; no RLS policies were observed. The owning role has broad table privileges. Runtime credential equality was not verified, but current startup migration execution needs DDL authority.

Academic relationships: students → enrollments → course_presentations; assessments/vle_sites belong to courses; student_assessments/student_vle_events reference enrollment and assessment/site; predictions belong to enrollment/day. Preserve these source records.

Existing students.user_id is nullable, unique, references app_users with ON DELETE SET NULL, and is unused. Oral sessions combine owner_key with exactly one student/app-user reference and enforce owner consistency; turns have session FK/unique sequencing. Chat, clock and lecture tables largely use string owner_key. Transcript entitlement comes through job/library association rather than a direct owner column. demo_enrollments is an unconstrained table with 150 rows, not a view.

Schema drift against `001_core.sql`:

| Area | Live vs bootstrap | Action |
|---|---|---|
| IDs | Many live PK/FKs are BIGINT vs fresh integer/serial | Preserve IDs; align referencing types additively |
| Time | Academic timestamps lack timezone; new gateway tables use timestamptz | Establish provenance before conversion |
| Identity | students.user_id relationship absent from bootstrap | Baseline reconciliation |
| Nullability | Live student name/PIN permit null; bootstrap differs | Validate data before constraints |
| Clock | Extra is_running/speed_minutes_per_day and bounds | Preserve semantics |
| VLE | week_from/week_to exist live | Keep source fields |
| Predictions | Live source/default, threshold NOT NULL, enrollment/day unique and risk-level check; probability bounds differ | Reconcile without overwriting outputs |
| Assessment evidence | Live enrollment/assessment unique and cascade behavior differ | Preserve; test deletion/write permissions |
| Other objects | admin_actions, chat_sessions, system_settings, demo_enrollments, prediction_base_view not fully bootstrapped | Explicit baseline, no silent drops |

CREATE TABLE IF NOT EXISTS does not reconcile existing definitions. Filename ledger/advisory transaction lock are useful, but checksums are absent. Two 007 and two 012 filenames are distinct ledger entries; preserve applied names/content. Thirteen applied entries were observed. Capture exact expected manifest during implementation; do not infer correctness solely from numeric prefixes.

All inspected constraints were validated. Aggregate checks found zero scenario-owner/enrollment mismatches, zero assessment/VLE course mismatches and zero out-of-range prediction probabilities. These are partial checks, not a backup-integrity certification.

JSONB is justified for versioned scenario/model/provider/exam evidence. Keep it; extract stable fields only when relational constraints or queries need them. Do not use JSONB as the sole ownership or quota ledger boundary. Avoid blanket GIN indexing.

Duplicate index pairs exist for student_assessments enrollment/submission date and student_vle_events enrollment/date; prediction indexes overlap. Review plans and constraint dependencies before removal. Possible missing FK-support indexes include course references, student_assessments.id_assessment and legacy chat/admin ownership. Measure rather than indexing every column.

## 5. Authentication & Identity Audit

App-user username lookup precedes numeric student lookup. App users have bcrypt, role and is_active; students have PIN credentials and are returned active. Legacy PIN compatibility/conditional upgrade has deliberate protections; preserve these until a measured migration replaces them.

Credential format counts: 28,794 legacy, four bcrypt, zero null PINs. No secret values were exposed; legacy classification alone does not certify each underlying encoding. No numeric username collision exists currently, but dual lookup remains fragile.

Public registration inserts students/enrollments from client input. Uniqueness prevents claiming an existing ID, but does not prove institutional enrollment entitlement. Personal signup must create an account/workspace; linking protected academic records requires an authorized workflow.

JWT lifetime is 24 hours. HTTP middleware reloads role/status, which is good. Logout does not revoke tokens; frontend primarily clears localStorage. No session registry, refresh rotation or password-reset workflow was found. Explicit issuer/audience/algorithm verification is absent. Add through a compatibility rollout, not during DNS/database cutover.

MUST: canonical identity, account disablement for students, revocation/reset/invitation, protected enrollment linkage and brute-force controls. SOON: consistent session UI and removal of obsolete credential paths after adoption. LATER: institution SSO; privileged/admin MFA should precede broad administrative rollout.

## 6. Security Findings

| ID | Severity / priority | Evidence and risk | Acceptance requirement |
|---|---|---|---|
| SEC-01 | CRITICAL / MUST | student.js actual route + scenarioActual.js update real grades/activity/predictions; two live application rows | Deny capability; source-data invariance tests; reviewed historical reconciliation |
| SEC-02 | HIGH / MUST | Deployed EduPredict main.py lacks auth on student/scenario/generic predict paths; GET writes | Private ingress + service auth + scope; anonymous/foreign access denied; no GET side effects |
| SEC-03 | HIGH / MUST | chatbot.js toGuestHistory forwards content without academic provenance filter | Mixed-scope history tests; academic/private content excluded from guest provider |
| SEC-04 | HIGH / MUST | Legacy credentials, student status absent, logout no revocation | Disable/reset/logout invalidates sessions; onboarding migration |
| SEC-05 | HIGH / MUST | Registration writes academic identity/enrollment | Personal signup cannot invent source records |
| SEC-06 | HIGH / MUST | materialLimiter unused on oral extraction; preparation costs insufficiently limited | Per-user/global admission, durable reservations and bounded workers |
| SEC-07 | HIGH / MUST | DB IPv4 allow-all, owning role, expiring free service | Restricted access, separate runtime/migrator, verified recovery |
| SEC-08 | HIGH / MUST | Vercel shared preview/production env entries for DB/auth/providers | Isolated preview data/secrets; no production writes from preview |
| SEC-09 | HIGH / MUST | Quiz source no gateway auth; lecture jobs/transcripts use capability IDs | Provider isolation/service auth; private document ownership checked |
| SEC-10 | HIGH / MUST | admin/advisor share broad clocks/batch/cross-student routes | Explicit permissions and course assignment scope |
| SEC-11 | MEDIUM / SOON | localStorage JWT; no issuer/audience/algorithm pinning | Secure session transition, CSRF controls, safe rendering/CSP |
| SEC-12 | MEDIUM / MUST before cutover | Callback URL can derive from request host | Canonical URL, HMAC/timestamp/event replay controls, destination validation |
| SEC-13 | MEDIUM / MUST before scale | Process-local limits/model coordination and unauthenticated WS slot consumption | Shared admission when replicated; per-owner/IP concurrency |
| SEC-14 | MEDIUM / SOON | Quiz OCR portability/resource limits and raw errors | Bounded Linux parser worker; sanitized contract |
| SEC-15 | MEDIUM / SOON | Raw DB/provider errors in logs/responses | Redaction and allowlisted error codes; sentinel privacy tests |
| SEC-16 | MEDIUM / SOON | Localhost CORS allowed in prod; proxy hop trust topology-sensitive | Exact production origins and verified ingress trust |
| SEC-17 | LOW / SOON | Silent legacy URL fallbacks | Validated service config, clear safe diagnostics |
| SEC-18 | LOW / LATER | Generic names/dense files/stale docs | Incremental cleanup only |

SQL inspected is parameterized; no confirmed SQL injection. No blanket gateway IDOR claim is justified: many ownership checks are sound. Test list/detail/download/retry/export/reconnect boundaries, and close concrete provider/staff-scope gaps.

Keep WS origin validation, authenticated hello, payload/audio bounds, expiry and fenced leases/attempts. Add mid-session revocation and graceful drain. CORS is not authentication. No full historical secret scan or all runtime secret policies were verified.

## 7. Technical Debt

Highest-value consolidation is semantic: identity, ownership, quota admission, provider contracts and retrieval scope. Three lecture representations, several retrieval paths, two gateways and separate account systems cause more risk than filenames. Protect behavior before moving code.

**WHAT NOT TO REFACTOR:** React/Vite/Router, Express/pg, Python model runtime, existing academic IDs/relations, safe read-only retry policy, TLS verification, transcript normalization, Oral Exam grounding/private rubrics/core grading/lease fencing, mature chatbot retrieval and existing visual-notes rendering without concrete failing evidence. Do not introduce an ORM, microservice per feature or TypeScript conversion as a migration prerequisite.

**DO NOT TOUCH YET:** historical scenario application snapshots; academic “demo” data without owner review; applied migrations; sequences/timezone semantics; model binaries/feature order; existing vector indexes; old infrastructure before retention gates; legacy tables merely because empty. No automatic credential reset, source-data repair or destructive schema cleanup during infrastructure migration.

## 8. Target Architecture

Proposed: retain a modular monolith for identity, permissions, API and realtime. Separate workloads only for runtime/resource/failure reasons. Browser → static React → canonical API/WSS → feature services/repositories → PostgreSQL. API submits durable jobs; workers call private provider APIs; private files live in object storage. EduPredict remains a Python service with academic read access and narrowly scoped prediction writes.

Boundaries:

- Routes: HTTP input/output and authentication.
- Services: business invariants, permissions, quota reservations and orchestration.
- Repositories: parameterized SQL, transactions and ownership predicates.
- Providers: external HTTP/WS transport, schemas, deadlines, retry classification.
- Jobs: persisted state, leasing, retries, idempotency, progress and reconciliation.
- Shared auth/permissions/validation/usage: small explicit modules.

Do not add pass-through controller layers to simple routes. Extract student/scenario, admin and lecture orchestration first. Preserve feature-local code when it is already coherent.

### Observability

Structured logs: timestamp, severity, event, validated request/job/session correlation ID, safe actor identifier, feature, deployment SHA, outcome, latency and allowlisted error code. Never log tokens/cookies/PINs/passwords, private prompts, lecture content, exam answers/audio or academic records. Test redaction with sentinel secrets/content. Raw provider error bodies are untrusted and may contain private input.

Metrics: HTTP latency/errors; pool wait/errors; queue age/depth/retries; worker heartbeat; provider latency/status/token usage/cost; quota denials; upload reject categories; WS reconnects/lease conflicts; exam feedback latency; backup age and restore success. Avoid per-user labels in metric dimensions. Alerts require delivery tests and an owner/runbook.

Liveness is cheap process health. Readiness verifies critical DB/schema compatibility and local required model artifacts. Optional providers get capability/dependency status; their outage should not endlessly restart the whole API. Worker readiness reflects queue connectivity/heartbeat. Graceful drain stops new work, completes or safely releases leases and supports reconnect within a defined deadline. Close all relevant DB pools.

## 9. Target Database Architecture

Keep relational PostgreSQL source data and current IDs. Separate privileges before physically reorganizing schemas. Academic writes belong to an authorized import/registrar workflow with source batch and audit provenance. Predictions include model version, feature/evidence hash, course day, threshold policy and run ID. Hypothetical results remain separate.

Additive method: inventory → restore rehearsal → live-schema baseline → nullable additions → resumable backfill with mapping/provenance → dual-compatible reads → comparison → constraint validation → switch → retain old path through rollback window → remove later.

Minimal proposed additions: canonical account links; auth_sessions; hashed single-use account-action tokens; workspaces/memberships when implemented; durable usage reservation/events; canonical user/workspace references on app resources; source/document/version metadata; immutable generated artifact metadata. Do not build general-purpose billing/permissions frameworks now.

Use BIGINT-compatible new account/enrollment references. Current oral/scenario integer references need review against live BIGINT parents. Define API serialization for large IDs; avoid unsafe JavaScript Number conversion. New event timestamps use UTC/timestamptz. Preserve legacy academic day offsets and timestamps until original timezone semantics are established.

No cross-database FKs: learning references require server validation and integrity reconciliation. Keep learning isolated initially; moving it into the same cluster or consolidating databases is a separate decision. RLS can follow once request-scoped context and pooling are proven; explicit repository scope checks are mandatory first.

## 10. Target Identity/RBAC Architecture

Authentication answers who you are; authorization answers what this identity may do to this resource.

Reuse app_users as canonical identity and the existing students.user_id link. Extend only for verified contact, account status/revocation, password-change time and audit fields. Keep role during compatibility transition. Permissions remain a code-defined matrix until dynamic administration is justified.

| Role | Default authorization |
|---|---|
| student | Own workspace/tools; own linked academic records; hypothetical scenarios only |
| instructor | Assigned courses/resources; no automatic institution-wide grades |
| supervisor | Assigned cohort/course oversight; no platform-wide powers |
| admin | Explicit platform operations with privileged session controls/audit |

Existing advisor must receive a reviewed transitional mapping. Platform admin status and workspace role are distinct. Organization membership alone does not permit access to every student's records.

Identity migration: collision scan → verified mapping → canonical account creation/linking → preserve legacy owner aliases → backfill user IDs → compare counts/ownership → canonical-first reads → new login rollout → legacy retirement after onboarding/recovery. Never link by numeric equality or unverified email alone. Do not bulk overwrite credentials without understanding legacy formats and preventing lockout.

Preferred session model: opaque server-backed ID in Secure/HttpOnly/SameSite cookie, stored hashed, rotated at login/privilege changes, idle/absolute expiry, revocation on logout/reset/disable. Unsafe requests require CSRF and Origin defenses. For WSS use an authenticated short-lived one-time ticket tied to session/owner, or validated session cookie with origin checks. Existing hello-token flow may stay during transition.

If retaining JWT temporarily, pin algorithm/issuer/audience and check session/revocation state. Account reset/invite needs verified channel or staff-assisted enrollment, random single-use token hash, bounded expiry, generic responses, rate limits and replay rejection. No default credentials derived from student IDs. Do not combine session, DB and DNS transitions in one release.

## 11. Organizations Model

SOON foundation; LATER institution administration. Use workspaces(id, kind personal/organization, name, status, created_at) and workspace_memberships(workspace_id, user_id, role, status, joined_at), unique membership pair. Enforce one active personal workspace per account deliberately. Organization category can describe university/school/academy/training center without separate schemas.

Resolve workspace from authenticated membership; never trust a tenant header alone. App resources carry workspace_id and created_by_user_id. Academic access additionally requires course/cohort assignment. Decide the institution owning existing academic data before mapping it; do not arbitrarily assign all source records to personal accounts.

Apply scope to list/detail/search/job/download/export/cache paths. Avoid per-tenant databases, schema-per-tenant migrations, reseller hierarchies and billing engines at this stage.

## 12. Usage Limits Architecture

MUST: one shared admission interface. HTTP rate limits protect endpoints; product quotas govern entitlement and cost.

Metric catalog: messages/day, quiz generations, oral sessions/seconds, lecture uploads/bytes/duration, PDF exports, AI input/output tokens/provider cost, concurrent work, retained file bytes and API request rate. Version metric definitions and distinguish estimates from observed usage.

Applicable caps may include user, role, workspace/organization and plan. Enforce all relevant budgets with explicit precedence; keep plan defaults in configuration initially. Admin is not automatically unlimited for paid providers.

Reserve before dispatch; settle actual cost afterward; release under an explicit failure policy. Persist usage_reservations/events and compact atomic counters with unique operation/idempotency keys. PostgreSQL transactions/row locks are enough initially. Redis can wait for measured contention. Use UTC daily periods, explicit plan periods and expiring concurrency leases.

Retries must not double charge; uncertain provider billing requires reconciliation, not unconditional refund/retry. Worker crash, canceled request and delayed callback tests must cover settlement. Integrate existing study_usage rather than maintaining conflicting billing truths.

Keep login/IP HTTP limits, correct proxy trust and shared counters before API replication. Add global worker concurrency, per-owner queued/running limits, byte/duration checks, parser/PDF slots and provider spend ceilings. Return machine-readable denial/reset information and useful UI states. Never trust client-reported usage.

## 13. Knowledge/RAG Architecture

Build one retrieval contract by adapting existing engines. The university chatbot already has substantial RAG; do not rebuild it just to unify names.

Proposed concepts: knowledge_bases(scope/owner/visibility), sources(provenance/ACL/retention), documents and immutable versions(content/parser hash), chunks(text span/page/time citation), embedding_indexes(model/dimension/version/normalization), indexing_jobs(lease/retry/content version).

Scopes: curated public EduFusion knowledge, organization, assigned course, owned/shared lecture, private uploaded document. Resolve allowed sources before retrieval, then recheck when fetching text/citations, following references, exporting and downloading. Every legacy/Qdrant fallback must enforce identical scope. Cache keys include scope and document/ACL versions; private answers cannot share an unrestricted semantic cache. Revocation/deletion invalidates caches and queued work.

Academic grades/activity should come from minimal structured permission-checked queries, not a broad vector index. Keep academic history provenance separate. Uploaded text is untrusted evidence and must not authorize tools or broader data access.

Retain Mongo/Qdrant initially. Golden corpus tests cover public/private/course/lecture isolation, citations, bilingual retrieval, refusal and quality. Do not mix 1024-dimensional Jina and 384-dimensional lecture vectors. Reindex into a versioned collection, compare in shadow, switch an alias only after quality/ACL validation, retain old version for rollback. pgvector is an option after an operational comparison, not a migration prerequisite.

## 14. PDF Generation Architecture

Reuse LectureScribe-AI visual_notes/schema.py, study_notes.py, lecture_alignment.py, visual_specs.py, visual_review.py and export_pdf.py. The existing exporter renders the reader using Chrome/CDP, including links and header/footer. It already provides a stronger foundation than transcript-to-PDF. Inspected rendering still depends on CDN fonts/Mermaid/KaTeX; the Render image lacks Chrome.

Pipeline: authorized immutable transcript version → durable study-document job → AI-produced schema-valid study structure → deterministic validation → deterministic branded renderer → isolated PDF worker → stored artifact/checksum.

AI produces title, summary, sections, definitions, examples, takeaways, revision questions and evidence references; it can propose tables/diagram specifications. Deterministic code controls contents, typography, branding, page numbers, headers/footers, pagination and chart rendering. Charts require actual source data; do not invent numerical evidence. Diagrams use a constrained specification, not arbitrary executable HTML/JS.

Support Arabic RTL/mixed English/math, long tables, linked citations, sensible page breaks, accessible reading order and print contrast. Use validated pagination/two-pass rendering if contents need page numbers. Label uncertainty and unsupported material.

Persist study JSON with source/model/prompt/template versions. Store PDF/images in a private object bucket with workspace/version keys, MIME/size/hash and retention metadata. Downloads require current authorization and short-lived signed URLs. Generation idempotency includes source and renderer versions.

Run Chrome outside the API with bounded CPU/RAM/time, restricted filesystem and egress. Bundle trusted fonts/scripts; block arbitrary external navigation/assets. Validate nonroot sandbox operation rather than disabling Chromium's sandbox casually. Preserve vn_* requests/notes/assets and replace shared team-password access with canonical permissions before SaaS exposure.

SOON: professional document integration after identity/jobs. LATER: sophisticated diagram automation beyond validated existing capabilities.

## 15. Testing Strategy

Observed local baseline: lint completed without reported errors; **261 backend tests passed**, **165 frontend tests across 20 files passed**, and **15 lecture-study Python tests passed**. Frontend build produced output outside the repository. Tests use the older local SHA stated in section 2; they do not independently certify the deployed changes. GitHub reports successful CI for deployed SHA [run 37184882665](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/37184882665). No production mutation, live model invocation, full browser E2E or production restore was performed.

| Flow | Safety net |
|---|---|
| Student login | Legacy/bcrypt, hash-as-password rejection, numeric collision, inactive/linked account, session revocation; frontend outage vs unauthenticated distinction |
| Admin login | Role and account state reload, MFA/session controls when added, forbidden student access |
| Lecture upload/transcript | Current YouTube path plus distinct document uploads; invalid URL/signature/size, callback replay, provider restart, duplicate submission, owned transcript retrieval |
| Lecture → quiz | Source ownership/version, bounded question contract, duplicate request, provider malformed/failure response |
| Lecture → oral | Source entitlement, context/version handoff, opening fallback, disabled/deleted source, route recovery |
| Oral reconnect/grading | Two clients/attempt fencing, lease expiry, token revoke/expiry, disconnect mid-answer, deterministic grade, feedback retry, no answer/rubric leak |
| Actual prediction | Pinned model/feature ordering, numerical tolerance, authoritative source snapshot, threshold policy, idempotent writes, protected provider endpoint |
| Hypothetical scenario | Save/delete/retry/stale evidence, invariant that ALL source tables and actual predictions remain unchanged |
| Chat history | Owner isolation, history delete, scope/provenance filtering, cache isolation, lecture/general namespace collision |
| Permissions/admin | Full role/resource action matrix, assigned-course scope, clock/batch privilege, audit trail |

Unit: validation, permissions, quota transitions, provider normalization, retrieval filters, grading invariants. Integration: real PostgreSQL 18 containers for transaction isolation, FK/unique/locking/lease semantics; retain fast PGlite tests but don't treat them as full production equivalence. Provider contract fixtures pin OpenAPI/response schemas without paid calls.

Migration: empty database bootstrap AND sanitized production-schema restore; upgrade from every supported release; row/FK/sequence/schema comparison; backward-compatible old app with expanded schema; resumable backfill; lock/statement timeouts. No production credentials in CI.

Frontend: auth routing, role UI, loading/empty/failed/retry states, source handoffs, stale scenario messaging, quota denial and accessibility. E2E: Playwright isolated synthetic accounts/providers and real local DB, through Traefik/container networking, including reconnect and controlled service restart. PDF golden documents cover Arabic, tables, diagrams and overflow; test text/citation completeness as well as screenshots.

Security/resource tests run only in staging: anonymous/direct-provider access, foreign ownership, CSRF/CORS/Origin, spoofed forwarding headers, parser bombs, quotas under concurrency, tenant retrieval leakage. Narrow performance gates cover queue latency, DB pool pressure, WS churn and provider deadlines. Avoid brittle implementation-mirroring tests.

## 16. Dokploy Architecture

Current official documentation was consulted on 2026-10-08. No Dokploy installation or deployment was performed. Pin the actual chosen Dokploy/Traefik versions and review their release notes before execution.

Recommended deployment units:

| Unit | Initial deployment | State / scaling |
|---|---|---|
| React frontend | Static web-server image, Dokploy Application | Immutable build; multiple replicas only if needed |
| Express API + Oral realtime | One long-lived Node Application | Main DB; bounded WS and provider work; one instance first |
| General job/lecture-study worker | Separate command/image; same source release where relevant | PostgreSQL leases, heartbeat; scale after fencing tests |
| Lecture Scribe API | Existing Python/ffmpeg container adapted to persistent state | One process until registry/queue semantics support replicas |
| Visual-notes worker | Separate Python processing workload | vn_* store, bounded media scratch, provider costs |
| PDF renderer | Separate Chrome-capable worker | Private object storage; one bounded render slot initially |
| Quiz API/parser worker | Linux Python image with needed OCR dependencies | Bounded temporary storage; durable async jobs if slow |
| Chatbot/RAG API + indexer | Preserve Python service, separate indexing command if supported | Keep existing Mongo/Qdrant stores initially |
| EduPredict | Python API, pinned model artifacts | Academic read + predictions write; private networking |
| PostgreSQL | Selected: PostgreSQL 18 inside Dokploy on the same VPS | Private network only, named persistent volume, separate migrations/runtime credentials, bounded pools, disk/DB monitoring, encrypted off-server backups and tested restore |
| Object storage | External S3-compatible private bucket | PDFs, uploads, assets, backup objects under separate credentials |
| Ollama | Only if retained enabled workflows need it | Separate resource-budgeted service/host; measured RAM/GPU requirement |
| Scheduled maintenance | Dokploy jobs with mutual exclusion | Cleanup, reconciliation, backups, integrity/heartbeat checks |

The API and realtime do not need separate containers yet: same authentication/store and current Node server support both. Heavy extraction/rendering/indexing should not compete with realtime event-loop work. Do not start every optional worker/model merely because code exists. Confirm enabled production workflows first.

Prefer Dokploy Applications with prebuilt immutable registry images for frontend/API/provider releases needing controlled rollback. Use Compose for tightly coupled worker/support topology or a self-hosted data-service option; do not assume Compose and Swarm Application rollout semantics are identical. One small server is initially reasonable only after measuring provider/parser/model peaks; do not promise a RAM/vCPU size without workload measurements.

Dokploy's production guidance recommends building images separately and deploying registry artifacts; its application rollout supports health checks and ordered updates. Configure measured startup grace, health/readiness, start-first only where duplicate processing is safe, and explicit failure rollback. [Dokploy production guidance](https://docs.dokploy.com/docs/core/applications/going-production), [zero-downtime deployment](https://docs.dokploy.com/docs/core/applications/zero-downtime).

## 17. PostgreSQL Migration Strategy

| Choice | Strengths | Costs / risks | Fit |
|---|---|---|---|
| PostgreSQL inside Dokploy | Simple private locality, direct version/control, potentially lower bill | Same host failure domain; team owns patching, capacity, WAL/PITR, off-host backup, recovery and HA | **Selected by the user on 2026-10-09**; operational gates must be demonstrated before migration |
| External managed PostgreSQL | Independent failure domain, managed patching/PITR options | Recurring cost, network latency/egress, provider limits, TLS/access configuration | Comparison only; **not selected or recommended as the final primary** |

The target is same-VPS PostgreSQL 18, not an external managed primary. The observed free Render instance remains only a temporary continuity decision: the owner must separately authorize extending that existing instance as a bridge, or a fully rehearsed Dokploy cutover before expiry. No purchase/upgrade/cutover was performed. Current expiry was reconfirmed as 2026-10-28T19:34:52.070797Z. Resolve continuity before that deadline; do not rush an untested cutover. Off-server encryption, recovery-key custody, restore rehearsal, private networking, named-volume persistence, separate controlled migrations and least-privilege credentials are mandatory.

Target same PostgreSQL major version 18 and compatible extensions/collations first. Use matching/new-enough client tools; an older pg_dump cannot dump a newer server. Capture all databases, schema/sequence/view/function/trigger definitions, grants/default privileges and required roles separately. A single-database dump does not include all cluster roles. [PostgreSQL pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html), [pg_dumpall](https://www.postgresql.org/docs/18/app-pg-dumpall.html).

Safe zero-intentional-data-loss procedure (future execution):

1. Inventory every writer and store, including old gateways, preview deployments, EduPredict GET writes, cron, workers, callbacks and local visual-notes workers. Inventory main PG, optional learning, vn_* store, Mongo, Qdrant and object/file state.
2. Take encrypted off-host backups plus schema/roles manifests. Record source version, timestamp, checksums, migration ledger and restore tooling. Never put credentials in command history/logs.
3. Restore into isolated staging; no production callbacks, email, provider writes or cron. Restore roles with a reviewed privilege mapping; ownership may differ intentionally. Verify schema, columns/types/nullability, sequences/identity positions, PK/FK/checks/indexes/views and row counts.
4. Perform every-table deterministic row/hash comparisons where feasible, ordered by stable keys, handling JSON/time/numeric canonicalization; special multiset comparison for unconstrained demo_enrollments. Counts alone are insufficient. Verify owner aliases, academic relationships and generated artifact checksums.
5. Run source/target integrity queries: orphan FKs, duplicate unique keys, owner XOR, cross-course assessments/VLE, prediction range/threshold, source invariance, linked identity consistency, max ID vs next sequence value. Verify permissions with runtime credentials.
6. Rehearse migration scripts against restored production schema and test old/new application compatibility. Exercise student/admin flows with synthetic accounts in the isolated copy, not real-user actions in production.
7. Schedule an explicit maintenance window. Stop admission/writers, drain exams/jobs, hold callbacks safely, confirm no remaining writes, then take final authoritative dump/snapshot and final comparison manifest. Freeze all stores with cross-store dependencies consistently.
8. Restore final state, compare again, configure one target writer set, run read-only smoke checks, then enable writes once. Keep old database fenced/read-only and its backup immutable.

At approximately 28 MB, a measured maintenance-window dump/restore is likely simpler than logical replication. Duration is not promised until rehearsal. If the accepted downtime is shorter than measured restore, evaluate replication separately, including DDL, sequences, privileges and writer fencing; do not call it “zero downtime” by assumption.

Dokploy's documented PostgreSQL restore format uses a custom-format dump wrapped in gzip, with ownership/ACL omission in its default backup example. Validate compatibility before using UI restore for an external archive; preserve/reapply reviewed roles/grants separately. [Dokploy database restore](https://docs.dokploy.com/docs/core/databases/restore).

## 18. Container Strategy

Gateway repository currently lacks Dockerfiles/Compose/render.yaml; provider repositories already contain some Dockerfiles. Reuse and harden those rather than inventing replacements.

- Frontend: Node build stage with lockfile install, static serving stage, SPA fallback, immutable asset caching and no long cache for index.html. VITE values are public build-time configuration.
- API: supported pinned Node release compatible with repository engines; production dependencies only, nonroot, port 5000 internal, read-only root where possible, bounded tmpfs for extraction. Startup runs server only; migration is a separate controlled job.
- Workers: explicit command, smallest secret set, termination/retry handling; lecture-study currently launches Python with inherited environment, so replace broad inheritance with an allowlist. Include both runtimes only in its worker image.
- EduPredict: pinned Python/model dependencies and exact model artifacts/checksums; validate model load and known prediction parity. No retraining during containerization.
- Quiz: Linux Tesseract/Poppler where actually required; remove hardcoded Windows executable assumptions in later implementation; page/pixel/zip bounds, process limits and scratch cleanup.
- Lecture: reuse multi-stage/nonroot/ffmpeg image. Inventory jobs.json, transcript outputs, bundled examples and visual-note scratch/state; do not store durable data only in writable container layers.
- PDF: explicit Chrome/fonts/render assets, isolation and sandbox verification; separate memory budget and timeout.

Set restart policy, health checks, CPU/memory/PID limits and disk monitoring. Start with one active heavyweight task per worker; tune from measurements. Ensure resource settings are honored by the selected Application/Compose mode. No public ports for DB/Ollama/provider services; expose only intended ingress. No host Docker socket in application containers.

Use named volumes for state that truly needs local durability; prefer external object storage for user files. Compose environment UI entries do not automatically become container variables without the appropriate mapping. Git-backed Compose deployments clone sources again, so repository-relative writable mounts are unsafe persistence. [Dokploy Compose](https://docs.dokploy.com/docs/core/docker-compose).

Learning DB currently rejects plaintext SSL-disabled non-loopback hosts; `postgres` Docker DNS is not loopback. Configure supported TLS/CA or implement a deliberate environment-specific private-network policy with tests. Do not weaken all TLS verification to make containers connect.

## 19. Networking / DNS / SSL

Proposed canonical endpoints: edufusion.tech frontend; api.edufusion.tech HTTP and WSS, preserving `/api/...` paths including `/api/oral-exam/realtime`. Same-origin reverse proxying is also viable; choose one documented browser topology and avoid multiple overrides. Internal provider URLs use stable service DNS and service authentication.

Before production DNS: use staging.edufusion.tech and api-staging.edufusion.tech pointed only to Dokploy, isolated data/keys and valid certificates. Test HTTP, callbacks, WS reconnect, uploads and provider egress through actual Traefik. hosts/curl-resolve can test routing/SNI but cannot by itself satisfy public certificate issuance. Do not change existing apex/www just to obtain a staging certificate. [Dokploy domains](https://docs.dokploy.com/docs/core/domains), [domain troubleshooting](https://docs.dokploy.com/docs/core/troubleshooting/domains).

Configure domains through Dokploy's supported routing; Compose domain changes require redeploy and the correct network/port association. Avoid conflicting manual Traefik labels. [Compose domains](https://docs.dokploy.com/docs/core/docker-compose/domains).

Traefik supports WS/WSS upgrades through ordinary HTTP routing. Preserve Origin and upgrade headers; test idle timeout, heartbeat, max frame/request sizes and proxy disconnect behavior. Long-lived sockets do not move between replicas during rollout; they must drain/reconnect. [Traefik WebSockets](https://doc.traefik.io/traefik/master/user-guides/websocket/).

Before cutover, lower relevant TTL with at least the current 4-hour TTL allowed to expire. Inventory authoritative A/AAAA/CNAME/CAA, leave unrelated mail/verification records intact, issue certs and verify renewal. Public ports 80/443 only as needed; secure SSH/control plane to authorized operators. No public database/Ollama/debug ports. Configure trusted proxy topology precisely; hop-count trust is safe only if bypass paths are closed.

Update frontend build URLs, API CORS exact origins, WebSocket base, callback URL and provider allowlists as one reviewed release manifest. Keep old callback endpoint forwarding or draining until all issued jobs settle. Never rotate callback keys midway through outstanding jobs without overlapping verification. Preserve old origin temporarily only for known stale clients; set a removal date.

## 20. Environment & Secrets

No secret values were printed/decrypted. Vercel metadata was inspected without decryption; Render runtime values for all services were not available. This is a usage/configuration audit, not proof of every production value.

| Group | Existing names / examples | Plan |
|---|---|---|
| Database | DATABASE_URL, DB_SSL, DB_SSL_CA, DB_QUERY_RETRIES, DB_LOG_QUERIES; LEARNING_DATABASE_URL, LEARNING_DB_SSL, LEARNING_DB_SSL_CA | Separate migrator/runtime/read-only credentials; verified TLS; production query logging off |
| Authentication | JWT_SECRET, ADMIN_API_KEY, DEMO_ADMIN_PASSWORD | No shared preview/prod keys; replace broad service admin key with scoped credentials; seed password only local controlled setup |
| AI | ORAL_EXAM_API_KEY, ORAL_EXAM_API_BASE_URL, ORAL_EXAM_MODEL, ORAL_EXAM_PROVIDER_SORT, GROQ_API_KEY/GROQ_MODEL, ELEVENLABS_API_KEY and voice IDs | Feature-scoped keys, quotas, rotation/egress; oral key is OpenRouter, not Groq |
| External services | CHATBOT_API_URL, QUESTION_GENERATOR_API_URL, EDUPREDICT_API_URL, LECTURESCRIBE_API_URL | Explicit validated registry; remove silent stale URL substitution only after transition |
| Frontend | VITE_API_URL, VITE_ORAL_EXAM_API_URL, VITE_LECTURE_TOOLS_API_URL, VITE_CHATBOT_API_URL, VITE_CHATBOT_APP_URL | Public values only; converge canonical API after testing |
| WebSockets | ORAL_EXAM_ENABLED, core concepts/diagnostics/preparation controls; frontend oral base | Document API/WSS topology, limits and rollout semantics |
| Callbacks | LECTURESCRIBE_GATEWAY_KEY, LECTURESCRIBE_CALLBACK_URL; provider GATEWAY_KEYS | Pin destination; coordinated rotation; no browser exposure |
| Learning/storage | LECTURE_STUDY_ENABLED, MAX_DB_MB, PYTHON, OLLAMA_URL, MODEL, EMBEDDINGS, GPU_LAYERS; LEARNING_BACKUP_KEY | Disable unused optional stack explicitly; minimum worker secrets; backup key stored separately |
| Provider state | VISUAL_NOTES_DATABASE_URL/JOBS_DIR/WORKER_DATA_DIR/TEAM_KEY; MONGO_URI/MONGO_DB_NAME/UPLOADED_DB_NAME/RUNTIME_DB_NAME; QDRANT_URL/API_KEY/COLLECTION | Inventory live locations, ownership and restore credentials; do not silently reuse generic DATABASE_URL |
| Monitoring/runtime | NODE_ENV, PORT, TRUST_PROXY, FRONTEND_URL/FRONTEND_URLS, health URL overrides, KEEP_ALIVE_TIMEOUT_MS, LECTURE_SYNC_BUDGET_MS | Typed config and safe startup diagnostics; retire keepalive hacks after migration |

Vercel frontend metadata showed VITE_API_URL plus VITE_ORAL_EXAM_API_URL. Backend metadata showed DATABASE_URL/JWT_SECRET/ADMIN_API_KEY/provider URLs/NODE_ENV/FRONTEND_URL entries shared across preview and production targets; FRONTEND_URLS has separate targeting. Same entry targeting is evidence of insufficient isolation configuration, even though values were not inspected. No Groq/oral/callback key was shown on Vercel, consistent with features on another gateway but requiring confirmation.

Legacy/duplicate candidates: stale EduPredict default URL; chatbot old-v2 substitution; multiple browser API bases; platform-specific RENDER/VERCEL assumptions; health-only keepalive overrides; root package names still edupredict. Optional feature variables are not “unused” merely because a deployment wasn't found. Verify source reference, target and last use before removal.

Proposed new config: canonical public API/frontend URLs, service-auth credentials, object bucket/endpoint/key, session policy, quota policy, safe telemetry endpoint, deployment SHA and retention settings. Validate required groups only for enabled features. Store secrets in restricted Dokploy/provider secret configuration and an independent password manager; redact exports, logs and build args. VITE_* can never contain secrets.

## 21. CI/CD

Current `.github/workflows/ci.yml` installs lockfiles, runs lint/backend/frontend tests/build, Python unit tests and production dependency audits. Preserve this. Node 22 CI vs Node 24 Vercel should converge on a tested pinned runtime. Actions use version tags; pin reviewed SHAs where appropriate. Branch protection could not be read (403); required checks must be verified, not assumed.

Observed recent database-maintenance and Render keepalive runs were skipped. Their existence does not establish active cleanup/sync. Evaluate enabled flags and ownership before replacing schedules.

Proposed flow: feature branch → PR → lint/unit/integration/contracts/frontend/build → production-schema migration validation → image build/scan/SBOM → review/merge → staging deploy by immutable digest → isolated E2E/restore gates → explicit controlled production release.

Production migration is a separate approved operation with backup evidence, reviewed SQL/checksums, timeout/lock budget, compatibility matrix and operator. Remove `npm run migrate && npm start` from the eventual production server start. Never run seed/migratePins/restore/cleanup indiscriminately on deploy. Serialize releases/migrations and prevent concurrent prod writers from old/new jobs.

Promote the same tested digest/config manifest; don't rebuild different artifacts for production. GitHub deployment credentials are environment-scoped, least privilege and absent from untrusted fork PRs. Preview uses isolated database/provider sandbox and no production secrets. Auto rollback covers application image health only, not schema/data state. [Dokploy rollbacks](https://docs.dokploy.com/docs/core/applications/rollbacks).

## 22. Backups / Disaster Recovery

**If the entire Dokploy server dies tomorrow:** provision a clean host; restore restricted Dokploy configuration or recreate it from reviewed manifests; retrieve pinned images; restore the main academic/application database into private PostgreSQL 18 with persistent storage from verified encrypted off-server backups and WAL/PITR if promised; recover the independently backed-up provider stores/object storage; restore secrets from independent custody; run integrity/smoke checks; point a recovery domain, validate TLS/WSS, then move production traffic. Fence the failed/old host before it can return as a writer. Record incident timeline and reconcile in-flight work by idempotency keys.

PostgreSQL is selected to run on that same host, so recovery requires a full off-host base/logical backup plus the WAL/PITR chain if promised. A named volume on the same disk is not disaster recovery. If only nightly dumps exist, actual loss can approach 24 hours; do not advertise minute-level RPO.

Proposed initial targets, requiring rehearsal: same-VPS academic database RPO ≤15 minutes and RTO ≤4 hours; object/versioned artifact RPO ≤24 hours unless classified irreplaceable; stricter preservation for original uploads; application config/image recovery ≤4 hours. These are targets, not measured guarantees; a 15-minute RPO requires a tested off-server WAL/PITR chain or another measured backup schedule meeting it. Define business acceptance before production migration.

| Asset | Backup and recovery requirement |
|---|---|
| Main academic/app PostgreSQL | Same-VPS PostgreSQL 18; encrypted portable off-server exports, off-server WAL/PITR if required by accepted RPO; role/schema/sequence/ledger manifest; scheduled isolated restore drill |
| Learning DB | Full DB backup; existing encrypted JSON helper is supplementary, not full platform backup |
| vn_* visual notes | Database plus asset completeness/checksums; preserve requests/reviews/worker state |
| Mongo | Main/uploaded/runtime DBs, indexes and auth mappings; application-consistent snapshot/export |
| Qdrant | Collection/alias/config snapshot; preserve source text so vectors can be rebuilt; measure rebuild RTO |
| Object/files | Versioning, off-host copy, retention/lifecycle, manifest; original vs regenerable asset classification |
| Models | Exact artifact bytes/hash, feature schema and dependency image |
| Secrets | Separate encrypted custody and recovery access; backup encryption keys separate from backups |
| Dokploy control plane | Config/database backup outside server; not a substitute for application data backups |

Dokploy supports scheduled database backups to S3-compatible destinations, but a successful upload/test-connection is not a restore rehearsal. [Database backups](https://docs.dokploy.com/docs/core/databases/backups). Control-plane backup covers Dokploy's own database/configuration, distinct from application stores. [Dokploy backups](https://docs.dokploy.com/docs/core/backups). Named-volume backup has its own scope and must be consistency-tested; bind mounts need explicit coverage. [Volume backups](https://docs.dokploy.com/docs/core/volume-backups).

Proposed retention: daily 14 days, weekly 8 weeks, monthly 6 months, adjusted for privacy policy/storage cost; immutable/offsite copy for critical academic backups, deletion authorization and tested alerts. Restore monthly to isolated infrastructure and before each high-risk migration. Never use backup data casually as developer fixtures.

Use Dokploy scheduled jobs for reconciliation/cleanup/backup verification where supported, with timeout, lock/idempotency, safe credentials and alerting. Pause them during data cutover. [Scheduled jobs](https://docs.dokploy.com/docs/core/schedule-jobs).

## 23. Refactor Roadmap

Phases are dependency-ordered work packages, not a commitment to a fixed calendar. Do not bundle every phase into one release. The October 28 database expiry is a separate urgent continuity decision; a separately authorized temporary extension of the existing Render instance or rehearsed Dokploy database migration may need to precede later feature architecture work.

### Phase 0 — Evidence baseline and continuity decision [MUST]

**Goal:** establish a restorable, accurate release baseline. **Why now:** schema drift, split deployments and database expiry make every later change unsafe. **Affected systems:** all repositories/stores/providers.

**Database:** schema/roles/sequence/ledger export, source-data classification, backup/restore rehearsal; no cleanup. **Backend:** document writers, endpoint contracts and deployed revision. **Frontend:** record actual build URLs and feature behavior. **Infrastructure:** confirm all provider workspaces/state, temporary Render continuity decision and same-VPS PostgreSQL 18 recovery evidence, Dokploy capacity and independent secret custody. **Tests:** restore + schema/count/FK/hash comparisons; baseline CI/feature walkthrough in isolation. **Risks:** incomplete inventory and sensitive backup exposure. **Rollback:** no functional change; discard isolated rehearsal only under explicit authorization, retain source and backups. **Definition of Done:** every state store and writer has an owner, revision, backup and demonstrated recovery path; expiry risk has an approved resolution.

### Phase 1 — Protect academic and service boundaries [MUST]

**Goal:** close SEC-01/02/03/05/09/10 before adding features. **Why now:** these affect source truth, privacy and bypassable access. **Affected systems:** student/admin routes, EduPredict, chatbot, lecture/quiz providers.

**Database:** separate academic reader/prediction writer/migrator permissions; preserve scenario application evidence; add audited provenance only as needed. **Backend:** disable scenario-to-actual route, prevent unverified enrollment creation, enforce provider auth/private boundaries and scoped staff permissions, filter academic/lecture history from guest calls. **Frontend:** remove Save as Actual, correct scenario copy, show denied/limited states. **Infrastructure:** isolate provider ingress; preview separation. **Tests:** anonymous/cross-owner/role matrix; source-table invariance; mixed-history privacy; service credential rejection. **Risks:** breaking integrations and legitimate staff workflows. **Rollback:** revert only safe UI/adapter changes; do not restore an unsafe source-write path or public bypass. Maintain fail-closed feature disablement. **Definition of Done:** students cannot alter source evidence; private records cannot traverse guest history; every provider path has an enforced trust boundary; two historical application effects have a documented review plan.

### Phase 2 — Production-schema and delivery safety net [MUST]

**Goal:** reproducible schema and controlled migrations. **Why now:** later identity/ownership changes depend on correct baseline. **Affected systems:** migrations, tests, CI, runtime config.

**Database:** additive reconciliation for actual schema, checksum ledger strategy, validated new constraints after scans, permission tests; no dropped legacy tables. **Backend:** typed configuration, stable errors/request IDs, stronger readiness, controlled migration command. **Frontend:** contract tests and outage/auth distinction. **Infrastructure:** isolated PostgreSQL 18 CI/staging and immutable image release metadata; remove startup migration only through approved rollout. **Tests:** empty/fresh and restored-production upgrades, old/new compatibility, real PG locks/leases, migration interruption. **Risks:** DDL locks, false baseline assumptions, test-data leakage. **Rollback:** retain expanded compatible schema; revert application; restore only under writer-fenced recovery procedure. **Definition of Done:** fresh/restored schemas match intended manifest; required CI checks and migration review gate are enforced; restore proof exists.

### Phase 3 — Canonical identity and minimum usage controls [MUST]

**Goal:** one accountable identity/session and consistent cost admission. **Why now:** ownership/workspaces/jobs need stable actors. **Affected systems:** auth, owner resolution, protected routes, quotas, WS.

**Database:** extend app_users/session/action-token tables; populate students.user_id through verified mapping; nullable canonical resource IDs/aliases; usage reservations/counters. **Backend:** account state/revocation, code-defined permissions, dual-compatible owner resolver, common quota service, extraction/session/concurrency admission. **Frontend:** unified login/logout/reset/invitation and quota states. **Infrastructure:** independent session/provider secrets and shared admission if replicas are enabled. **Tests:** legacy migration/collisions, logout/reset/disable, dual-owner equivalence, concurrent quota/retry/crash settlement, WS revocation. **Risks:** lockout, duplicate owners, incorrect charging. **Rollback:** keep legacy aliases and old credential path only under safe policy; disable new registrations/features if mapping uncertain; don't remove new account data. **Definition of Done:** identities reconcile without source-record loss, resource ownership is unchanged, revocation works, expensive operations reserve durable capacity.

### Phase 4 — Package existing workloads and observability [MUST for cutover; SOON structural cleanup]

**Goal:** deploy current behavior predictably on Dokploy staging. **Why now:** security/schema foundations are testable; packaging should not alter model behavior. **Affected systems:** frontend/API/realtime/providers/workers.

**Database:** no model/schema redesign; only compatible job/health metadata if required. **Backend:** isolate slow work, graceful drain, provider config, logger/redaction and readiness; preserve contracts. **Frontend:** canonical API build option and production static routing. **Infrastructure:** versioned images, private networks, resource budgets, named volumes/object storage, health/restart policy, staged domain/TLS, scheduled jobs paused by default. **Tests:** container startup, Linux parsing, known predictions, full handoffs, callback/reconnect, restart/lease recovery, resource bounds. **Risks:** native library/model incompatibility, missing persistence, SSL/container DNS. **Rollback:** prior images/config; staging can be rebuilt from manifests; production remains untouched until separately authorized. **Definition of Done:** all enabled features run through target ingress with isolated data; no hidden local-machine worker dependency; metrics/alerts work.

### Phase 5 — Rehearse and execute infrastructure migration [MUST]

**Goal:** move approved workloads/state with zero intentional data loss. **Why now:** prerequisites establish access, compatibility and recovery. **Affected systems:** all live writers/stores, DNS and clients.

**Database:** rehearsed same-major backup/restore to the selected same-VPS PostgreSQL 18 target; the existing Render database may be retained only as an explicitly approved temporary continuity bridge; consistent manifests; writer fencing. **Backend:** temporary maintenance/admission controls, old callback compatibility, single active scheduler/writer set. **Frontend:** staging validation and reviewed public URL build. **Infrastructure:** final backup, separate DB cutover if needed, TLS/DNS switch, monitoring and retained old environment. **Tests:** timed restore, schema/hash/FK/sequence checks, synthetic smoke, end-to-end feature matrix, failure drill. **Risks:** split brain, stale DNS/clients, lost callbacks, post-cutover divergence. **Rollback:** section 27 decision tree; no naive DNS rollback after DB divergence. **Definition of Done:** verified target data, one authoritative writer set, accepted feature/latency/error metrics, old state fenced and recovery documented. This phase requires future implementation/deployment authorization; it was not executed in this audit.

### Phase 6 — Lightweight workspaces and retrieval integration [SOON]

**Goal:** establish personal/organization scope and reusable retrieval. **Why now:** stable identity and infrastructure exist. **Affected systems:** resource ownership, course permissions, chatbot/lecture stores.

**Database:** workspaces/memberships, additive workspace references, source/document/index version metadata. **Backend:** membership/course policy, retrieval adapters and cache/queue scope enforcement. **Frontend:** minimal workspace selection/visibility UI only when useful. **Infrastructure:** preserve Mongo/Qdrant; versioned indexing jobs. **Tests:** cross-workspace/cross-course denial, fallback/cache isolation, bilingual retrieval/citation golden corpus, backfill equivalence. **Risks:** accidentally public legacy documents and misassigned institution data. **Rollback:** retain old scoped adapter/index versions; disable new organization sharing; keep mappings. **Definition of Done:** one retrieval interface, no scope leakage, documented source ownership; no duplicated chatbot engine.

### Phase 7 — Study documents and targeted cleanup [SOON; advanced features LATER]

**Goal:** professional source-grounded PDF and reduced duplication. **Why now:** identity, sources, quota and workers are stable. **Affected systems:** lecture visual notes, PDF worker, frontend exports.

**Database:** generated artifact/version references; adapt vn_* identity without losing assets/reviews. **Backend:** schema validation and deterministic rendering, signed authorized downloads, quota settlement. **Frontend:** preview/status/retry/export controls and branding. **Infrastructure:** hardened Chrome worker, bundled assets, private object retention/backups. **Tests:** Arabic/English/math/table/diagram documents, no unsupported chart data, sandbox/egress, pagination, concurrent export and recovery. **Risks:** hallucinated study content, rendering exhaustion and private artifact exposure. **Rollback:** disable exports or revert renderer version; preserve source JSON and prior artifacts. **Definition of Done:** complete document elements, citations and layout checks pass; no arbitrary renderer code/egress; authorized downloads only.

### Phase 8 — Retirement and measured scaling [LATER, except overdue unsafe paths]

**Goal:** remove proven-unused compatibility/infrastructure and scale only where measured. **Why now:** rollback window and real usage evidence exist. **Affected systems:** old services, aliases, owner columns/indexes, duplicated feature code.

**Database:** archive approved legacy data; remove redundant indexes/columns only after dependency scans and backups. **Backend:** remove safe deprecated adapters/old auth paths; optimize measured bottlenecks. **Frontend:** remove old API overrides and unused pages/assets after consumer checks. **Infrastructure:** decommission old Vercel/Render targets, keep required backups, tune replicas/limits. **Tests:** no old consumers, referential/ownership invariants, recovery rehearsal, load/lease/concurrency. **Risks:** undiscovered integrations and lost rollback ability. **Rollback:** retained immutable images/backups/manifests; recreate retired services if justified. **Definition of Done:** documented consumer-free retirement, recovery retained, operational cost/capacity measured.

## 24. File-by-File Plan

Paths are exact repository-relative paths unless another repository is named. KEEP means preserve behavior; REFACTOR/SPLIT/MOVE are proposed changes. No existing file is approved for deletion during this audit.

| Existing path(s) | Disposition / priority | Concrete reason and intended change |
|---|---|---|
| backend/src/app.js; backend/src/index.js | REFACTOR / MUST | Request IDs, safe errors/readiness, verified proxy trust, graceful HTTP/WS drain; server startup only |
| backend/src/config.js; backend/src/lib/corsOrigins.js | REFACTOR / MUST | Typed feature config, canonical URLs, exact production origins |
| backend/src/middleware/auth.js; backend/src/routes/auth.js; backend/src/lib/studentPin.js | SPLIT/KEEP / MUST | Separate identity/session service from HTTP; retain tested PIN compatibility until migration |
| backend/src/lib/owner.js | REFACTOR / MUST | Canonical identity/workspace resolver with legacy alias compatibility |
| backend/src/middleware/limits.js | REFACTOR / MUST | Mount extraction protection; shared admission interface, rate vs quota separation |
| backend/src/routes/student.js | SPLIT / MUST | Separate predictions/scenarios; close actual mutation boundary |
| backend/src/db/scenarioActual.js | DEPRECATE write capability / MUST | Keep evidence/validation helpers as needed; REMOVE LATER only after historical review and callers removed |
| backend/src/db/scenarios.js | KEEP + REFACTOR / MUST | Preserve hypothetical/stale/revision semantics, prevent source writes |
| frontend/src/pages/StudentPredictionPage.jsx | REFACTOR / MUST | Remove actual-apply action; clear hypothetical/actual separation |
| frontend/src/lib/scenario.js; components/edupredict/ScenarioBuilder.jsx; ScenarioResults.jsx | KEEP + targeted REFACTOR / SOON | Preserve scenario UX; update contract/privacy semantics |
| backend/src/routes/admin.js; backend/src/db/clocks.js | SPLIT/KEEP / MUST | Explicit permission/service boundary; retain idempotent clock mechanics |
| backend/src/routes/chatbot.js; backend/src/academicAssistant/index.js | SPLIT / MUST | Provenance/scope routing and provider contracts; prevent history leakage |
| backend/src/db/appStore.js | SPLIT / SOON | Feature-specific chat/job repositories and retention; preserve advisory-lock behavior |
| backend/src/db/index.js; queries.js; readiness.js | KEEP + REFACTOR / MUST | Preserve safe-read retries/TLS; schema compatibility, safe logs, least-privilege pools |
| backend/src/db/lectureCache.js | KEEP/INVESTIGATE / SOON | Confirm actual consumers before cache consolidation |
| backend/src/routes/lectureScribe.js; lectureLibrary/index.js | SPLIT / SOON, callback boundary MUST | Separate provider orchestration and persistence, explicit callback host, retain transcript recovery |
| backend/src/lib/lectureScribe.js; lib/upstream.js | KEEP + REFACTOR / SOON | Preserve bounded replies/retries; central provider configuration/error schema |
| backend/src/routes/questionGenerator.js; lib/multipart.js | KEEP + REFACTOR / MUST | Provider authentication, contract/limits and safe upload admission |
| backend/src/lectureTools/index.js | REFACTOR / SOON | Retrieval/provider adapter; retain transcript entitlement |
| backend/src/routes/lectureStudy.js; lectureStudy/contracts.js; validation.js | KEEP + REFACTOR / SOON | Preserve contracts; canonical scope/quota integration |
| backend/src/lectureStudy/store.js; database.js | SPLIT/KEEP / SOON | Queue/resource repos; reconcile full migration readiness and container TLS |
| backend/scripts/lectureStudyWorker.js; services/lecture-study/engine.py | KEEP + REFACTOR / SOON | Durable worker reuse, minimal env inheritance, retrieval adapter and shutdown |
| backend/src/routes/oralExam.js | REFACTOR / MUST | Admission/permissions around existing session contracts |
| backend/src/oralExam/realtime.js | SPLIT cautiously / SOON | Extract connection lifecycle/provider orchestration only behind reconnect tests |
| backend/src/oralExam/store.js | KEEP + targeted REFACTOR / MUST | Canonical references without weakening leases/attempt fencing |
| backend/src/oralExam/grading.js; grounding.js; contracts.js; progression.js; conversation.js | KEEP / MUST preserve | Tested grade/source invariants; no redesign for deployment |
| backend/src/oralExam/examiner.js; modelProvider.js; modelQuota.js; voice.js | REFACTOR selectively / SOON | Shared provider/usage integration while preserving strict model schema and safe diagnostics |
| backend/src/oralExam/opening.js; sourceInitial.js | KEEP + harden / MUST | Production-only relative to local baseline; durable preparation/admission and recovery tests |
| backend/src/oralExam/material.js; ingest/index.js; ingest/zip.js; ingest/doc.js | KEEP + harden / MUST | Preserve format/signature/archive bounds; bounded global worker slots |
| backend/src/oralExam/legacy.js; sourceNext.js; diagnostics.js | KEEP/INVESTIGATE / SOON | Verify compatibility consumers; retain safe recovery/diagnostics |
| backend/src/lib/validation.js; accountError.js | KEEP / SOON | Reuse validation/error distinctions; no parallel framework |
| backend/src/routes/dashboard.js; services.js | KEEP + REFACTOR / SOON | Scoped dashboard queries and meaningful capability health |
| backend/migrations/*.sql; backend/learning-migrations/*.sql | KEEP immutable / MUST | Append new uniquely named reconciliation migrations; never rewrite applied SQL |
| backend/scripts/migrate.js; migrateLearning.js | REFACTOR / MUST | Checksums/reviewed manifests, controlled execution, lock/time budgets |
| backend/scripts/migratePins.js; seed.js | KEEP restricted / MUST | Explicit controlled maintenance only; no automated production seed/reset |
| backend/scripts/cleanup.js; cleanupLearning.js; syncLectureJobs.js | KEEP + REFACTOR / SOON | Scheduled ownership, bounded idempotent work, retention metrics |
| backend/scripts/backupLearning.js | KEEP supplementary / MUST | Document scope; do not substitute for full PostgreSQL/platform backup |
| backend/scripts/renderKeepAlive.js | DEPRECATE / REMOVE LATER | Retain through migration; replace free-tier keepalive with real health/alerts |
| backend/scripts/verifyOralExam.js; verifyOralExamProxy.js; verifyOralExamSoak.js | KEEP + CI integrate / SOON | Useful isolated reconnect/fault fixtures |
| frontend/src/App.jsx; context/AuthContext.jsx; components/auth/ProtectedRoute.jsx | REFACTOR / MUST | Canonical session/status/permission UI; backend remains authority |
| frontend/src/services/api.js; oralExam.js; lectureTools.js; lectureStudy.js | REFACTOR / SOON | Canonical API config and stable feature contracts |
| frontend/src/services/oralExamResume.js; oralExamDiagnostics.js; apiDiagnostics.js; warmup.js | KEEP/REFACTOR / SOON | Preserve recovery; safe diagnostics; remove obsolete warmup only after deployment |
| frontend/src/pages/Placeholders.jsx | SPLIT/MOVE / SOON | Move real quiz/prediction features into named feature pages; preserve routes |
| frontend/src/pages/AdminPages.jsx | SPLIT / SOON | Separate admin features; external chatbot admin is distinct auth boundary |
| frontend/src/pages/OralExamPage.jsx; hooks/useOralExamVoice.js | KEEP + targeted REFACTOR / SOON | Preserve reconnect/material/report experience |
| frontend/src/pages/LectureScribePage.jsx; ChatbotPage.jsx; Auth.jsx; DashboardHome.jsx | REFACTOR incrementally / SOON | Feature state/permissions/errors; no visual rewrite |
| frontend/src/components/lectures/; components/oralExam/; components/ui/; components/layout/ | KEEP / SOON | Reuse existing feature and design primitives |
| frontend/src/pages/Landing.jsx; index.css; styles/; hooks/useLandingMotion.js; useHeroOrbit.js | KEEP / LATER | Not a production data-risk priority |
| frontend/src/test/; backend/test/; services/lecture-study/test_engine.py | KEEP + extend / MUST | Characterization and trust-boundary safety net |
| .github/workflows/ci.yml; database-maintenance.yml; render-keep-alive.yml | REFACTOR/DEPRECATE / MUST | Required checks/controlled deploy; avoid duplicate schedulers; retire keepalive later |
| frontend/vercel.json; existing package-lock.json files | KEEP through cutover | Preserve rollback/build reproducibility; remove host-specific config only after retirement |
| README.md; backend/.env.example | REFACTOR docs / SOON | Accurate architecture, variables and runbooks with names only |

External repository plans:

| Repository/path | Disposition |
|---|---|
| EduPredict/deliverable/api/main.py | REFACTOR MUST: service auth, scoped student routes, separate read from prediction write |
| EduPredict/deliverable/api/db.py; prediction_inputs.py; prediction_store.py; predictor.py; scenario_data.py; student_data.py; admin_data.py; api_support.py; schemas.py | KEEP/targeted REFACTOR: least privilege, provenance, contracts; preserve model semantics |
| EduPredict/deliverable tests/model artifacts | KEEP exact model bytes/feature order; extend parity and authorization tests |
| LectureScribe-AI/Dockerfile; render.yaml; api.py | KEEP container basis, SPLIT registry/provider/auth where necessary; persistent job state |
| LectureScribe-AI/visual_notes/store.py; api.py; worker.py | REFACTOR SOON: canonical permissions, migrations/leases, deployment-local worker removal |
| LectureScribe-AI/visual_notes/export_pdf.py; schema.py; study_notes.py; lecture_alignment.py; visual_specs.py; visual_render.py; visual_review.py | KEEP + harden: reuse study/render logic, bundle dependencies and sandbox |
| LectureScribe-AI transcript/audio/example outputs and __pycache__ | LEGACY/INVESTIGATE: exclude unnecessary build material; no data deletion until classified |
| question-generator-ai/api/api_main.py; api/config.py; core/text_extractor.py | REFACTOR MUST/SOON: service auth, portable OCR, bounds, safe exceptions, contract alignment |
| Final-Iug-Chat-Bot/Dockerfile; render.yaml; app/db.py; app/api/routers/; app/auth.py; app/rbac.py; app/vector_store.py; app/retrieval.py | KEEP + adapter/security REFACTOR: scoped gateway integration, preserve mature retrieval/data stores |

Likely new files/directories (proposals, not created): backend/src/auth/sessionService.js; identityService.js; backend/src/permissions/policy.js; backend/src/usage/; backend/src/providers/; backend/src/features/predictions/ and scenarios/; backend/src/observability/; backend/src/jobs/; backend/src/storage/; backend/src/knowledge/; frontend/src/features/quiz/, admin/, auth/; backend/test/integration/; tests/e2e/; tests/migrations/; deploy/dokploy/; backend/Dockerfile; frontend/Dockerfile; worker Dockerfiles; docs/runbooks/; .github/workflows/release.yml. Add only when a phase needs them; no mandatory directory shuffle.

## 25. Table-by-Table Database Plan

Main live database, observed counts below. Counts were separate audit observations, not one consistent migration snapshot. All data remains preserved by default. Full definitions are in the appendix.

| Table / view | Rows | Classification | Plan / priority |
|---|---:|---|---|
| students | 28,798 | KEEP + MODIFY | Protect academic identity; verified app_users linkage; legacy PIN migration; preserve IDs, names/contact/source provenance; MUST |
| app_users | 1 | KEEP + MODIFY | Canonical identities, status/session fields, role compatibility; BIGINT references; MUST |
| course_presentations | 22 | KEEP AS-IS | Preserve source/course keys; future institution mapping additively; MUST preserve |
| enrollments | 32,606 | KEEP + MODIFY | Preserve protected enrollment/demographics/results; authorized import/link only; later source/workspace provenance; MUST |
| assessments | 206 | KEEP AS-IS | Preserve course/date/weight and IDs; baseline live schema; source-write restriction; MUST preserve |
| student_assessments | 847 | KEEP + MODIFY | Preserve grades/submission evidence; audit provenance and constraints; no scenario overwrite; MUST |
| vle_sites | 6,364 | KEEP AS-IS | Preserve week bounds/course/activity metadata; MUST preserve |
| student_vle_events | 49,578 | KEEP + MODIFY | Preserve activity evidence; provenance and restricted writers; measured duplicate-index cleanup; MUST |
| predictions | 768 | KEEP + MODIFY | Preserve actual outputs; model/evidence/threshold provenance, validated ranges; separate scenario outputs; MUST |
| academic_clocks | 22 | KEEP + MODIFY | Preserve day/speed/running semantics; explicit admin scope and audit; MUST |
| edufusion_student_scenarios | 2 | KEEP + MODIFY | Hypothetical-only data; canonical user/workspace/evidence version; retain revision/stale semantics; MUST |
| edufusion_scenario_applications | 2 | DEPRECATE writes; KEEP evidence | Historical audit/reconciliation; no automatic undo/drop; MUST |
| edufusion_chat_history | 5 | MIGRATE additively | Canonical user/workspace and provenance/scope; preserve content/retention during migration; separate namespaces; MUST |
| edufusion_clock_commands | 1 | KEEP + MODIFY | Preserve idempotency/result ledger; canonical actor and audit retention; SOON |
| edufusion_lecture_jobs | 11 | KEEP + MODIFY | Preserve owner/job linkage; canonical actor/source/version, typed status where useful; MUST preserve |
| edufusion_lecture_transcripts | 5 | KEEP + MODIFY | Preserve raw/clean content/language/version and source IDs; entitlement through explicit source access; MUST preserve |
| edufusion_lecture_quizzes | 6 | KEEP + MODIFY | Preserve generated questions; source version/owner/workspace and schema version; SOON |
| edufusion_oral_exam_sessions | 23 | KEEP + MODIFY | Preserve core_evaluation/evaluation/interruptions/leases/context; canonical identity references, typed migration; MUST |
| edufusion_oral_exam_turns | 87 | KEEP AS-IS initially | Preserve questions/answers/private rubrics/citations/sequences; later source version links only; MUST preserve |
| edufusion_schema_migrations | 13 | KEEP + MODIFY | Preserve exact filenames/history; verified checksums/unique future naming; MUST |
| admin_actions | 0 | LEGACY/INVESTIGATE | Candidate audited-action store; inspect all provider callers/retention; do not drop because empty; SOON |
| chat_sessions | 0 | LEGACY/INVESTIGATE | Separate historical table from gateway history; confirm consumers and owner semantics; LATER retirement |
| system_settings | 0 | LEGACY/INVESTIGATE | Confirm provider/legacy readers; don't create a second config truth; LATER |
| demo_enrollments | 150 | LEGACY/INVESTIGATE | Real unconstrained table; determine source/consumer (batch prediction); reconcile before FK/PK; never discard by name; MUST inventory |
| prediction_base_view | view | KEEP AS-IS | Preserve enrollment/student/course/assessment aggregation contract; parity tests; MUST preserve |

Optional learning database: repository schema only; no live database/deployment was verified. The main Render instance lists only its main database and postgres, so do not assume the learning schema is there.

| Table | Classification | Plan |
|---|---|---|
| study_lectures | KEEP + MODIFY | Preserve source/version/transcripts/sections; explicit scope policy for globally deduplicated sources |
| study_members | MIGRATE additively | Canonical user/workspace membership; preserve soft removal and source entitlement |
| study_chunks | KEEP + MODIFY | Preserve versioned 384-dimensional embeddings; index generation/model metadata; never mix dimensions |
| study_jobs | KEEP + MODIFY | Reuse SKIP LOCKED/leases/retry/idempotency; central quota and worker isolation |
| study_messages | KEEP + MODIFY | Preserve owner/source/version/citations; canonical scope |
| study_quizzes | KEEP + MODIFY | Versioned source/question schema and canonical owner |
| study_attempts | KEEP + MODIFY | Preserve answers/feedback/score; ownership and retention |
| study_workers | KEEP AS-IS initially | Heartbeats/worker status; add runtime metadata only if needed |
| study_usage | MIGRATE | Reconcile into centralized usage ledger without losing historical counters |
| study_schema_migrations | KEEP + MODIFY | Preserve runner-created ledger and all four migration files; verify live manifest if enabled |

Visual-notes repository schema (live catalog unverified):

| Table | Classification | Plan |
|---|---|---|
| vn_requests | KEEP + MODIFY | Preserve approvals/cost/state/created_by; canonical actor, bounded leases, source/workspace scope |
| vn_lectures | KEEP + MODIFY | Preserve notes/reviews/version/source; validated JSON migration only after parity |
| vn_assets | KEEP + MODIFY | Preserve binary image content/hash; optional object-store move with count/checksum verification |
| vn_workers | KEEP + MODIFY | Preserve processing visibility; heartbeat/lease rules |

These tables currently use text JSON/timestamps in the shared SQLite/Postgres schema and lack the full relational constraints expected in the target. Do not perform a wholesale type conversion during hosting migration; baseline and test first.

Mongo/Qdrant are also part of the data plan: inventory every main/uploaded/runtime collection and index, user/session/file catalog and ACL, plus Qdrant collection/alias/vector configuration. Inspected chatbot code uses separate collections for uploaded JSON files. Exact live collection/record inventory was unavailable; classify as **KEEP + INVESTIGATE** for migration, not disposable cache. Preserve source data even if vectors can be regenerated.

New tables are proposals: auth_sessions, account_action_tokens, workspaces, workspace_memberships, usage_reservations/events/counters, sources/documents/document_versions/embedding_indexes/generated_artifacts. Reuse existing equivalents when inspection during implementation shows a suitable contract; do not create redundant tables automatically.

## 26. Production Migration Plan

This is an execution runbook proposal; no step below was performed against production.

### Gate A — Scope and readiness

Freeze the intended release SHA/image digests/config manifest. Resolve all critical findings and cutover-blocking high findings; record remaining accepted risks explicitly. Confirm current service URLs/revisions/state, target host/version/resources, selected private same-VPS PostgreSQL 18 configuration and off-server recovery proof, storage costs, responsible operator and maintenance communications. Obtain live catalogs/backups for provider stores that were inaccessible in this audit. A “complete platform migration” cannot be declared without them.

### Gate B — Staging and rehearsal

Provision an isolated target in later authorized work. Use staging domains, valid TLS, independent secrets and sanitized/synthetic data. Restore complete state into isolated stores where required. Disable production webhooks/callbacks/email/cron and paid model calls by default. Execute full feature/permission/reconnect/PDF/model parity tests and timed failure/restore rehearsal. Record measured RTO, upload/render resource peaks and capacity headroom.

### Gate C — Database move, if required

Plan the selected same-VPS PostgreSQL 18 migration separately from identity changes and DNS switching. Existing Render hosting/database can provide a separately authorized temporary bridge while recovery and private connectivity are proven. Do not expose the target DB publicly for that bridge. Select the sequence from measured private connectivity, restore duration and the Oct 28 deadline; no migration is authorized by this document.

Enumerate and fence all writers: both gateways, EduPredict, preview builds, workers, local visual-notes computers, scheduled jobs, cleanup and callbacks. Stop new paid/long-running work early; drain active exams and jobs. Preserve callback deliveries via durable holding/retry or keep the old endpoint available under a tested strategy. Take the final consistent backup and comparison manifest. Restore, verify every table/schema/sequence/FK/hash, then enable a single target writer set. Keep source fenced and retained.

### Gate D — Application traffic switch

Build frontend using reviewed canonical URLs. Verify new API and WSS via staging/target routing with final config. Configure exact CORS/callback endpoints, service credentials, object downloads and health checks. After TTL preparation and certificate validation, change only intended DNS records in a future approved operation. Monitor requests reaching old and new endpoints; DNS caches/stale tabs can outlive TTL. Keep compatibility routes or forwarding with one authoritative data writer.

Enable schedules once, then workers in bounded order, then new user admission. Run authorized synthetic smoke tests: student/admin login; lecture job/transcript; lecture quiz/oral; oral reconnect/grade/feedback; actual prediction; hypothetical scenario with source invariance; chat ownership; admin permissions; PDF if included in release scope. Do not generate artificial production grades or modify real academic records to smoke-test.

### Gate E — Stabilize and retire

Observe at least a defined business-use window (proposed 48–72 hours, adjusted to actual traffic and job duration) with no unexplained errors/data discrepancies, normal provider cost and successful backups. Reconcile all outstanding jobs/callbacks and counters. Keep old infrastructure/data through an agreed rollback retention window, proposed 7–14 days unless privacy/cost policy dictates otherwise. Decommission only after consumer and restore checks; remove old DNS/credentials/URLs deliberately.

## 27. Rollback Plan

| Failure point | Safe rollback |
|---|---|
| Before target accepts writes | Keep source authoritative; revert application/DNS/config if changed; discard/rebuild target only under controlled process |
| New app fails, same authoritative DB with backward-compatible schema | Roll back image/config to tested prior release; keep expanded schema; stop/reconcile incompatible jobs |
| DB cutover complete but no target writes | Fence target, verify no writes occurred, reconnect old source under controlled writer switch |
| Target has accepted writes | Freeze all writers first. Do NOT simply point back to stale source. Export/replay or restore target's latest authoritative state into recovery/source, verify differences and integrity, then switch one writer set |
| Data corruption suspected | Stop unsafe paths; preserve forensic copies/logs; recover to isolated PITR point, compare/reconcile legitimate later writes with data-owner approval |
| Dokploy server lost | Follow section 22 off-host recovery; prevent old host rejoining as a writer |

Rollback triggers: ownership/privacy failure, source-record mutation, unexplained count/hash/integrity mismatch, inability to authenticate critical roles, sustained unacceptable API/WS/job failure, missing state or broken backup. Operational thresholds must be set from the staging baseline and named before launch, not invented during an incident.

Never use destructive down migrations as the default rollback. Additive schemas remain; destructive removal waits until old readers are retired. Identity migration retains aliases and verified mapping; quota migration retains original ledger history; vector migration retains old collection/alias target; PDF rollback selects prior template version.

Keep a release manifest containing old/new image digests, config-key names/version IDs, DNS records/TTL, schema ledger/checksums, backup IDs/checksums and exact writer-fencing/re-enable sequence. Secrets are referenced, not embedded. One operator coordinates go/no-go and records decisions.

## 28. Risks

| Risk | Priority / mitigation |
|---|---|
| Free database expiry before foundation work finishes | MUST: continuity decision before 2026-10-28; a separately authorized extension of the existing Render instance or rehearsed Dokploy cutover may precede later phases |
| Hidden provider state/local processing computer | MUST: complete service/store/worker inventory before claiming full migration |
| Source records already affected by scenarios | MUST: preserve two application records and reconcile with trusted source; no automatic reversal |
| Credential migration lockout or owner reassignment | MUST: verified mapping, collision scans, resumable batches and dual compatibility |
| Schema/test mismatch | MUST: real PG18 restored-schema tests, not only bootstrap/PGlite |
| Preview or old gateway remains a writer | MUST: independent credentials, explicit fencing and consumer inventory |
| Provider privacy/cost leakage | MUST: scope-aware history, outbound policy, quotas and error redaction |
| Multi-store consistency and callback loss | MUST: coordinated freeze/drain, durable retry/idempotency, cross-store manifest |
| Single-host resource contention/failure | MUST: separate durable data, bounded workers, measured capacity and restore drills |
| Model/retrieval behavior changes during migration | MUST: pin artifacts/embeddings/dependencies and numerical/citation parity |
| DNS/TLS/stale browser split traffic | MUST: staging domains, TTL lead time, compatible old routes and one writer set |
| Backup exists but cannot restore | MUST: off-host key custody and repeated restore tests |
| Overengineering delays real safeguards | SOON: modular monolith, code-defined permissions, reuse existing queues/engines |
| Dependency vulnerabilities | SOON/MUST if exploitable: retain CI audits, image scans and patch review; no vulnerability-free claim from this audit |

Audit limitations: full live provider configs and all non-main data stores were inaccessible; production Render health probes returned 403; no authenticated browser walkthrough, load test, live destructive/security exploit test, actual restore or historical secret scan occurred. Main catalog/aggregate queries were read-only and did not expose private rows. Local test results apply to the stated local revision, supplemented by deployed-source inspection and CI evidence. Open items are preconditions, not permission to assume safe defaults.

## 29. Definition of Done

For the **future foundation and migration**, completion requires:

- No ordinary user/scenario path mutates grades, assessments, activity, enrollment or actual prediction evidence.
- One canonical identity/session policy, working revocation/account state, verified legacy mapping and enforced role/resource/course scope.
- Anonymous/direct-provider and cross-owner access denied; academic/lecture history cannot leak through public/general chat paths.
- Fresh and restored-production schemas reconcile; every table/store is classified, backed up and integrity-verified; applied migration history preserved.
- Product quotas, HTTP limits and global worker concurrency are distinct and tested under retries/restarts.
- All enabled features pass the section 15 safety matrix through target TLS/Traefik/WSS; model/grade semantics preserved.
- Secrets/preview isolation, private provider/database networking, safe logs and operational alerts are verified.
- Production migrations are reviewed, backed up, serialized and independent of application startup.
- Complete-platform state includes main/learning/visual-note PG, Mongo/Qdrant, uploads/assets/model artifacts and secrets, with measured recovery.
- New production traffic has one authoritative writer set, no unexplained data mismatch, accepted operational metrics and a tested rollback decision tree.
- Old infrastructure is retired only after observation/retention/consumer checks; recovery artifacts remain independently accessible.

For **this audit deliverable**, completion means the requested plan/evidence is written, verification boundaries are explicit, the repository remains unchanged, and implementation stops here. It does not mean the future production criteria have already been met.

## 30. Recommended Next Action

Review Phase 0 and Phase 1 as the first implementation package: protect academic source data and provider/privacy boundaries, secure database continuity before October 28, and prove restore/schema parity. Keep the initial package small and separately reviewable. After that, proceed through the dependency order in section 23; postpone organization features, retrieval restructuring and PDF expansion until the safeguards exist.

**Concise Recommended Execution Order:** baseline/backup/expiry decision → academic/provider/privacy fixes → production-schema and CI gates → identity/revocation/quotas → container/observability staging → rehearsed state migration → application/DNS cutover → workspace/retrieval/PDF → measured retirement/scaling.

No implementation has been authorized by this report. Stop after delivering it and wait for the user's implementation instructions.
