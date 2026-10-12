# Dokploy preparation publication review — 2026-10-12

**Preparation only. Nothing pushed, merged, deployed, provisioned or changed in production. Linux container execution remains UNVERIFIED.** This review supplements PREPARATION_REPORT.md; it does not replace Astra's roadmap or close operational Phase 0.

## Publication decision

All five local branches are codex/dokploy-staging-preparation. SAFE TO PUSH below means publication under the audited native Git triggers, subject to separate user approval; it does not mean staging or production is ready. A hosted build has not run for these unpublished commits.

| Repository | Exact merged-main baseline | Publication verdict | Evidence / limitation |
|---|---|---|---|
| GraduationGroup101/EduFusion-AI | 202e095c9ceaa937899ec4bad72a060bd7113492 | SAFE TO PUSH for audited native Git integrations | Render frontend main/commit/previews Off; backend main/auto-deploy Off/previews Off. All three Vercel config locations exclude only this review branch, retaining previous exclusions. Official git-property schema and exact config-preservation tests pass. Hosting connector does not expose custom config paths or post-push evaluation; no absolute guarantee about undisclosed external hooks. |
| GraduationGroup101/LectureScribe-AI | baab7ef488ff78e7cc10dc0398445a19a8196b38 | BLOCKED | Historical owner evidence says main, previews Off. Current service is outside connected workspace; fresh trigger/hook state cannot be independently established. Browser regression results and Linux container gates also remain unresolved. |
| BasemDaqarem/Final-Iug-Chat-Bot | 16e2a9b5c5c597ff4294e6a7caffe55d3852d149 | BLOCKED | Actual provider hosting triggers unavailable. Connected Vercel chatbot project is nezarYousef/Final-Iug-Chat-Bot-N, a different fork. Root Vercel branch exclusion is prepared, but cannot certify Render or other accounts. |
| nezarYousef/EduPredict | b92197d1851e514c901176a94762836495698d8f | SAFE TO PUSH for audited native Git integrations | Connected Render main/commit/previews Off; no deployment job on review-branch push. |
| nezarYousef/question-generator-ai (private) | d357100c56a7f3491b3265330bbfb8b1aa4de6b3 | SAFE TO PUSH for audited native Git integrations | Repository access verified, not assumed. Connected Render main/auto-deploy Off/previews Off. |

Remote main refs matched these baselines during this review. Current local review commits and all changed paths are recorded in publication-evidence.json. External GitHub Apps/hooks that the available integrations cannot enumerate remain UNVERIFIED. Do not interpret this report as authorization to push.

## Concrete findings and fixes

1. **Backend image boot failure (high):** readiness imports enumerate backend/migrations at module load. The candidate image omitted that directory and failed with ENOENT. Include unchanged SQL reference files; omit the migration runner/scripts. A local image-layout simulation reproduced the failure and passed after the fix. CMD remains node src/index.js. New Linux smoke starts against an empty synthetic database, expects readiness 503 and proves no public tables appeared.
2. **Lecture implicit schema creation (high):** existing Store initialization executed CREATE TABLE/INDEX. Dokploy now explicitly sets VISUAL_NOTES_AUTO_INIT_SCHEMA=false in the image and both Compose units. It checks existing tables with SELECT only and fails closed for missing schema. Unset legacy behavior remains compatible; no SQL schema or applied migration changed. Four unit regressions and an actual PostgreSQL 18 read-only connection validate the policy. Explicit fixture setup uses true only in disposable CI.
3. **Lecture dangling persistent aliases (medium):** create OutputForWhisper, OutputForOllama and downloads targets before creating legacy aliases. Restored volumes must already contain these owned directories; no automatic destructive repair is introduced.
4. **Review-branch previews (high):** exact false Vercel git.deploymentEnabled entry added to main/root, backend, frontend and Chatbot root configs. Other properties and main/other-branch behavior remain identical to the pre-review files. No overlapping true rules. Only the official git subschema was validated: the current full downloaded schema has an unrelated mixed-draft metaschema error, so full-schema validation is not claimed.
5. **Missing executable Linux evidence (high):** build-only workflows now validate resolved synthetic Compose and exercise runtime dependencies/auth contracts. Both existing CI and container CI run on the exact review branch, without requiring merge. The release workflow remains a .disabled file.
6. **Credential forwarding in dormant release helper (medium):** reject HTTP redirects rather than forward a future API key to another origin; regression covers 301/302/303/307/308. No release API was called.
7. **Quiz native OCR fixture dependency (medium):** add DejaVu fonts to the image and require native OCR tests instead of silently skipping missing tools in container CI.

