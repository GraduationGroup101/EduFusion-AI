# Phase 0/1 implementation and review report

> **Dated evidence — retained for audit.** Host choices, migration inventories, readiness verdicts and observations below apply to the named revision/date, not automatically to current Staging. See [current architecture](../current-architecture.md) for the OVH/API deployment decision, subsequent evidence and incomplete pilot work. Historical values are preserved.

Operational follow-up (2026-10-09): see [Phase 0 operational gates](PHASE_0_OPERATIONAL_GATES_REPORT.md) for final available remote CI, refreshed live read-only evidence, remaining blockers and conditional coordinated release order. The selected eventual primary is [same-VPS PostgreSQL 18 inside Dokploy](POSTGRESQL_TARGET_DECISION.md); native backup and isolated restore remain UNVERIFIED. This implementation report retains its original source-change/test evidence.

Scope: the approved Phase 0 technical baseline and Phase 1 security containment only. Five review branches are prepared. No PR has been merged, nothing has been deployed, no live infrastructure/environment/DNS setting has changed, and no production SQL mutation or migration has been executed. Operational Phase 0 recovery/continuity gates remain incomplete; this is not a production-readiness certificate.

## 1. Confirmed findings

- A student's hypothetical scenario could mutate authoritative activity/assessment rows and actual predictions. Both the HTTP apply route and underlying helper are now disabled without deleting historical evidence.
- EduPredict trusted unauthenticated student path IDs; prediction GET also saved a prediction. Trusted gateway authentication, actor binding and explicit POST persistence now separate these boundaries.
- General chat forwarded private academic/legacy history. Explicit server provenance/scope and a private-context boundary now filter history; the general router rejects lecture session identifiers.
- Public signup accepted academic identity/course input and inserted institutional source records. Public academic registration is now closed; existing student/admin login remains supported.
- Quiz generation and lecture job ingress lacked mandatory trusted gateway credentials. The providers and main gateway now fail closed. Chatbot has a separately authenticated public-knowledge gateway without elevating guest privileges.
- Advisors shared unscoped cross-student administrator access. Global academic/admin routes and assistant queries are now admin-only; no full RBAC or institution model was built.

## 2. Root causes

Simulation and source-record mutation were coupled; provider URLs were mistaken for authorization; prediction calculation and persistence shared a handler; history lacked a trusted scope; enrollment creation was part of public authentication; and advisor privileges had no assignment boundary. Changes target those concrete paths, retaining existing React, owners, academic schema, pipelines, AI evaluation and model algorithms.

## 3. Files changed

Exact paths are listed below per repository. Existing migration SQL, model artifacts, numerical fixtures, training/import scripts, Oral Exam implementation and infrastructure workflows are unchanged. Oral Exam test modification only installs fake service credentials for existing cross-tool regressions. The baseline evidence includes all five pre-change source SHAs, schema/migration manifest, conservative SQL writer inventory, provider/state inventory, aggregate counts and FK checks.

### EduFusion-AI

- `backend/package-lock.json`
- `backend/src/academicAssistant/index.js`
- `backend/src/config.js`
- `backend/src/db/appStore.js`
- `backend/src/db/scenarioActual.js`
- `backend/src/lib/chatScope.js`
- `backend/src/lib/lectureScribe.js`
- `backend/src/lib/providerAuth.js`
- `backend/src/routes/admin.js`
- `backend/src/routes/auth.js`
- `backend/src/routes/chatbot.js`
- `backend/src/routes/dashboard.js`
- `backend/src/routes/lectureScribe.js`
- `backend/src/routes/questionGenerator.js`
- `backend/src/routes/student.js`
- `backend/test/academicAssistant.test.js`
- `backend/test/chatScope.test.js`
- `backend/test/chatbotRoute.test.js`
- `backend/test/helpers/serviceKeys.js`
- `backend/test/lectureLibrary.test.js`
- `backend/test/lectureStudy.test.js`
- `backend/test/lectureTools.test.js`
- `backend/test/oralExamLifecycle.test.js`
- `backend/test/platform.test.js`
- `backend/test/providerAuth.test.js`
- `backend/vercel.json`
- `docs/security/PHASE_0_1_BASELINE.md`
- `docs/security/PHASE_0_1_IMPLEMENTATION_REPORT.md`
- `docs/security/baseline/counts-2026-10-08.json`
- `docs/security/baseline/integrity-2026-10-08.json`
- `docs/security/baseline/schema-2026-10-08.json`
- `docs/security/baseline/source-and-migrations.json`
- `docs/security/baseline/sql-writer-locations.csv`
- `frontend/src/App.jsx`
- `frontend/src/components/edupredict/ScenarioResults.jsx`
- `frontend/src/components/layout/Sidebar.jsx`
- `frontend/src/pages/Auth.jsx`
- `frontend/src/pages/DashboardHome.jsx`
- `frontend/src/pages/StudentPredictionPage.jsx`
- `frontend/src/services/api.js`
- `frontend/src/test/DashboardHome.test.jsx`
- `frontend/src/test/StudentPredictionPage.test.jsx`
- `frontend/src/test/UxWalkthrough.test.jsx`
- `frontend/src/test/api.test.js`
- `frontend/vercel.json`
- `vercel.json`