The live Render backend still reports startCommand npm run migrate && npm start. It was NOT changed. The migration-free claim applies to the prepared Dokploy runtime, not current production. A future authorized release must select the new container CMD and never copy that legacy start override.

## Container/config audit

Eleven independent Compose manifests were parsed and fully resolved against fresh temporary synthetic env files. The validator never loads a real repository .env. Private databases/providers publish no host ports; only frontend joins ingress. Environment-scoped external networks/volumes are required, so a missing named store cannot silently become an empty replacement. PostgreSQL 18 uses /var/lib/postgresql. Existing Mongo/Qdrant/Lecture state must be exported, inventoried and restored before provider activation. Immutable application digests, restart policy, health checks and resource ceilings are specified. Optional workers require approved-worker profiles.

Frontend same-origin /api routes through Nginx to the secured backend, including WebSocket upgrades and long requests; TRUST_PROXY=2 matches Traefik → Nginx → Express only. TLS/client-IP spoofing/WSS behavior still requires the target proxy. Preserve HMAC callback and provider service-key contracts; no browser credentials, auth bypass or academic writer is added.

New/delta files were screened for private keys, credential signatures, plaintext dumps, backups, binary/provider state and academic records, with manual path/diff review. No such material was added. This is a delta assessment, not certification of all historical Git contents. Test-image contexts use allowlists; production contexts exclude private state. See publication-evidence.json for exact paths and scan scope.

## Linux CI prepared (not executed)

- Ubuntu 24.04, pinned actions, contents: read, checkout credentials not persisted, bounded jobs, no production secrets or registry publication. No Dokploy API, deploy webhook or production migration step.
- Main: production frontend/backend/migrator images; internal PG18 fixture; empty-schema startup; frontend health/SPA/API proxy; rejected unauthenticated API and forged-origin WebSocket request; migrator defaults to refusal. Qdrant wrapper health runs separately. Optional study-worker build is manual opt-in because of large ML dependencies.
- Lecture: production and derived test images; non-root Chromium with sandbox enabled, native imports, existing PDF DOM/language tests, service authentication/owner isolation, actual isolated PG18 tests and read-only prepared-schema startup. Public CDN access is allowed only for synthetic rendering fixtures; no paid AI generation or private lecture content.
- Predict: production image plus derived tests, full existing suite and native LightGBM parity/model checks, no outbound network. No model/feature-order/numerical changes.
- Quiz: auth/host boundaries and synthetic native PDF/OCR extraction, no outbound network. Missing OCR runtime is a failure in CI.
- Chatbot: derived tests of gateway service authentication/scope plus native dependency checks; in-memory sessions and temporary index state. Real Mongo/Qdrant RAG compatibility is not proved by these mocks.
- Always-cleanup targets only named CI fixtures. No volume prune or production state reuse. Existing scheduled maintenance workflows are unchanged and must not be manually dispatched for this review.

Local Actionlint passes active and disabled workflow files; shellcheck and pyflakes were unavailable and disabled explicitly. Offline Compose parsing and YAML lint are not Linux build results. This workstation has no usable Docker engine/WSL; workflows must run remotely after safe publication approval. No green check is fabricated.

## Actual local results

| Check | Result |
|---|---|
| New deployment/publication guards | 57 passed: main 26, Lecture 9, Chat 8, Predict 7, Quiz 7 |
| Synthetic resolved Compose | All 11 passed |
| Workflow Actionlint | All five repositories passed; shellcheck/pyflakes unavailable |
| Backend image-layout import | Reproduced ENOENT before fix; passed after including SQL references |
| Lecture startup policy | Red: 2 failures before fix; green: 4 passed |
| Isolated PostgreSQL 18 | 30 passed; separate read-only Store initialization passed; fixture stopped |
| Lecture complete suite | **Not green:** 478 passed, 165 subtests passed, 8 skipped, 1 failed, 3 setup errors (453.75s) |
| Isolated rerun of four browser cases | 4 passed in 102.00s; does not erase full-suite failure |
| Real Linux builds/container smoke | UNVERIFIED, prepared but not run |