### EduPredict

- `deliverable/api/main.py`
- `deliverable/api/service_auth.py`
- `deliverable/tests/conftest.py`
- `deliverable/tests/fixtures/openapi.json`
- `deliverable/tests/service_client.py`
- `deliverable/tests/test_api.py`
- `deliverable/tests/test_http_contract.py`
- `deliverable/tests/test_prediction_contract.py`
- `deliverable/tests/test_scenario.py`
- `deliverable/tests/test_service_auth.py`
- `docs/PHASE_1_SERVICE_BOUNDARY.md`

### quiz

- `api/api_main.py`
- `api/service_auth.py`
- `docs/PHASE_1_SERVICE_BOUNDARY.md`
- `tests/test_service_auth.py`

### lecture

- `api.py`
- `docs/PHASE_1_SERVICE_BOUNDARY.md`
- `tests/test_api_contract.py`
- `tests/test_api_pipeline_integration.py`
- `tests/test_api_rate_limit.py`

### chat

- `app/api/routers/chat.py`
- `app/api/service_auth.py`
- `docs/PHASE_1_SERVICE_BOUNDARY.md`
- `tests/__init__.py`
- `tests/test_gateway_service_auth.py`


## 4. Migrations

**None added, edited, applied or rolled back.** New chat scope/provenance fields live in existing message JSONB and are added only to future exchanges. The 13 academic and four optional study-store SQL files remain byte-identical to their source baselines. Migration ledger names match; historical applied-file checksum equivalence is UNVERIFIED because the ledger does not record checksums.

## 5. Security fixes

The retired `/actual` route returns 403 after existing student authentication, and the helper cannot execute DB queries. Student/foreign/admin attempts cannot apply a scenario. Scenario create/evaluate/delete/plan adoption still touch only scenario state.

EduPredict, quiz and chatbot gateway credentials are distinct server-only secrets with minimum configured length 32. EduPredict additionally verifies a trusted student path-ID claim or admin actor; generic prediction/batch routes require admin. Main derives claims from its authenticated user, ignores forged browser headers, and never sends service credentials in frontend code. Existing predictor admin-key routes remain separately protected. Lecture jobs use existing gateway key authentication for list/create/detail/transcript; main refuses provider work with an absent/short key. Callback signatures, opaque gateway user IDs and ownership checks remain intact.

General chat forwards only complete explicitly general/public-provenance exchanges after the last private/unknown turn. Old/private exchanges stay stored for their owner. Reserved lecture history cannot be read, appended or deleted through the general endpoint. Provider gateway uses the same public-only guest catalog ACL and stateless history; intentional standalone public guest routes remain available.

Public academic signup cannot create or claim students/enrollments. UI explains that existing institutional accounts should sign in. Admin functionality stays available to existing admins; advisors retain learning tools but cannot read global academic dashboards/cross-student assistant data or mutate academic clocks. No future permission tables were added.

The backend transitive proxy-addr lockfile entry is patched to 2.0.8. Backend and frontend production dependency audits report zero vulnerabilities. This does not certify all Python dependencies or development dependencies as vulnerability-free.

User-approved Vercel `git.deploymentEnabled` exclusions apply only to `codex/phase-0-1-security-foundation` at repository/frontend/backend roots. Static checks verify exact branch maps and unchanged frontend rewrites; main and other branches retain default behavior. Live linked-project configuration remains UNVERIFIED. A read-only Render recheck confirms accessible main/frontend/EduPredict services track main with PR previews off; backend auto-deploy is off, while frontend and EduPredict/main auto-deploy on commits. Other provider workspaces/custom automations remain UNVERIFIED. No live Vercel/Render setting or deployment command was used.

## 6. Regression tests added/adjusted

- Protected source-table invariance for all hypothetical operations and retired apply/helper calls, including historical application preservation and foreign ownership.
- Main unauthorized/foreign student and advisor rejection; forged browser service/actor headers cannot override trusted gateway headers.
- Prediction cache/GET read-only behavior and explicit POST refresh; provider GET never calls save_prediction, POST does; scenario evaluation cannot save actual predictions.
- Chat public suffix/provenance filtering, unknown legacy context exclusion, reserved lecture namespace, owner isolation and no anonymous provider fallback.
- Registration rejects client identity/course input without academic writes; existing student/admin login and account behavior continue.
- Main and provider fail-closed missing/wrong service credentials; valid provider behavior, public liveness, quiz count/cleanup and lecture rate/queue/pipeline/callback behavior.
- Frontend removal of Apply/Save as Actual, closed signup, advisor dashboard behavior and GET-versus-POST API adapter behavior without provider headers.
- Existing Oral Exam reconnect/lifecycle/grading/feedback suite and lecture tools/study regressions run in the complete main validation.

## 7. Validation results

| Repository/check | Final local result |
|---|---|
| Main `npm run check` | PASS: backend/frontend ESLint, 279 backend tests, 171 frontend tests, frontend production build |
| Main Python lecture-study tests | PASS: 15 tests |
| Main final targeted platform tests | PASS: 25 tests, including forged browser headers |
| Main production npm audits | PASS: backend 0 and frontend 0 vulnerabilities |
| Vercel config + Git whitespace | PASS: exact review branch only; other config unchanged; `git diff --check` all five repositories |
| EduPredict full deliverable suite | PASS: 149 tests |
| EduPredict equivalence audit | PASS: 120 cases, exact feature DataFrames, raw probabilities, full responses/batch; all 12 predictor ASTs and database SQL literals unchanged |
| Quiz full available suite | PASS: 5 new route-level tests; baseline had no tests/CI |
| LectureScribe targeted API/pipeline/rate contracts | PASS: 60 tests plus 3 subtests |
| LectureScribe complete existing suite | 467 passed, 3 failed, 9 skipped, 155 subtests passed |
| LectureScribe unchanged-source failure reproduction | Same 3 failures reproduced at baseline SHA in the same isolated environment |
| Chatbot full suite | PASS: 762 tests; 2 skipped |
| Chatbot golden RAG contracts | PASS: 54 tests |
| Chatbot compilation and CI production startup policy | PASS: compileall and isolated configuration/startup assertion; no external production service was contacted |

An unexpected existing Vercel integration on the chatbot repository created a Preview deployment record for its review commit. GitHub deployment status explicitly reports **failure / "Deployment was blocked"**; the Vercel commit status points to team membership authorization. No successful preview deployment is recorded, no production deployment was requested, and no further provider pushes or live changes were made. Provider preview automation must be suppressed/verified before future branch updates; the approved Vercel exclusions cover the main EduFusion branch only. The failed hosting check is distinct from the passing chatbot GitHub Actions tests.

Local runtime is Windows, Node 22 and Python 3.10. Quiz and LectureScribe use separate virtual environments from their repository requirements to avoid ambient dependency conflicts. GitHub Ubuntu CI passed for EduPredict (Python 3.11.9, full tests and equivalence) and chatbot (Python 3.11, full/golden tests and production smoke). Main CI is pending until its PR is opened; quiz and lecture have no existing CI. Do not infer remote main results from local results. Existing main CI and provider CI were not changed. Live end-to-end/staging tests were not run under the no-deploy constraint. Skipped tests are not evidence of verified behavior.

LectureScribe baseline failures:

1. `test_visual_notes_phase5.py::ApiTests::test_old_routes_are_unchanged`: current unpinned FastAPI exposes `_IncludedRouter` without `.path` in this inspection test.
2. `test_visual_notes_review_fixes.py::SemanticChangeTests::test_a_parked_cursor_with_a_recorder_halo_is_not_an_edit`: expected two figures; baseline returns one.
3. `test_visual_notes_review_fixes.py::SemanticChangeTests::test_going_to_another_slide_and_back_is_not_cursor_movement`: expected two figures; baseline returns one.

All three fail on untouched baseline source with the same environment. No visual algorithm/test expectation was changed to hide them. They remain explicit release gates for the provider owner. Numerical parity preserves model SHA-256 `29dcd923ff9024a9966f84c8c9f5ff5fca71d0f6daf94d75fc498a9d2ae35757`; no numerical golden fixture was rewritten.

## 8. Behavior and compatibility impact