Full-suite issues: ReaderLanguageTests setup dereferenced a missing .vn-sheet element after readiness waiting (three cases); UnalignedDomTests.test_unaligned_speech_is_shown_in_time_order timed out. Renderer, frontend reader and affected tests have no diff against merged main. CDN/browser timing is a hypothesis, not a proven cause. No retry loop, sandbox bypass or feature disable was added. Linux full-suite and container gates must run and browser reliability must be resolved before staging acceptance. Seven skipped PG cases ran in the separate PG18 suite; the remaining skip requires unavailable private L01/L08 fixtures, which were not imported.

Earlier preparation results (see validation-evidence.json) are historical: main lint/build and 279 backend/176 frontend tests; Chat 762 with 2 skips; Predict 149 plus 120 numerical parity cases; Quiz 55 with 2 skips. They are not represented as fresh Linux executions. Source model semantics and academic-write protections were not changed in this review.

## Actual-host gates

Run on the intended Ubuntu VPS before staging acceptance: Chromium sandbox/AppArmor under final Docker security settings; complete PDF/OCR output; TLS/forwarded-header spoof resistance; Oral Exam WSS reconnect/drain/grading; volume UID/permissions and restart persistence; all-store restore including Linux collation/sequence/ledger verification; callback reachability and matching service credentials; controlled synthetic five-tool integration; concurrency/load and disk pressure; backup/restore timing and alert delivery. Source-compatible Mongo/Qdrant versions and existing provider state custody remain blockers. Optional local Whisper/Ollama/study-worker modes require separate packaging/resource parity checks.

## Capacity and continuity

Recommend provisionally 8 vCPU / 32 GiB RAM / 400 GB NVMe, Ubuntu 24.04 amd64, hosted AI modes. Core configured memory ceilings total 14.75 GiB; limits are not measurements. No Linux runtime peak memory, CPU throughput, image size or full state size was measured here. Build off-host; assume 8–12 GiB free RAM and 40–60 GB scratch if a serialized VPS build is later authorized. Optional local models can require 64 GiB/GPU and are not certified. See VPS_SIZING.md for storage formula and lower-bound qualifications.

Render PostgreSQL expiry remains October 28, 2026 at 19:34:52.070797 UTC. Decide continuity by October 21 and verify by October 26. If migration gates cannot pass, request a separately authorized continuity extension; do not rush a multi-provider move. The verified encrypted October 10 backup and independent copy were untouched. Recurring encrypted off-server backups, freshness monitoring, monthly isolated restores, provider-state recovery and expiry continuity still prevent Phase 0 completion.

## First staging order and rollback

After separate approvals and green CI: pin images/dependencies → restrict host/ingress and create reviewed networks/volumes → isolated PostgreSQL/Mongo/Qdrant and explicitly prepared synthetic schemas → verify state/restore gates → Predict and Quiz → Lecture and Chatbot → secured backend → frontend → full TLS/WSS/tool/recovery validation → separately approved workers. No production auto-deploy, hooks or schedules are enabled.

Drain active exams/jobs before replacing a single stateful application. Roll back only its immutable image/config to a demonstrated secured compatible set, retaining stores/volumes. Do not restore old academic-writing behavior or restore a database merely because an image fails. Do not switch between writer databases after new writes without fencing/reconciliation. Detailed steps remain in STAGING_RUNBOOK.md.

## Approval checkpoint

Proposed next action: approve publication of only repositories whose native trigger safety is accepted, then inspect both existing CI and Container validation at the exact pushed SHA. Resolve Lecture/Chat hosting-trigger uncertainty before their pushes. No merge/deploy approval is implied. After Linux CI and all-store/access gates pass, request a separate restricted synthetic staging approval with exact image digests, host, cost ceiling, state inventory and rollback set.

## Official references

- https://vercel.com/docs/project-configuration/git-configuration — exact branch exclusions; unspecified branches remain enabled, overlapping true rules can override false.
- https://render.com/docs/service-previews and https://render.com/docs/deploys — previews and native branch deployment behavior.
- https://docs.github.com/en/actions/reference/runners/github-hosted-runners — hosted runner limits; optional ML builds may exceed standard disk.
- https://docs.dokploy.com/docs/core/docker-compose — separately controlled Compose units; no deployment performed.

October 12 controlled publication: only EduFusion, Predict and Quiz branches were published at the approved SHAs. EduFusion/Predict remote Linux CI passed; Quiz read access is blocked. Lecture/Chat remain unpublished; operational Phase 0 and complete staging remain blocked. Later local-only coverage was not pushed. Current evidence: LINUX_CI_PUBLICATION_REPORT.md.