Existing legitimate students/admins can sign in without credential resets; academic records, ownership and historical applications are retained. Hypothetical tools remain functional but cannot become actual evidence. Old actual callers receive 403. Existing GET `force` query remains read-only; browser regeneration uses POST. Direct unauthenticated provider callers lose access; they must use a trusted backend. Advisors lose unsupported global academic/admin access. Public enrollment signup is deliberately unavailable pending later identity/provisioning design. Private and old unclassified history no longer influences general answers; it remains owner-readable in its proper flow.

The main PR depends on all four provider changes. Hard-gated predictor/quiz/lecture providers require coordinated gateway keys/releases and cannot be deployed independently with the old gateway while assuming uninterrupted service. New chatbot gateway is additive and may be released before main. No anonymous fallback is provided.

## 9. Remaining risks

Shared powerful DB ownership remains; application boundaries do not replace eventual tested least-privilege database roles/private ingress. Provider key custody/rotation and hosting deployment policies require operator verification. Legacy historical application effects need an academic owner review, never automatic repair. Lecture visual baseline failures/dependency reproducibility remain unresolved. Metadata filtering cannot retract content already sent before this package. The database expiry/retention risk identified by the approved audit still needs a continuity decision. Development/Python dependency audits and real provider availability are not certified by npm production audits.

## 10. UNVERIFIED items and operational gates

The detailed table is in `PHASE_0_1_BASELINE.md`: independent encrypted full backups, successful isolated restore and schema/sequence/count/hash parity, full grants/functions/extensions export, applied migration contents, named state-store/recovery owners, Mongo/vector/lecture files/visual notes/optional study-store recovery, managed PG continuity/expiry decision, deployed source revisions, real key strength/custody, private ingress/database grant separation, quiz proxy Host handling, Vercel linked roots/secret separation and merge-triggered deployment safeguards, main GitHub CI, and real isolated staging workflows. No evidence was fabricated to mark them complete.

## 11. Rollback procedure

There is no SQL rollback or academic repair for this package. Before any later release, keep a verified independent backup and rehearse recovery. If integration fails, pause affected tools and retain authenticated boundaries; restore a compatible gateway/provider build with the same security fixes, then revert presentation independently if useful. Never blindly revert the entire package to anonymous APIs, open institutional signup, apply-as-actual or GET persistence. Keep historical source records/applications and additive JSONB fields. A data incident requires freezing affected writers, preserving evidence and owner-approved restore/correction; never overwrite current records with a stale backup just to roll back code.

## 12. PR dependencies and safe merge/deployment order

| Review artifact | Dependency |
|---|---|
| Main EduFusion PR containing this report, branch `codex/phase-0-1-security-foundation` | Requires all four provider contracts below |
| [EduPredict #5](https://github.com/nezarYousef/EduPredict/pull/5) | Trusted actor headers and explicit prediction POST; commit `8dcb44db04d4a734905eace59d1f8acea686cc6c` |
| [Quiz Generator #1](https://github.com/GraduationGroup101/question-generator-ai/pull/1) | Service-authenticated generation; commit `f72f29a58a3d53ded14970edada963e52df6f3d6` |
| [LectureScribe #49](https://github.com/GraduationGroup101/LectureScribe-AI/pull/49) | Mandatory gateway credential for jobs/transcripts; commit `f50ee8cc4919313d372aa2b2244eaf5646a7d2e6` |
| [Chatbot #10](https://github.com/BasemDaqarem/Final-Iug-Chat-Bot/pull/10) | Additive authenticated public-knowledge gateway; commit `658574ec0795cbb695f2ec0c03b3b58cb793a515` |

These are review artifacts, not authorization to merge or deploy. Safe source order: review all contracts together; after separate authorization and control of merge-triggered deployment, merge focused provider PRs first, then the main PR. Before any deployment, resolve Phase 0 continuity/recovery gates, test least-privilege/network/host assumptions and configure matching distinct keys in an isolated environment. The additive chatbot route can be released first. Release predictor/quiz/lecture plus gateway in a controlled maintenance window with affected tools paused; release frontend after compatible backend/provider contracts, smoke all required workflows, then re-enable tools. Do not release hard-gated providers alone against an old anonymous gateway.

## 13. Is Phase 2 safe to begin?

**No.** Phase 1 code containment is prepared for review, but Phase 0 operational Definition of Done is not met, provider baseline failures remain, and coordinated staging/main remote CI verification is pending. Complete the documented operational gates and review/approve these PRs before authorizing Phase 2. No Phase 2 implementation has begun.
